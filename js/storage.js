import { SCHEMA_VERSION, SONG_NOTE_FIELDS, nowIso, generateUUID, stampAfter } from './constants.js';
import { mergeRecord, normalizeSongNote, stableSerialize } from './merge.js';

const DB_NAME = 'so-tay-karaoke-db';
const DB_VERSION = 1;

const STORES = [
  'meta',
  'events',
  'songNotes',
  'customSongs',
  'setlists',
  'syncQueue',
  'backups',
];

const PERSONAL_STORES = ['events', 'songNotes', 'customSongs', 'setlists'];
const MAX_AUTO_BACKUPS = 10;

function docIdOf(storeName, record) {
  if (storeName === 'events') return record.eventId;
  if (storeName === 'songNotes') return record.songId;
  return record.id;
}

/**
 * token đổi sau mỗi lần sửa: nhờ đó việc "đã gửi xong" của bản cũ không xóa nhầm lượt chờ gửi của bản mới.
 */
function makeQueueItem(collection, record) {
  const docId = docIdOf(collection, record);
  return {
    queueKey: `${collection}:${docId}`,
    collection,
    docId,
    token: generateUUID(),
    updatedAt: record.suaLuc || nowIso(),
    attempts: 0,
    nextRetryAt: 0,
  };
}

function openIndexedDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('events')) {
        const store = db.createObjectStore('events', { keyPath: 'eventId' });
        store.createIndex('songId', 'songId', { unique: false });
      }
      if (!db.objectStoreNames.contains('songNotes')) {
        db.createObjectStore('songNotes', { keyPath: 'songId' });
      }
      if (!db.objectStoreNames.contains('customSongs')) {
        db.createObjectStore('customSongs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('setlists')) {
        db.createObjectStore('setlists', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('syncQueue')) {
        db.createObjectStore('syncQueue', { keyPath: 'queueKey' });
      }
      if (!db.objectStoreNames.contains('backups')) {
        db.createObjectStore('backups', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không mở được IndexedDB.'));
  });
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Lỗi giao dịch lưu trữ.'));
    tx.onabort = () => reject(tx.error || new Error('Giao dịch lưu trữ bị hủy.'));
  });
}

export class LocalStore {
  constructor() {
    this.db = null;
    this.storageUnavailable = false;
    this.storageError = null;
    this.memory = {
      meta: new Map(),
      events: new Map(),
      songNotes: new Map(),
      customSongs: new Map(),
      setlists: new Map(),
      syncQueue: new Map(),
      backups: new Map(),
    };
  }

  async init() {
    try {
      this.db = await openIndexedDB();
      // Kiểm tra ghi thực tế (phát hiện Safari private/quota block)
      await this.setMeta('lastOpenedAt', nowIso());
      await this.runMigrations();
    } catch (err) {
      this.storageUnavailable = true;
      this.storageError = err?.message || 'Trình duyệt chặn quyền lưu trữ cục bộ.';
      this.db = null;
    }
  }

  async runMigrations() {
    const current = (await this.getMeta('schemaVersion')) || 0;
    if (current < SCHEMA_VERSION) {
      // Nơi đặt các bước chuyển đổi schema từ phiên bản cũ lên phiên bản mới
      await this.setMeta('schemaVersion', SCHEMA_VERSION);
    }
  }

  async getMeta(key) {
    if (!this.db) {
      return this.memory.meta.get(key) ?? null;
    }
    const tx = this.db.transaction('meta', 'readonly');
    const row = await reqToPromise(tx.objectStore('meta').get(key));
    return row ? row.value : null;
  }

  async setMeta(key, value) {
    if (!this.db) {
      this.memory.meta.set(key, value);
      return;
    }
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key, value });
    await txDone(tx);
  }

  async getAll(storeName) {
    if (!this.db) {
      return Array.from(this.memory[storeName].values());
    }
    const tx = this.db.transaction(storeName, 'readonly');
    return reqToPromise(tx.objectStore(storeName).getAll());
  }

  async loadAllPersonalData() {
    const [events, songNotes, customSongs, setlists] = await Promise.all([
      this.getAll('events'),
      this.getAll('songNotes'),
      this.getAll('customSongs'),
      this.getAll('setlists'),
    ]);
    return {
      schemaVersion: SCHEMA_VERSION,
      events,
      songNotes: songNotes.map(normalizeSongNote),
      customSongs,
      setlists,
    };
  }

  /**
   * Ghi bản ghi và đưa vào syncQueue trong cùng một IndexedDB transaction (atomic).
   */
  async putRecord(storeName, record, { enqueue = true } = {}) {
    const docId = docIdOf(storeName, record);
    const queueItem = enqueue ? makeQueueItem(storeName, record) : null;

    if (!this.db) {
      this.memory[storeName].set(docId, structuredClone(record));
      if (queueItem) {
        this.memory.syncQueue.set(queueItem.queueKey, queueItem);
      }
      return;
    }

    const stores = queueItem ? [storeName, 'syncQueue'] : [storeName];
    const tx = this.db.transaction(stores, 'readwrite');
    tx.objectStore(storeName).put(record);
    if (queueItem) {
      tx.objectStore('syncQueue').put(queueItem);
    }
    await txDone(tx);
  }

  async getRecord(storeName, docId) {
    if (!this.db) {
      return this.memory[storeName].get(docId) ?? null;
    }
    const tx = this.db.transaction(storeName, 'readonly');
    const res = await reqToPromise(tx.objectStore(storeName).get(docId));
    return res ?? null;
  }

  async getSyncQueue() {
    return this.getAll('syncQueue');
  }

  /**
   * Xóa khỏi hàng đợi, trừ khi bản ghi đã được sửa thêm trong lúc đang gửi (token khác).
   */
  async removeFromSyncQueue(item) {
    if (!this.db) {
      if (this.memory.syncQueue.get(item.queueKey)?.token === item.token) {
        this.memory.syncQueue.delete(item.queueKey);
      }
      return;
    }
    const tx = this.db.transaction('syncQueue', 'readwrite');
    const store = tx.objectStore('syncQueue');
    const req = store.get(item.queueKey);
    req.onsuccess = () => {
      if (req.result && req.result.token === item.token) store.delete(item.queueKey);
    };
    await txDone(tx);
  }

  async updateSyncQueueItem(item) {
    if (!this.db) {
      if (this.memory.syncQueue.get(item.queueKey)?.token === item.token) {
        this.memory.syncQueue.set(item.queueKey, structuredClone(item));
      }
      return;
    }
    const tx = this.db.transaction('syncQueue', 'readwrite');
    const store = tx.objectStore('syncQueue');
    const req = store.get(item.queueKey);
    req.onsuccess = () => {
      if (req.result && req.result.token === item.token) store.put(item);
    };
    await txDone(tx);
  }

  /**
   * Gộp các bản ghi nhận được vào dữ liệu trên máy. Đọc và ghi nằm trong cùng một transaction
   * nên thao tác bấm đúng lúc đang đồng bộ không bị ghi đè. Trả về true nếu có gì thay đổi.
   */
  async mergeIncoming(data, { enqueue = false } = {}) {
    let changed = false;
    const apply = (name, current, incoming, put, putQueue) => {
      const next = current
        ? mergeRecord(name, current, incoming)
        : name === 'songNotes'
        ? normalizeSongNote(incoming)
        : { ...incoming };
      const base = name === 'songNotes' && current ? normalizeSongNote(current) : current;
      if (!base || stableSerialize(base) !== stableSerialize(next)) {
        changed = true;
        put(next);
      }
      if (enqueue) putQueue(makeQueueItem(name, next));
    };

    if (!this.db) {
      for (const name of PERSONAL_STORES) {
        for (const rec of data[name] || []) {
          const id = docIdOf(name, rec);
          apply(
            name,
            this.memory[name].get(id),
            rec,
            (next) => this.memory[name].set(id, structuredClone(next)),
            (q) => this.memory.syncQueue.set(q.queueKey, q)
          );
        }
      }
      return changed;
    }

    const tx = this.db.transaction([...PERSONAL_STORES, 'syncQueue'], 'readwrite');
    const queueStore = tx.objectStore('syncQueue');
    for (const name of PERSONAL_STORES) {
      const store = tx.objectStore(name);
      for (const rec of data[name] || []) {
        const req = store.get(docIdOf(name, rec));
        req.onsuccess = () =>
          apply(name, req.result, rec, (next) => store.put(next), (q) => queueStore.put(q));
      }
    }
    await txDone(tx);
    return changed;
  }

  async enqueueAllForSync() {
    const all = await this.loadAllPersonalData();
    const items = PERSONAL_STORES.flatMap((name) => all[name].map((rec) => makeQueueItem(name, rec)));
    if (!this.db) {
      for (const item of items) this.memory.syncQueue.set(item.queueKey, item);
      return;
    }
    const tx = this.db.transaction('syncQueue', 'readwrite');
    const store = tx.objectStore('syncQueue');
    for (const item of items) store.put(item);
    await txDone(tx);
  }

  async saveAutoBackup(reason) {
    const snapshot = await this.loadAllPersonalData();
    const backup = {
      id: generateUUID(),
      createdAt: nowIso(),
      reason,
      data: snapshot,
    };
    if (!this.db) {
      this.memory.backups.set(backup.id, backup);
      return backup;
    }
    const tx = this.db.transaction('backups', 'readwrite');
    tx.objectStore('backups').put(backup);
    await txDone(tx);
    const old = (await this.listBackups()).slice(MAX_AUTO_BACKUPS);
    if (old.length > 0) {
      const cleanup = this.db.transaction('backups', 'readwrite');
      for (const b of old) cleanup.objectStore('backups').delete(b.id);
      await txDone(cleanup);
    }
    return backup;
  }

  async listBackups() {
    const list = await this.getAll('backups');
    return list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }

  /**
   * Xuất dữ liệu cá nhân dạng JSON object để tải về tệp.
   */
  async exportSnapshot() {
    const data = await this.loadAllPersonalData();
    return {
      app: 'so-tay-karaoke',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowIso(),
      data,
    };
  }

  /**
   * Nhập dữ liệu cá nhân:
   * - mode === 'merge': dùng chung hàm mergeAllData với phần đồng bộ.
   * - mode === 'replace': tự lưu bản sao trước khi thay thế.
   */
  async importSnapshot(normalizedData, { mode = 'merge', enqueueSync = true } = {}) {
    if (mode === 'replace') {
      await this.saveAutoBackup('Trước khi thay thế dữ liệu từ tệp sao lưu');
      const existing = await this.loadAllPersonalData();
      const all = [
        ...PERSONAL_STORES.flatMap((name) => existing[name]),
        ...PERSONAL_STORES.flatMap((name) => normalizedData[name]),
      ];
      // Mọi bản ghi mang mốc mới nhất để thắng bản cũ trên đám mây và trên máy khác
      const now = stampAfter(...all.map((r) => r.suaLuc));
      const allFieldsNow = Object.fromEntries(SONG_NOTE_FIELDS.map((f) => [f, now]));

      // Sự kiện đã xóa thì không sống lại được, nên lượt hát cần khôi phục phải mang eventId mới
      const deletedIds = new Set(existing.events.filter((e) => e.daXoa).map((e) => e.eventId));
      const newEventIds = new Map();
      const finalEvents = normalizedData.events.map((e) => {
        if (e.daXoa || !deletedIds.has(e.eventId)) return { ...e, suaLuc: now };
        const eventId = generateUUID();
        newEventIds.set(e.eventId, eventId);
        return { ...e, eventId, suaLuc: now };
      });
      const finalNotes = normalizedData.songNotes.map((n) => ({
        ...n,
        fieldUpdatedAt: allFieldsNow,
        suaLuc: now,
      }));
      const finalCustom = normalizedData.customSongs.map((s) => ({ ...s, suaLuc: now }));
      const finalSetlists = normalizedData.setlists.map((sl) => ({
        ...sl,
        suaLuc: now,
        items: (sl.items || []).map((it) =>
          newEventIds.has(it.eventId) ? { ...it, eventId: newEventIds.get(it.eventId) } : it
        ),
      }));

      // Bản ghi cũ không có trong tệp: đánh dấu xóa để không sống lại từ đám mây
      const addTombstones = (name, target, blank = {}) => {
        const kept = new Set(target.map((r) => docIdOf(name, r)));
        for (const r of existing[name]) {
          if (!kept.has(docIdOf(name, r))) target.push({ ...r, ...blank, daXoa: true, suaLuc: now });
        }
      };
      addTombstones('events', finalEvents);
      addTombstones('songNotes', finalNotes, {
        ...Object.fromEntries(SONG_NOTE_FIELDS.map((f) => [f, ''])),
        fieldUpdatedAt: allFieldsNow,
      });
      addTombstones('customSongs', finalCustom);
      addTombstones('setlists', finalSetlists);

      await this.writeFullPersonalData(
        {
          events: finalEvents,
          songNotes: finalNotes,
          customSongs: finalCustom,
          setlists: finalSetlists,
        },
        { clearFirst: true, enqueueSync }
      );
      return;
    }

    // mode === 'merge'
    await this.mergeIncoming(normalizedData, { enqueue: enqueueSync });
  }

  async writeFullPersonalData(data, { clearFirst = false, enqueueSync = false } = {}) {
    const collections = [
      ['events', data.events || [], 'eventId'],
      ['songNotes', data.songNotes || [], 'songId'],
      ['customSongs', data.customSongs || [], 'id'],
      ['setlists', data.setlists || [], 'id'],
    ];

    if (!this.db) {
      for (const [name, rows, keyField] of collections) {
        if (clearFirst) this.memory[name].clear();
        for (const r of rows) {
          this.memory[name].set(r[keyField], structuredClone(r));
          if (enqueueSync) {
            this.memory.syncQueue.set(`${name}:${r[keyField]}`, makeQueueItem(name, r));
          }
        }
      }
      return;
    }

    const storeNames = enqueueSync
      ? ['events', 'songNotes', 'customSongs', 'setlists', 'syncQueue']
      : ['events', 'songNotes', 'customSongs', 'setlists'];
    const tx = this.db.transaction(storeNames, 'readwrite');
    const queueStore = enqueueSync ? tx.objectStore('syncQueue') : null;

    for (const [name, rows, keyField] of collections) {
      const store = tx.objectStore(name);
      if (clearFirst) store.clear();
      for (const r of rows) {
        store.put(r);
        if (queueStore) {
          queueStore.put(makeQueueItem(name, r));
        }
      }
    }
    await txDone(tx);
  }

  async clearAllPersonalData() {
    const targets = ['events', 'songNotes', 'customSongs', 'setlists', 'syncQueue'];
    if (!this.db) {
      for (const t of targets) this.memory[t].clear();
      return;
    }
    const tx = this.db.transaction(targets, 'readwrite');
    for (const t of targets) {
      tx.objectStore(t).clear();
    }
    await txDone(tx);
  }
}
