import { SCHEMA_VERSION, nowIso, generateUUID } from './constants.js';
import { mergeAllData, normalizeSongNote } from './merge.js';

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
    const docId =
      storeName === 'events'
        ? record.eventId
        : storeName === 'songNotes'
        ? record.songId
        : record.id;

    const queueItem = enqueue
      ? {
          queueKey: `${storeName}:${docId}`,
          collection: storeName,
          docId,
          updatedAt: record.suaLuc || nowIso(),
          attempts: 0,
          nextRetryAt: 0,
        }
      : null;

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

  async removeFromSyncQueue(queueKey) {
    if (!this.db) {
      this.memory.syncQueue.delete(queueKey);
      return;
    }
    const tx = this.db.transaction('syncQueue', 'readwrite');
    tx.objectStore('syncQueue').delete(queueKey);
    await txDone(tx);
  }

  async updateSyncQueueItem(item) {
    if (!this.db) {
      this.memory.syncQueue.set(item.queueKey, structuredClone(item));
      return;
    }
    const tx = this.db.transaction('syncQueue', 'readwrite');
    tx.objectStore('syncQueue').put(item);
    await txDone(tx);
  }

  async enqueueAllForSync() {
    const all = await this.loadAllPersonalData();
    const items = [];
    for (const ev of all.events) {
      items.push({
        queueKey: `events:${ev.eventId}`,
        collection: 'events',
        docId: ev.eventId,
        updatedAt: ev.suaLuc || nowIso(),
        attempts: 0,
        nextRetryAt: 0,
      });
    }
    for (const n of all.songNotes) {
      items.push({
        queueKey: `songNotes:${n.songId}`,
        collection: 'songNotes',
        docId: n.songId,
        updatedAt: n.suaLuc || nowIso(),
        attempts: 0,
        nextRetryAt: 0,
      });
    }
    for (const s of all.customSongs) {
      items.push({
        queueKey: `customSongs:${s.id}`,
        collection: 'customSongs',
        docId: s.id,
        updatedAt: s.suaLuc || nowIso(),
        attempts: 0,
        nextRetryAt: 0,
      });
    }
    for (const sl of all.setlists) {
      items.push({
        queueKey: `setlists:${sl.id}`,
        collection: 'setlists',
        docId: sl.id,
        updatedAt: sl.suaLuc || nowIso(),
        attempts: 0,
        nextRetryAt: 0,
      });
    }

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
      const now = nowIso();

      // Khi thay thế và có đồng bộ: đánh dấu daXoa các bản ghi cũ không có trong bản mới
      // để không bị dữ liệu cũ trên cloud làm sống lại.
      const incomingEventIds = new Set(normalizedData.events.map((e) => e.eventId));
      const incomingNoteIds = new Set(normalizedData.songNotes.map((n) => n.songId));
      const incomingCustomIds = new Set(normalizedData.customSongs.map((s) => s.id));
      const incomingSetlistIds = new Set(normalizedData.setlists.map((sl) => sl.id));

      const finalEvents = [
        ...normalizedData.events,
        ...existing.events
          .filter((e) => !incomingEventIds.has(e.eventId))
          .map((e) => ({ ...e, daXoa: true, suaLuc: now })),
      ];
      const finalNotes = [
        ...normalizedData.songNotes,
        ...existing.songNotes
          .filter((n) => !incomingNoteIds.has(n.songId))
          .map((n) => ({ ...n, daXoa: true, suaLuc: now })),
      ];
      const finalCustom = [
        ...normalizedData.customSongs,
        ...existing.customSongs
          .filter((s) => !incomingCustomIds.has(s.id))
          .map((s) => ({ ...s, daXoa: true, suaLuc: now })),
      ];
      const finalSetlists = [
        ...normalizedData.setlists,
        ...existing.setlists
          .filter((sl) => !incomingSetlistIds.has(sl.id))
          .map((sl) => ({ ...sl, daXoa: true, suaLuc: now })),
      ];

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
    const current = await this.loadAllPersonalData();
    const merged = mergeAllData(current, normalizedData);
    await this.writeFullPersonalData(merged, { clearFirst: false, enqueueSync });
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
            this.memory.syncQueue.set(`${name}:${r[keyField]}`, {
              queueKey: `${name}:${r[keyField]}`,
              collection: name,
              docId: r[keyField],
              updatedAt: r.suaLuc || nowIso(),
              attempts: 0,
              nextRetryAt: 0,
            });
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
          queueStore.put({
            queueKey: `${name}:${r[keyField]}`,
            collection: name,
            docId: r[keyField],
            updatedAt: r.suaLuc || nowIso(),
            attempts: 0,
            nextRetryAt: 0,
          });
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
