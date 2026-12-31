import { normalizeVietnamese, matchesDecade, OCCASIONS, TRENDS_API_URL } from './constants.js';

/**
 * Tải danh mục thể loại và 8 file dữ liệu bài hát mẫu bằng đường dẫn tương đối.
 */
export async function loadBuiltInCatalog() {
  const catRes = await fetch('./data/categories.json');
  if (!catRes.ok) {
    throw new Error('Không thể tải data/categories.json');
  }
  const catJson = await catRes.json();
  const categories = catJson.categories || [];

  const songArrays = await Promise.all(
    categories.map(async (cat) => {
      const res = await fetch(`./data/songs/${cat.id}.json`);
      if (!res.ok) {
        throw new Error(`Không thể tải data/songs/${cat.id}.json`);
      }
      return res.json();
    })
  );

  const builtInSongs = songArrays.flat().map((song) => ({
    ...song,
    isCustom: false,
  }));

  return {
    categories,
    occasions: catJson.occasions || OCCASIONS,
    builtInSongs,
  };
}

export function isValidTrendsPayload(data) {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray(data.items) &&
      typeof data.updatedAt === 'string' &&
      !Number.isNaN(Date.parse(data.updatedAt))
  );
}

/**
 * Chọn bảng thịnh hành có updatedAt mới hơn giữa hai bản (bỏ qua bản không hợp lệ).
 */
export function pickNewerTrends(a, b) {
  const validA = isValidTrendsPayload(a);
  const validB = isValidTrendsPayload(b);
  if (validA && !validB) return a;
  if (!validA && validB) return b;
  if (!validA && !validB) return null;
  return Date.parse(a.updatedAt) >= Date.parse(b.updatedAt) ? a : b;
}

async function fetchJsonWithTimeout(url, { fetchImpl = fetch, timeoutMs = 8000, init = {} } = {}) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res || !res.ok) return null;
    const json = await res.json();
    return isValidTrendsPayload(json) ? json : null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Bảng thịnh hành tải riêng, để mạng yếu không làm chậm việc mở danh sách bài.
 * - Khi fresh=true và có apiUrl: gọi Worker (tối đa 8 giây); lỗi hoặc quá giờ thì quay về data/trends.json.
 * - Khi fresh=false: tải data/trends.json và chọn bản có updatedAt mới hơn giữa bản đã lưu trên máy và data/trends.json.
 */
export async function loadTrends({
  fresh = false,
  apiUrl = TRENDS_API_URL,
  savedTrends = null,
  fetchImpl = fetch,
  timeoutMs = 8000,
  onWorkerData = null,
} = {}) {
  const trimmedApi = typeof apiUrl === 'string' ? apiUrl.trim() : '';

  if (fresh && trimmedApi) {
    const fromWorker = await fetchJsonWithTimeout(trimmedApi, {
      fetchImpl,
      timeoutMs,
      init: { cache: 'no-store' },
    });
    if (fromWorker) {
      if (typeof onWorkerData === 'function') onWorkerData(fromWorker);
      return fromWorker;
    }
  }

  let staticData = null;
  try {
    const res = await (fresh
      ? fetchImpl(`./data/trends.json?t=${Date.now()}`, { cache: 'no-store' })
      : fetchImpl('./data/trends.json'));
    if (res && res.ok) {
      const json = await res.json();
      if (isValidTrendsPayload(json)) staticData = json;
    }
  } catch {
    staticData = null;
  }

  if (fresh) {
    return staticData;
  }
  return pickNewerTrends(savedTrends, staticData);
}

/**
 * Tìm bài trong sổ trùng với bài thịnh hành: cùng tên và có chung ít nhất một ca sĩ hoặc tác giả
 * (nhiều bài khác nhau có tên giống nhau).
 */
export function findTrendInBook(songs, item) {
  const title = normalizeVietnamese(item.ten);
  const artists = new Set((item.caSi || []).map(normalizeVietnamese));
  return (
    songs.find(
      (s) =>
        normalizeVietnamese(s.ten) === title &&
        [...(s.caSi || []), ...(s.tacGia || [])].some((n) => artists.has(normalizeVietnamese(n)))
    ) || null
  );
}

/**
 * Gộp bài mẫu với bài tự thêm chưa bị xóa.
 */
export function combineCatalog(builtInSongs, customSongs) {
  const activeCustom = (customSongs || [])
    .filter((s) => s && s.daXoa !== true)
    .map((s) => ({
      tacGia: [],
      tacGiaLoiViet: null,
      caSi: [],
      nam: null,
      loaiNam: 'uoc-chung',
      dip: [],
      tamTrang: [],
      doTuoi: [],
      kieuHat: 'ai-cung-hat-duoc',
      doKho: 2,
      lyDoDoKho: '',
      nhip: 'vua',
      diepKhuc: '',
      goiY: '',
      doTinCay: 'cao',
      ...s,
      isCustom: true,
    }));

  return [...builtInSongs, ...activeCustom];
}

/**
 * Lấy câu điệp khúc hiệu lực (chỉ tính ghi chú riêng hoặc diepKhuc; không tính goiNho).
 */
export function getEffectiveHook(song, note) {
  if (note && note.daXoa !== true && typeof note.diepKhuc === 'string' && note.diepKhuc.trim()) {
    return note.diepKhuc.trim();
  }
  return (song.diepKhuc || '').trim();
}

/**
 * Thứ tự ưu tiên dòng hiển thị dưới tên bài:
 * 1) câu người dùng tự ghi (note.diepKhuc)
 * 2) diepKhuc trong dữ liệu mẫu
 * 3) goiNho (mô tả gợi nhớ, không phải lời hát)
 */
export function getDisplayLine(song, note) {
  if (note && note.daXoa !== true && typeof note.diepKhuc === 'string' && note.diepKhuc.trim()) {
    return { text: note.diepKhuc.trim(), kind: 'user' };
  }
  if (typeof song.diepKhuc === 'string' && song.diepKhuc.trim()) {
    return { text: song.diepKhuc.trim(), kind: 'lyric' };
  }
  if (typeof song.goiNho === 'string' && song.goiNho.trim()) {
    return { text: song.goiNho.trim(), kind: 'hint' };
  }
  return { text: '', kind: 'empty' };
}

/**
 * Lọc và sắp xếp danh sách bài hát theo bộ lọc + tìm kiếm không dấu + điểm số.
 */
export function filterAndSortSongs(songs, { filters, scoresMap, notesMap }) {
  const q = normalizeVietnamese(filters.query || '');
  const hideNegative = Boolean(filters.hideNegative);

  const matched = [];
  for (const song of songs) {
    const scoreInfo = scoresMap.get(song.id) || {
      score: 0,
      sungCount: 0,
      lastSungAt: null,
      lastReason: null,
    };
    const note = notesMap.get(song.id) || null;
    const isNegative = scoreInfo.score < 0;

    if (hideNegative && isNegative) continue;

    if (filters.theLoai && song.theLoai !== filters.theLoai) continue;
    if (filters.caSi && !(song.caSi || []).includes(filters.caSi)) continue;
    if (filters.dip && !(song.dip || []).includes(filters.dip)) continue;
    if (filters.nam && Number(song.nam) !== Number(filters.nam)) continue;
    if (filters.thapNien && !matchesDecade(song.nam, filters.thapNien)) continue;
    if (filters.doTuoi && !(song.doTuoi || []).includes(filters.doTuoi)) continue;
    if (filters.tamTrang && !(song.tamTrang || []).includes(filters.tamTrang)) continue;
    if (filters.kieuHat && song.kieuHat !== filters.kieuHat) continue;
    if (filters.doKho && Number(song.doKho) !== Number(filters.doKho)) continue;

    const hook = getEffectiveHook(song, note);
    const displayLine = getDisplayLine(song, note);

    if (q) {
      const haystack = normalizeVietnamese(
        [
          song.ten,
          ...(song.tacGia || []),
          song.tacGiaLoiViet || '',
          ...(song.caSi || []),
          hook,
          song.diepKhuc || '',
          song.goiNho || '',
        ].join(' ')
      );
      if (!haystack.includes(q)) continue;
    }

    matched.push({
      song,
      scoreInfo,
      note,
      hook,
      displayLine,
      isNegative,
    });
  }

  const sortBy = filters.sort || 'ten';

  matched.sort((a, b) => {
    // Mặc định luôn đưa bài điểm âm xuống cuối
    if (a.isNegative !== b.isNegative) {
      return a.isNegative ? 1 : -1;
    }

    if (sortBy === 'nam') {
      const ya = typeof a.song.nam === 'number' ? a.song.nam : -9999;
      const yb = typeof b.song.nam === 'number' ? b.song.nam : -9999;
      if (yb !== ya) return yb - ya;
    } else if (sortBy === 'hat-nhieu') {
      if (b.scoreInfo.score !== a.scoreInfo.score) {
        return b.scoreInfo.score - a.scoreInfo.score;
      }
      if (b.scoreInfo.sungCount !== a.scoreInfo.sungCount) {
        return b.scoreInfo.sungCount - a.scoreInfo.sungCount;
      }
    } else if (sortBy === 'lau-chua-hat') {
      const ta = a.scoreInfo.lastSungAt ? Date.parse(a.scoreInfo.lastSungAt) : 0;
      const tb = b.scoreInfo.lastSungAt ? Date.parse(b.scoreInfo.lastSungAt) : 0;
      if (ta !== tb) return ta - tb;
    } else if (sortBy === 'de-nhat') {
      const da = a.song.doKho || 3;
      const db = b.song.doKho || 3;
      if (da !== db) return da - db;
    }

    return a.song.ten.localeCompare(b.song.ten, 'vi');
  });

  return matched;
}

/**
 * Gợi ý 5 bài cho tính năng "Hát gì bây giờ?".
 * Ưu tiên bài trạng thái "hat-tot" và lâu chưa hát, loại bài điểm âm.
 */
export function suggestSongs(
  songs,
  { dip, doTuoi, tamTrang, scoresMap, notesMap, excludeIds = [], limit = 5 }
) {
  const excluded = new Set(excludeIds);
  const now = Date.now();

  const candidates = [];
  for (const song of songs) {
    if (excluded.has(song.id)) continue;
    const scoreInfo = scoresMap.get(song.id) || {
      score: 0,
      sungCount: 0,
      lastSungAt: null,
    };
    if (scoreInfo.score < 0) continue;

    // Nếu chọn đám cưới, tuyệt đối loại bài tâm trạng buồn
    if (dip === 'dam-cuoi' && (song.tamTrang || []).includes('buon')) {
      continue;
    }

    let matchPoints = 0;
    const reasons = [];

    if (dip) {
      if ((song.dip || []).includes(dip)) {
        matchPoints += 40;
        reasons.push('đúng dịp hát');
      } else {
        continue; // Bắt buộc khớp dịp khi người dùng chọn dịp
      }
    }

    if (doTuoi) {
      if ((song.doTuoi || []).includes(doTuoi)) {
        matchPoints += 25;
        reasons.push('hợp độ tuổi người nghe');
      }
    }

    if (tamTrang) {
      if ((song.tamTrang || []).includes(tamTrang)) {
        matchPoints += 25;
        reasons.push('đúng tâm trạng');
      }
    }

    const note = notesMap.get(song.id);
    if (note && note.daXoa !== true && note.trangThai === 'hat-tot') {
      matchPoints += 35;
      reasons.push('bài bạn hát tốt');
    } else if (note && note.daXoa !== true && note.trangThai === 'dang-tap') {
      matchPoints += 10;
    }

    // Ưu tiên lâu chưa hát (hoặc chưa hát lần nào nhưng đã quen/dễ hát)
    if (scoreInfo.lastSungAt) {
      const days = Math.floor((now - Date.parse(scoreInfo.lastSungAt)) / (1000 * 60 * 60 * 24));
      if (days >= 14) {
        matchPoints += Math.min(25, 10 + Math.floor(days / 10));
        reasons.push(`đã ${days} ngày chưa hát lại`);
      }
    } else {
      matchPoints += 12;
      reasons.push('lâu chưa lên sóng');
    }

    if (song.doKho <= 2) {
      matchPoints += 6;
    }

    // Thêm chút ngẫu nhiên nhẹ để nút "Đổi gợi ý khác" đa dạng nhưng vẫn ưu tiên nhóm đầu
    const jitter = Math.random() * 8;
    candidates.push({
      song,
      scoreInfo,
      note,
      rank: matchPoints + jitter,
      reasonText: reasons.length > 0 ? reasons.join(', ') : song.goiY || 'Dễ hát và dễ vào không khí',
    });
  }

  candidates.sort((a, b) => b.rank - a.rank);
  return candidates.slice(0, limit);
}

/**
 * Tạo liên kết tìm kiếm (YouTube karaoke, YouTube bản gốc, HopAmChuan, Google lời bài hát).
 */
export function buildExternalSearchLinks(song) {
  const singer = (song.caSi && song.caSi[0]) || '';
  const baseQuery = `${song.ten} ${singer}`.trim();
  return {
    youtubeKaraoke: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.ten} karaoke ${singer}`.trim())}`,
    youtubeOriginal: `https://www.youtube.com/results?search_query=${encodeURIComponent(baseQuery)}`,
    chords: `https://hopamchuan.com/search?q=${encodeURIComponent(song.ten)}`,
    lyrics: `https://www.google.com/search?q=${encodeURIComponent(`lời bài hát ${baseQuery}`)}`,
  };
}

/**
 * Tính các thống kê ngắn cho màn hình Thống kê.
 */
export function computeStats(songs, scoresMap, notesMap, occasions) {
  const mostSung = [];
  const notSungRecently = [];
  const wantToPractice = [];
  const goodByOccasion = new Map();
  for (const occ of occasions) {
    goodByOccasion.set(occ.id, 0);
  }

  for (const song of songs) {
    const scoreInfo = scoresMap.get(song.id) || { score: 0, sungCount: 0, lastSungAt: null };
    const note = notesMap.get(song.id);
    const activeNote = note && note.daXoa !== true ? note : null;

    if (scoreInfo.sungCount > 0 && scoreInfo.score >= 0) {
      mostSung.push({ song, scoreInfo });
      notSungRecently.push({ song, scoreInfo });
    }

    if (activeNote && activeNote.trangThai === 'muon-tap') {
      wantToPractice.push({ song, note: activeNote, scoreInfo });
    }

    if (activeNote && activeNote.trangThai === 'hat-tot' && scoreInfo.score >= 0) {
      for (const d of song.dip || []) {
        if (goodByOccasion.has(d)) {
          goodByOccasion.set(d, goodByOccasion.get(d) + 1);
        }
      }
    }
  }

  mostSung.sort((a, b) => b.scoreInfo.sungCount - a.scoreInfo.sungCount || b.scoreInfo.score - a.scoreInfo.score);
  notSungRecently.sort((a, b) => {
    const ta = a.scoreInfo.lastSungAt ? Date.parse(a.scoreInfo.lastSungAt) : 0;
    const tb = b.scoreInfo.lastSungAt ? Date.parse(b.scoreInfo.lastSungAt) : 0;
    return ta - tb;
  });

  return {
    totalSongs: songs.length,
    totalSungEvents: Array.from(scoresMap.values()).reduce((acc, s) => acc + s.sungCount, 0),
    mostSung: mostSung.slice(0, 10),
    notSungRecently: notSungRecently.slice(0, 10),
    wantToPractice,
    goodByOccasion: occasions.map((occ) => ({
      ...occ,
      count: goodByOccasion.get(occ.id) || 0,
    })),
  };
}
