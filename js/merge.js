import { SCHEMA_VERSION, SONG_NOTE_FIELDS } from './constants.js';

/**
 * Chuyển giá trị thời gian (ISO string hoặc số ms) sang số ms để so sánh.
 */
export function toTimeMs(value) {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const ms = Date.parse(String(value));
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Tuần tự hóa ổn định (sắp xếp khóa) làm tie-breaker cố định giữa mọi thiết bị.
 */
export function stableSerialize(obj) {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map(stableSerialize).join(',')}]`;
  }
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(',')}}`;
}

/**
 * Sắp xếp sự kiện theo thoiGian tăng dần, nếu trùng thì theo eventId tăng dần.
 */
export function compareEvents(a, b) {
  const ta = toTimeMs(a.thoiGian);
  const tb = toTimeMs(b.thoiGian);
  if (ta !== tb) return ta - tb;
  const ia = String(a.eventId || '');
  const ib = String(b.eventId || '');
  if (ia < ib) return -1;
  if (ia > ib) return 1;
  return 0;
}

/**
 * Tính điểm, số lần hát, lần hát gần nhất và lý do không hợp cho một bài hát từ nhật ký sự kiện.
 */
export function computeSongScore(events, songId) {
  const active = (events || [])
    .filter((ev) => ev && ev.songId === songId && ev.daXoa !== true)
    .sort(compareEvents);

  let score = 0;
  let sungCount = 0;
  let lastSungAt = null;
  let lastReason = null;

  for (const ev of active) {
    if (ev.loai === 'cong') {
      score += 1;
      sungCount += 1;
      lastSungAt = ev.thoiGian;
    } else if (ev.loai === 'tru') {
      score -= 1;
    } else if (ev.loai === 'dat-diem') {
      const val = Number(ev.giaTri);
      if (Number.isFinite(val)) {
        score = val;
      }
      if (ev.lyDo) {
        lastReason = ev.lyDo;
      }
    }
  }

  return {
    songId,
    score,
    sungCount,
    lastSungAt,
    lastReason: score < 0 ? lastReason : null,
    history: [...active].reverse(),
  };
}

/**
 * Tính điểm cho toàn bộ bài hát từ danh sách sự kiện.
 * Trả về Map<songId, { songId, score, sungCount, lastSungAt, lastReason, history }>
 */
export function computeAllScores(events) {
  const bySong = new Map();
  for (const ev of events || []) {
    if (!ev || !ev.songId || ev.daXoa === true) continue;
    let list = bySong.get(ev.songId);
    if (!list) {
      list = [];
      bySong.set(ev.songId, list);
    }
    list.push(ev);
  }

  const result = new Map();
  for (const [songId, list] of bySong.entries()) {
    list.sort(compareEvents);
    let score = 0;
    let sungCount = 0;
    let lastSungAt = null;
    let lastReason = null;

    for (const ev of list) {
      if (ev.loai === 'cong') {
        score += 1;
        sungCount += 1;
        lastSungAt = ev.thoiGian;
      } else if (ev.loai === 'tru') {
        score -= 1;
      } else if (ev.loai === 'dat-diem') {
        const val = Number(ev.giaTri);
        if (Number.isFinite(val)) {
          score = val;
        }
        if (ev.lyDo) {
          lastReason = ev.lyDo;
        }
      }
    }

    result.set(songId, {
      songId,
      score,
      sungCount,
      lastSungAt,
      lastReason: score < 0 ? lastReason : null,
      history: [...list].reverse(),
    });
  }

  return result;
}

/**
 * Gộp 2 phiên bản của cùng một sự kiện (cùng eventId).
 * Quy tắc:
 * - daXoa = true luôn thắng và không bao giờ quay lại false.
 * - suaLuc mới hơn thắng; bằng nhau dùng tie-breaker cố định.
 */
export function mergeEvent(a, b) {
  if (!a) return { ...b };
  if (!b) return { ...a };

  const daXoa = Boolean(a.daXoa || b.daXoa);
  const ta = toTimeMs(a.suaLuc);
  const tb = toTimeMs(b.suaLuc);

  let base;
  if (ta > tb) {
    base = a;
  } else if (tb > ta) {
    base = b;
  } else {
    base = stableSerialize(a) >= stableSerialize(b) ? a : b;
  }

  const newerSuaLuc = ta >= tb ? a.suaLuc : b.suaLuc;

  return {
    eventId: base.eventId,
    songId: base.songId,
    thoiGian: base.thoiGian,
    loai: base.loai,
    giaTri: base.giaTri ?? null,
    lyDo: base.lyDo ?? null,
    daXoa,
    suaLuc: newerSuaLuc,
  };
}

/**
 * Gộp hai danh sách sự kiện theo eventId.
 */
export function mergeEventsList(listA, listB) {
  const map = new Map();
  for (const ev of listA || []) {
    if (ev && ev.eventId) map.set(ev.eventId, ev);
  }
  for (const ev of listB || []) {
    if (!ev || !ev.eventId) continue;
    if (map.has(ev.eventId)) {
      map.set(ev.eventId, mergeEvent(map.get(ev.eventId), ev));
    } else {
      map.set(ev.eventId, { ...ev });
    }
  }
  return Array.from(map.values()).sort(compareEvents);
}

/**
 * Gộp songNotes theo từng trường riêng biệt (field-level LWW).
 * Sửa tone trên iPad và sửa ghi chú trên iPhone sẽ giữ được cả hai.
 */
export function mergeSongNote(a, b) {
  if (!a) return normalizeSongNote(b);
  if (!b) return normalizeSongNote(a);

  const na = normalizeSongNote(a);
  const nb = normalizeSongNote(b);

  const ta = toTimeMs(na.suaLuc);
  const tb = toTimeMs(nb.suaLuc);

  const merged = {
    songId: na.songId || nb.songId,
    fieldUpdatedAt: {},
    daXoa: false,
    suaLuc: ta >= tb ? na.suaLuc : nb.suaLuc,
  };

  for (const field of SONG_NOTE_FIELDS) {
    const fta = toTimeMs(na.fieldUpdatedAt[field]);
    const ftb = toTimeMs(nb.fieldUpdatedAt[field]);

    if (fta > ftb) {
      merged[field] = na[field];
      merged.fieldUpdatedAt[field] = na.fieldUpdatedAt[field];
    } else if (ftb > fta) {
      merged[field] = nb[field];
      merged.fieldUpdatedAt[field] = nb.fieldUpdatedAt[field];
    } else {
      const sa = stableSerialize(na[field]);
      const sb = stableSerialize(nb[field]);
      if (sa >= sb) {
        merged[field] = na[field];
        merged.fieldUpdatedAt[field] = na.fieldUpdatedAt[field] || nb.fieldUpdatedAt[field] || null;
      } else {
        merged[field] = nb[field];
        merged.fieldUpdatedAt[field] = nb.fieldUpdatedAt[field] || na.fieldUpdatedAt[field] || null;
      }
    }
  }

  // Xử lý daXoa: bản mới hơn quyết định, bằng nhau thì daXoa = true thắng
  if (ta > tb) {
    merged.daXoa = Boolean(na.daXoa);
  } else if (tb > ta) {
    merged.daXoa = Boolean(nb.daXoa);
  } else {
    merged.daXoa = Boolean(na.daXoa || nb.daXoa);
  }

  return merged;
}

export function normalizeSongNote(note) {
  if (!note) return null;
  const fallbackTime = note.suaLuc || null;
  const fieldUpdatedAt = { ...(note.fieldUpdatedAt || {}) };
  const result = {
    songId: note.songId,
    daXoa: Boolean(note.daXoa),
    suaLuc: fallbackTime,
    fieldUpdatedAt: {},
  };
  for (const field of SONG_NOTE_FIELDS) {
    result[field] = note[field] ?? '';
    result.fieldUpdatedAt[field] =
      fieldUpdatedAt[field] || (result[field] ? fallbackTime : null);
  }
  return result;
}

/**
 * Gộp document theo suaLuc mới nhất (dùng cho customSongs và setlists).
 * Bằng nhau thì daXoa = true thắng, rồi đến tie-breaker cố định.
 */
export function mergeLwwRecord(a, b) {
  if (!a) return { ...b };
  if (!b) return { ...a };

  const ta = toTimeMs(a.suaLuc);
  const tb = toTimeMs(b.suaLuc);

  if (ta > tb) return { ...a };
  if (tb > ta) return { ...b };

  if (Boolean(a.daXoa) !== Boolean(b.daXoa)) {
    return a.daXoa ? { ...a } : { ...b };
  }

  return stableSerialize(a) >= stableSerialize(b) ? { ...a } : { ...b };
}

export function mergeCustomSong(a, b) {
  return mergeLwwRecord(a, b);
}

export function mergeSetlist(a, b) {
  return mergeLwwRecord(a, b);
}

/**
 * Gộp hai phiên bản của một bản ghi theo đúng quy tắc của collection.
 */
export function mergeRecord(collection, a, b) {
  if (collection === 'events') return mergeEvent(a, b);
  if (collection === 'songNotes') return mergeSongNote(a, b);
  if (collection === 'customSongs') return mergeCustomSong(a, b);
  return mergeSetlist(a, b);
}

/**
 * Gộp toàn bộ dữ liệu cá nhân (dùng cho Nhập JSON "Gộp" và đăng nhập đồng bộ lần đầu).
 */
export function mergeAllData(local, incoming) {
  const events = mergeEventsList(local?.events || [], incoming?.events || []);

  const notesMap = new Map();
  for (const n of local?.songNotes || []) {
    if (n && n.songId) notesMap.set(n.songId, normalizeSongNote(n));
  }
  for (const n of incoming?.songNotes || []) {
    if (!n || !n.songId) continue;
    notesMap.set(
      n.songId,
      notesMap.has(n.songId) ? mergeSongNote(notesMap.get(n.songId), n) : normalizeSongNote(n)
    );
  }

  const customMap = new Map();
  for (const s of local?.customSongs || []) {
    if (s && s.id) customMap.set(s.id, { ...s });
  }
  for (const s of incoming?.customSongs || []) {
    if (!s || !s.id) continue;
    customMap.set(
      s.id,
      customMap.has(s.id) ? mergeCustomSong(customMap.get(s.id), s) : { ...s }
    );
  }

  const setlistsMap = new Map();
  for (const sl of local?.setlists || []) {
    if (sl && sl.id) setlistsMap.set(sl.id, { ...sl });
  }
  for (const sl of incoming?.setlists || []) {
    if (!sl || !sl.id) continue;
    setlistsMap.set(
      sl.id,
      setlistsMap.has(sl.id) ? mergeSetlist(setlistsMap.get(sl.id), sl) : { ...sl }
    );
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    events,
    songNotes: Array.from(notesMap.values()),
    customSongs: Array.from(customMap.values()),
    setlists: Array.from(setlistsMap.values()),
  };
}

/**
 * Kiểm tra cấu trúc tệp JSON sao lưu trước khi nhập.
 */
export function validateImportPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Tệp sao lưu không phải là đối tượng JSON hợp lệ.' };
  }

  const data = raw.data && typeof raw.data === 'object' ? raw.data : raw;

  if (!Array.isArray(data.events) || !Array.isArray(data.songNotes) || !Array.isArray(data.customSongs) || !Array.isArray(data.setlists)) {
    return {
      ok: false,
      error: 'Tệp sao lưu thiếu một trong các mục bắt buộc: events, songNotes, customSongs, setlists.',
    };
  }

  for (const ev of data.events) {
    if (!ev || typeof ev.eventId !== 'string' || typeof ev.songId !== 'string' || !['cong', 'tru', 'dat-diem'].includes(ev.loai)) {
      return { ok: false, error: 'Có sự kiện lượt hát bị hỏng hoặc thiếu thông tin.' };
    }
  }

  for (const note of data.songNotes) {
    if (!note || typeof note.songId !== 'string') {
      return { ok: false, error: 'Có ghi chú bài hát thiếu songId.' };
    }
  }

  for (const song of data.customSongs) {
    if (!song || typeof song.id !== 'string' || typeof song.ten !== 'string') {
      return { ok: false, error: 'Có bài hát tự thêm thiếu id hoặc tên.' };
    }
  }

  for (const sl of data.setlists) {
    if (!sl || typeof sl.id !== 'string' || typeof sl.ten !== 'string' || !Array.isArray(sl.items)) {
      return { ok: false, error: 'Có danh sách buổi hát bị hỏng cấu trúc.' };
    }
  }

  return {
    ok: true,
    normalized: {
      schemaVersion: Number(raw.schemaVersion || data.schemaVersion || SCHEMA_VERSION),
      events: data.events,
      songNotes: data.songNotes.map(normalizeSongNote),
      customSongs: data.customSongs,
      setlists: data.setlists,
    },
  };
}
