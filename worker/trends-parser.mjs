/**
 * Bộ phân tích và lọc bảng thịnh hành Apple Music Việt Nam.
 * Không phụ thuộc API của Node.js để dùng chung giữa scripts/fetch-trends.mjs và worker/index.mjs.
 */

export const APPLE_TRENDS_URL =
  'https://rss.marketingtools.apple.com/api/v2/vn/music/most-played/100/songs.json';

export const TRENDS_SOURCE = 'Apple Music Việt Nam, bài hát nghe nhiều nhất';

const VIETNAMESE_LETTERS =
  /[ăâđêôơưàảãạằẳẵặầẩẫấậẻẽẹềểễếệìỉĩịòỏõọồổỗốộờởỡớợùủũụừửữứựỳỷỹỵ]/i;

const key = (s) => String(s).normalize('NFC').toLowerCase().trim();

const splitArtists = (s) =>
  String(s || '')
    .split(/,\s*|\s+&\s+/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Tách "Tên bài (feat. A & B)" thành tên bài và danh sách ca sĩ. */
export function parseEntry(entry) {
  const raw = String(entry?.name || '').normalize('NFC');
  const feat = raw.match(/\s*[([]feat\.\s*([^)\]]*)[)\]]/i);
  const names = [...splitArtists(entry?.artistName), ...splitArtists(feat?.[1])].map((n) =>
    n.normalize('NFC')
  );
  const year = Number.parseInt(String(entry?.releaseDate || '').slice(0, 4), 10);
  return {
    ten: (feat ? raw.replace(feat[0], '') : raw).trim(),
    caSi: [...new Map(names.map((n) => [key(n), n])).values()],
    nam: Number.isInteger(year) ? year : null,
  };
}

/**
 * Bảng xếp hạng không ghi ngôn ngữ, nên coi là nhạc Việt khi tên bài hoặc ca sĩ có chữ tiếng Việt,
 * hoặc ca sĩ đã được nhận ra là ca sĩ Việt (qua bài khác trong bảng hoặc qua danh sách ca sĩ biết trước).
 */
export function keepVietnamese(items, knownArtists = []) {
  const known = new Set(knownArtists.map(key));
  const hasLetters = (it) => VIETNAMESE_LETTERS.test([it.ten, ...it.caSi].join(' '));
  for (const it of items) if (hasLetters(it)) it.caSi.forEach((n) => known.add(key(n)));
  return items.filter((it) => hasLetters(it) || it.caSi.some((n) => known.has(key(n))));
}

/**
 * Chuyển phản hồi JSON của Apple Music RSS sang định dạng data/trends.json.
 */
export function buildTrendsPayload(feed, knownArtists = []) {
  const items = keepVietnamese((feed?.results || []).map(parseEntry), knownArtists);
  return {
    updatedAt: new Date(feed?.updated || Date.now()).toISOString(),
    source: TRENDS_SOURCE,
    items: items.slice(0, 50),
  };
}
