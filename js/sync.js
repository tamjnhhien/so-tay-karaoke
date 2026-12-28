import { firebaseConfig } from './firebase-config.js';
import { mergeRecord, normalizeSongNote } from './merge.js';
import { formatTimeShortVN, nowIso } from './constants.js';

// Ghim phiên bản cụ thể có thật của Firebase Modular SDK từ gstatic chính thức
export const FIREBASE_SDK_VERSION = '11.6.0';
const GSTATIC_BASE = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;

const OVERLAP_MS = 5 * 60 * 1000; // Lùi lại 5 phút khi kéo delta theo serverUpdatedAt
const DEBOUNCE_PUSH_MS = 2000;
const BASE_RETRY_MS = 3000;
const MAX_RETRY_MS = 5 * 60 * 1000;
const COLLECTIONS = ['events', 'songNotes', 'customSongs', 'setlists'];

function isValidFirebaseConfig(cfg) {
  return Boolean(cfg && typeof cfg === 'object' && cfg.apiKey && cfg.projectId && cfg.appId);
}

function getDocKeyField(collection) {
  if (collection === 'events') return 'eventId';
  if (collection === 'songNotes') return 'songId';
  return 'id';
}

function stripServerFields(docData) {
  if (!docData) return null;
  const copy = { ...docData };
  delete copy.serverUpdatedAt;
  return copy;
}

function sanitizeForFirestore(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeForFirestore);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = sanitizeForFirestore(v);
      }
    }
    return out;
  }
  return value;
}

export class SyncManager {
  constructor({ store, onStatusChange, onDataChanged, onNotify }) {
    this.store = store;
    this.onStatusChange = onStatusChange || (() => {});
    this.onDataChanged = onDataChanged || (() => {});
    this.onNotify = onNotify || (() => {});

    this.configured = isValidFirebaseConfig(firebaseConfig);
    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;

    this.syncing = false;
    this.rerunNeeded = false; // có thay đổi mới trong lúc đang đồng bộ
    this.sdkPromise = null;
    this.session = null; // { uid, promise }: mỗi lần đăng nhập chỉ xử lý một lần
    this.sessionExpected = false; // máy này từng đăng nhập và chưa đăng xuất
    this.lastSyncedAt = null;
    this.lastError = null;
    this.popupBlockedHelp = null;
    this.slotInfo = null; // { used, max }
    this.lastStatus = { state: 'local', text: 'Lưu trên máy', showSyncBtn: false };
    this.pushTimer = null;
    this.retryTimer = null;
  }

  isSignedIn() {
    return Boolean(this.user);
  }

  getUiInfo() {
    return {
      configured: this.configured,
      user: this.user,
      statusText: this.lastStatus.text,
      popupBlockedHelp: this.popupBlockedHelp,
      lastError: this.lastError,
      slotInfo: this.slotInfo,
    };
  }

  async init() {
    window.addEventListener('online', () => this.resume());
    window.addEventListener('offline', () => this.emitStatus());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.resume();
    });

    this.lastSyncedAt = await this.store.getMeta('lastSyncedAt');
    // Chỉ tải Firebase SDK nếu đã cấu hình VÀ người dùng đã từng đăng nhập trước đó
    this.sessionExpected = Boolean(this.configured && (await this.store.getMeta('syncEnabled')));
    await this.resume();
  }

  /**
   * Có mạng lại hoặc quay lại trang: đồng bộ, hoặc nối lại phiên nếu lần trước chưa tải được SDK.
   */
  async resume() {
    await this.emitStatus();
    if (this.user) {
      await this.syncNow();
    } else if (this.sessionExpected && navigator.onLine) {
      await this.ensureSdkLoaded();
    }
  }

  async ensureSdkLoaded() {
    if (!this.configured) return false;
    if (this.sdk) return true;
    if (!this.sdkPromise) {
      this.sdkPromise = this.loadSdk().finally(() => {
        this.sdkPromise = null;
      });
    }
    return this.sdkPromise;
  }

  async loadSdk() {
    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(`${GSTATIC_BASE}/firebase-app.js`),
        import(`${GSTATIC_BASE}/firebase-auth.js`),
        import(`${GSTATIC_BASE}/firebase-firestore.js`),
      ]);
      this.app = appMod.getApps().length
        ? appMod.getApps()[0]
        : appMod.initializeApp(firebaseConfig);
      this.auth = authMod.getAuth(this.app);
      this.db = fsMod.getFirestore(this.app);
      this.sdk = { appMod, authMod, fsMod };
      this.lastError = null;

      authMod.onAuthStateChanged(this.auth, async (user) => {
        this.user = user || null;
        if (user) {
          await this.openSession(user);
        } else {
          this.session = null;
          this.sessionExpected = false;
        }
        await this.emitStatus();
      });
      return true;
    } catch (err) {
      this.lastError = `Không tải được Firebase SDK (${err?.message || 'mất mạng'}). Ứng dụng vẫn dùng bình thường trên máy này.`;
      await this.emitStatus();
      return false;
    }
  }

  /**
   * Đăng nhập Google bằng signInWithPopup, gọi trực tiếp từ sự kiện bấm nút.
   */
  async signIn() {
    if (!this.configured) {
      this.onNotify('Chưa cấu hình Firebase trong js/firebase-config.js.');
      return;
    }
    this.popupBlockedHelp = null;
    this.lastError = null;

    const loaded = await this.ensureSdkLoaded();
    if (!loaded) {
      this.onNotify(this.lastError || 'Không thể tải Firebase SDK lúc này.');
      return;
    }

    const { authMod } = this.sdk;
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await authMod.signInWithPopup(this.auth, provider);
      this.user = cred.user;
      await this.openSession(cred.user);
      await this.emitStatus();
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/popup-closed-by-user'
      ) {
        this.popupBlockedHelp =
          'Cửa sổ đăng nhập Google bị trình duyệt chặn hoặc đóng sớm (thường gặp khi mở từ màn hình chính iPhone). Hãy mở trang này trực tiếp trong Safari để đăng nhập, hoặc cho phép cửa sổ bật lên rồi bấm thử lại.';
      } else {
        this.lastError = `Đăng nhập thất bại: ${err?.message || code || 'lỗi không xác định'}`;
      }
      await this.emitStatus();
    }
  }

  /**
   * Firebase báo đăng nhập ở hai nơi (kết quả popup và onAuthStateChanged); chỉ xử lý một lần.
   */
  openSession(user) {
    if (this.session?.uid !== user.uid) {
      this.sessionExpected = true;
      this.slotInfo = null;
      const promise = this.store
        .setMeta('syncEnabled', true)
        .then(() => this.handleAccountSession(user));
      this.session = { uid: user.uid, promise };
    }
    return this.session.promise;
  }

  /**
   * Xử lý chuyển đổi tài khoản hoặc đăng nhập lần đầu:
   * - Không tự trộn dữ liệu hai tài khoản Google khác nhau.
   * - Lần đầu đăng nhập trên máy đã có dữ liệu: tự lưu bản sao dự phòng rồi gộp local + cloud.
   */
  async handleAccountSession(user) {
    const lastUid = await this.store.getMeta('lastSyncedUid');

    if (lastUid && lastUid !== user.uid) {
      // Tài khoản khác: không tự trộn dữ liệu 2 tài khoản
      await this.store.saveAutoBackup(`Trước khi chuyển sang tài khoản ${user.email || user.uid}`);
      await this.store.clearAllPersonalData();
      await this.store.setMeta('lastPullCursorMs', 0);
      await this.store.setMeta('lastSyncedUid', user.uid);
      await this.onDataChanged();
      this.onNotify('Đã chuyển sang tài khoản Google khác. Dữ liệu cũ đã được sao lưu cục bộ và không bị trộn; có thể khôi phục trong Cài đặt.');
      await this.syncNow({ fullPull: true });
      return;
    }

    if (!lastUid) {
      // Lần đầu đăng nhập trên máy này: lưu backup cục bộ và đưa dữ liệu cục bộ vào hàng đợi gộp
      const localData = await this.store.loadAllPersonalData();
      const hasLocalData =
        localData.events.length > 0 ||
        localData.songNotes.length > 0 ||
        localData.customSongs.length > 0 ||
        localData.setlists.length > 0;
      if (hasLocalData) {
        await this.store.saveAutoBackup('Trước khi gộp dữ liệu lần đầu đăng nhập');
        await this.store.enqueueAllForSync();
      }
      await this.store.setMeta('lastSyncedUid', user.uid);
      await this.syncNow({ fullPull: true });
      return;
    }

    // Mở lại cùng tài khoản
    await this.syncNow();
  }

  async signOut({ clearLocal = false } = {}) {
    if (this.pushTimer) clearTimeout(this.pushTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);

    if (this.auth && this.sdk) {
      try {
        await this.sdk.authMod.signOut(this.auth);
      } catch {
        // vẫn tiếp tục dọn trạng thái cục bộ
      }
    }
    this.user = null;
    this.session = null;
    this.sessionExpected = false;
    this.slotInfo = null;
    this.lastError = null;
    await this.store.setMeta('syncEnabled', false);

    if (clearLocal) {
      await this.store.clearAllPersonalData();
      await this.store.setMeta('lastSyncedUid', null);
      await this.store.setMeta('lastPullCursorMs', 0);
      await this.store.setMeta('lastSyncedAt', null);
      this.lastSyncedAt = null;
    }
    await this.emitStatus();
  }

  schedulePush() {
    if (!this.configured || !this.user) {
      this.emitStatus();
      return;
    }
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      this.syncNow();
    }, DEBOUNCE_PUSH_MS);
    this.emitStatus();
  }

  async syncNow({ manual = false, fullPull = false } = {}) {
    if (!this.configured || !this.user || !this.db || !this.sdk) {
      await this.emitStatus();
      return;
    }
    if (!navigator.onLine) {
      await this.emitStatus();
      if (manual) this.onNotify('Đang mất mạng. Các thay đổi đã lưu an toàn trên máy và sẽ tự gửi khi có mạng.');
      return;
    }
    if (this.syncing) {
      this.rerunNeeded = true;
      return;
    }

    this.syncing = true;
    this.lastError = null;
    await this.emitStatus();

    try {
      await this.ensureAccessSlot();
      await this.pushQueue({ ignoreBackoff: manual });
      const changed = await this.pullDelta({ fullPull });
      const waiting = await this.store.getSyncQueue();
      if (waiting.some((q) => q.nextRetryAt > 0)) this.scheduleRetry();
      this.lastSyncedAt = nowIso();
      await this.store.setMeta('lastSyncedAt', this.lastSyncedAt);
      if (changed) {
        await this.onDataChanged();
      }
    } catch (err) {
      const code = err?.code || '';
      if (code === 'account-changed') return;
      if (code === 'permission-denied') this.slotInfo = null;
      if (code === 'slots-full') {
        this.lastError =
          'Sổ tay đã đủ giới hạn 10/10 tài khoản đồng bộ. Bạn vẫn dùng được đầy đủ tính năng lưu trên máy này.';
      } else if (code === 'permission-denied') {
        this.lastError =
          'Firestore từ chối truy cập (permission-denied). Hãy chắc chắn đã Publish bản firestore.rules mới nhất trên Firebase Console.';
      } else if (code === 'not-found') {
        this.lastError =
          'Chưa tìm thấy cơ sở dữ liệu Firestore (default). Hãy vào Firebase Console → Firestore Database → Create database.';
      } else {
        this.lastError = `${code ? `[${code}] ` : ''}${err?.message || 'Lỗi kết nối đồng bộ.'}`;
      }
      if (code !== 'slots-full') {
        this.scheduleRetry();
      }
    } finally {
      this.syncing = false;
      if (this.rerunNeeded) {
        this.rerunNeeded = false;
        this.schedulePush();
      }
      await this.emitStatus();
    }
  }

  /**
   * Dừng nếu người dùng đã đăng xuất hoặc đổi tài khoản giữa chừng, để không ghi nhầm dữ liệu.
   */
  assertAccount(uid) {
    if (this.user?.uid !== uid) {
      const err = new Error('Tài khoản đã thay đổi.');
      err.code = 'account-changed';
      throw err;
    }
  }

  /**
   * Kiểm tra và tự đăng ký suất đồng bộ (tối đa 10 tài khoản) trong /appMeta/allowedUsers.
   * Quy tắc giới hạn 10 suất được thực thi cứng ngay ở tầng server bằng firestore.rules.
   */
  async ensureAccessSlot() {
    if (this.slotInfo) return; // đã xác nhận trong phiên này
    const { fsMod } = this.sdk;
    const uid = this.user.uid;
    const rosterRef = fsMod.doc(this.db, 'appMeta', 'allowedUsers');

    const result = await fsMod.runTransaction(this.db, async (tx) => {
      const snap = await tx.get(rosterRef);
      if (!snap.exists()) {
        tx.set(rosterRef, {
          slots: { [uid]: true },
          maxUsers: 10,
          updatedAt: fsMod.serverTimestamp(),
        });
        return { used: 1, max: 10 };
      }

      const data = snap.data() || {};
      const slots = data.slots && typeof data.slots === 'object' ? { ...data.slots } : {};
      const maxUsers = Number(data.maxUsers) || 10;
      const usedCount = Object.keys(slots).length;

      if (slots[uid] === true) {
        return { used: usedCount, max: maxUsers };
      }

      if (usedCount >= maxUsers) {
        const fullErr = new Error('Đã đủ giới hạn 10 tài khoản đồng bộ.');
        fullErr.code = 'slots-full';
        throw fullErr;
      }

      slots[uid] = true;
      tx.update(rosterRef, {
        slots,
        maxUsers: 10,
        updatedAt: fsMod.serverTimestamp(),
      });
      return { used: usedCount + 1, max: maxUsers };
    }).catch(async (err) => {
      if (err?.code !== 'slots-full') throw err;
      // Chủ dự án luôn có quyền theo firestore.rules, kể cả khi người khác đã lấy hết 10 suất
      try {
        await fsMod.getDocs(
          fsMod.query(fsMod.collection(this.db, 'users', uid, 'events'), fsMod.limit(1))
        );
        return { used: 10, max: 10 };
      } catch {
        throw err;
      }
    });

    this.slotInfo = result;
  }

  async pushQueue({ ignoreBackoff = false } = {}) {
    const queue = await this.store.getSyncQueue();
    if (queue.length === 0) return;

    const { fsMod } = this.sdk;
    const uid = this.user.uid;
    const nowMs = Date.now();
    let firstError = null;

    for (const item of queue) {
      if (!ignoreBackoff && item.nextRetryAt && item.nextRetryAt > nowMs) {
        continue;
      }
      const localRecord = await this.store.getRecord(item.collection, item.docId);
      if (!localRecord) {
        await this.store.removeFromSyncQueue(item);
        continue;
      }

      const ref = fsMod.doc(this.db, 'users', uid, item.collection, item.docId);

      try {
        const merged = await fsMod.runTransaction(this.db, async (tx) => {
          const snap = await tx.get(ref);
          const remote = snap.exists() ? stripServerFields(snap.data()) : null;
          const next = remote
            ? mergeRecord(item.collection, localRecord, remote)
            : item.collection === 'songNotes'
            ? normalizeSongNote(localRecord)
            : { ...localRecord };
          tx.set(ref, {
            ...sanitizeForFirestore(next),
            serverUpdatedAt: fsMod.serverTimestamp(),
          });
          return next;
        });

        this.assertAccount(uid);
        // Gộp chứ không ghi đè: người dùng có thể vừa sửa tiếp trong lúc đang gửi
        await this.store.mergeIncoming({ [item.collection]: [merged] });
        // Chỉ xóa khỏi hàng đợi sau khi Firestore xác nhận đã ghi thành công
        await this.store.removeFromSyncQueue(item);
      } catch (err) {
        if (err?.code === 'account-changed') throw err;
        if (!firstError) firstError = err;
        const attempts = (item.attempts || 0) + 1;
        const delay = Math.min(MAX_RETRY_MS, BASE_RETRY_MS * Math.pow(2, attempts - 1));
        await this.store.updateSyncQueueItem({
          ...item,
          attempts,
          nextRetryAt: Date.now() + delay,
        });
        if (err?.code === 'permission-denied' || err?.code === 'not-found') {
          throw err;
        }
      }
    }

    if (firstError) {
      throw firstError;
    }
  }

  async pullDelta({ fullPull = false } = {}) {
    const { fsMod } = this.sdk;
    const uid = this.user.uid;
    const lastCursorMs = fullPull ? 0 : (await this.store.getMeta('lastPullCursorMs')) || 0;
    const queryFromMs = lastCursorMs > 0 ? Math.max(0, lastCursorMs - OVERLAP_MS) : 0;

    let maxServerMs = lastCursorMs;
    const incoming = {
      events: [],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };

    for (const colName of COLLECTIONS) {
      const colRef = fsMod.collection(this.db, 'users', uid, colName);
      const q =
        queryFromMs > 0
          ? fsMod.query(
              colRef,
              fsMod.where('serverUpdatedAt', '>=', fsMod.Timestamp.fromMillis(queryFromMs))
            )
          : colRef;

      const snap = await fsMod.getDocs(q);
      snap.forEach((docSnap) => {
        const raw = docSnap.data();
        const srvMs = raw?.serverUpdatedAt?.toMillis ? raw.serverUpdatedAt.toMillis() : 0;
        if (srvMs > maxServerMs) maxServerMs = srvMs;
        const clean = stripServerFields(raw);
        const keyField = getDocKeyField(colName);
        if (!clean[keyField]) clean[keyField] = docSnap.id;
        incoming[colName].push(clean);
      });
    }

    this.assertAccount(uid);
    const changed = await this.store.mergeIncoming(incoming);
    await this.store.setMeta('lastPullCursorMs', maxServerMs);
    return changed;
  }

  scheduleRetry() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      if (this.user && navigator.onLine) {
        this.syncNow();
      }
    }, 10000);
  }

  async buildStatus() {
    const queue = await this.store.getSyncQueue();
    const pending = queue.length;

    if (!this.configured) {
      return { state: 'local', text: 'Lưu trên máy', showSyncBtn: false };
    }
    if (!this.user && this.sessionExpected) {
      if (this.lastError && navigator.onLine) {
        return { state: 'error', text: 'Chưa kết nối được đồng bộ, dữ liệu vẫn lưu trên máy', showSyncBtn: false };
      }
      return {
        state: 'offline',
        text: navigator.onLine
          ? 'Đang kết nối đồng bộ…'
          : pending > 0
          ? `Mất mạng, còn ${pending} thay đổi chờ gửi`
          : 'Đang mất mạng',
        showSyncBtn: false,
      };
    }
    if (!this.user) {
      return { state: 'local', text: 'Chưa đăng nhập đồng bộ', showSyncBtn: false };
    }
    if (this.syncing) {
      return { state: 'syncing', text: 'Đang đồng bộ…', showSyncBtn: true };
    }
    if (!navigator.onLine) {
      return {
        state: 'offline',
        text: pending > 0 ? `Mất mạng, còn ${pending} thay đổi chờ gửi` : 'Đang mất mạng',
        showSyncBtn: true,
      };
    }
    if (this.lastError) {
      return { state: 'error', text: `Lỗi: ${this.lastError}`, showSyncBtn: true };
    }
    if (pending > 0) {
      return {
        state: 'offline',
        text: `Còn ${pending} thay đổi chờ gửi`,
        showSyncBtn: true,
      };
    }
    if (this.lastSyncedAt) {
      return {
        state: 'synced',
        text: `Đã đồng bộ lúc ${formatTimeShortVN(this.lastSyncedAt)}`,
        showSyncBtn: true,
      };
    }
    return { state: 'synced', text: 'Sẵn sàng đồng bộ', showSyncBtn: true };
  }

  async emitStatus() {
    const status = await this.buildStatus();
    this.lastStatus = status;
    this.onStatusChange(status);
  }
}
