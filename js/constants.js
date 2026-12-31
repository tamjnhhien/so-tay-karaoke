export const SCHEMA_VERSION = 1;

// Dán địa chỉ Cloudflare Worker (sau khi chạy `npx wrangler deploy` trong thư mục worker/) để cập nhật bảng thịnh hành tức thời. Để rỗng sẽ dùng data/trends.json.
export const TRENDS_API_URL = '';

export const OCCASIONS = [
  { id: 'dam-cuoi', ten: 'Đám cưới' },
  { id: 'tiec-tung', ten: 'Tiệc tùng' },
  { id: 'karaoke', ten: 'Karaoke' },
  { id: 'ban-be', ten: 'Bạn bè' },
  { id: 'guitar', ten: 'Acoustic Guitar' },
  { id: 'piano', ten: 'Acoustic Piano' },
];

export const MOODS = [
  { id: 'vui', ten: 'Vui tươi' },
  { id: 'lang-man', ten: 'Lãng mạn' },
  { id: 'buon', ten: 'Buồn, sâu lắng' },
  { id: 'soi-dong', ten: 'Sôi động' },
  { id: 'hoai-niem', ten: 'Hoài niệm' },
];

export const AGE_GROUPS = [
  { id: 'duoi-25', ten: 'Dưới 25 tuổi' },
  { id: '25-40', ten: '25–40 tuổi' },
  { id: '40-60', ten: '40–60 tuổi' },
  { id: 'tren-60', ten: 'Trên 60 tuổi' },
];

export const SINGING_STYLES = [
  { id: 'nam', ten: 'Giọng nam' },
  { id: 'nu', ten: 'Giọng nữ' },
  { id: 'song-ca', ten: 'Song ca' },
  { id: 'ai-cung-hat-duoc', ten: 'Ai cũng hát được' },
];

export const TEMPOS = [
  { id: 'cham', ten: 'Chậm' },
  { id: 'vua', ten: 'Vừa' },
  { id: 'nhanh', ten: 'Nhanh' },
];

export const YEAR_TYPES = {
  'sang-tac': 'Sáng tác',
  'phat-hanh': 'Phát hành',
  'uoc-chung': 'Ước chừng',
};

export const PRACTICE_STATUSES = [
  { id: '', ten: 'Chưa gắn trạng thái' },
  { id: 'muon-tap', ten: 'Muốn tập' },
  { id: 'dang-tap', ten: 'Đang tập' },
  { id: 'hat-tot', ten: 'Hát tốt' },
];

export const NOT_FOR_ME_REASONS = [
  { id: 'khong-thich', ten: 'Không thích' },
  { id: 'qua-cao', ten: 'Quá cao' },
  { id: 'qua-thap', ten: 'Quá thấp' },
  { id: 'kho-thuoc', ten: 'Khó thuộc' },
];

export const DECADES = [
  { id: 'truoc-1975', ten: 'Trước 1975' },
  { id: '1975-1989', ten: '1975–1989' },
  { id: '1990-1999', ten: 'Thập niên 90' },
  { id: '2000-2009', ten: 'Thập niên 2000' },
  { id: '2010-2019', ten: 'Thập niên 2010' },
  { id: '2020-nay', ten: 'Từ 2020 đến nay' },
];

export const SONG_NOTE_FIELDS = [
  'diepKhuc',
  'tone',
  'capo',
  'maSo',
  'ghiChu',
  'trangThai',
];

export function normalizeVietnamese(str) {
  return String(str || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const tpl = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';
  return tpl.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowIso() {
  return new Date().toISOString();
}

/**
 * Mốc thời gian cho lần sửa kế tiếp: luôn mới hơn bản trước, kể cả khi đồng hồ máy này chạy chậm.
 */
export function stampAfter(...previous) {
  const latest = Math.max(0, ...previous.map((p) => Date.parse(p) || 0));
  return new Date(Math.max(Date.now(), latest + 1)).toISOString();
}

export function labelOf(list, id, fallback = '—') {
  const found = list.find((x) => x.id === id);
  return found ? found.ten : fallback;
}

export function formatDateTimeVN(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeShortVN(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateShortVN(iso) {
  if (!iso) return 'Chưa hát';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa hát';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function getCategoryCssVar(catId) {
  return `var(--cat-${catId}, var(--accent))`;
}

export function matchesDecade(year, decadeId) {
  if (!decadeId) return true;
  if (typeof year !== 'number') return false;
  switch (decadeId) {
    case 'truoc-1975':
      return year < 1975;
    case '1975-1989':
      return year >= 1975 && year <= 1989;
    case '1990-1999':
      return year >= 1990 && year <= 1999;
    case '2000-2009':
      return year >= 2000 && year <= 2009;
    case '2010-2019':
      return year >= 2010 && year <= 2019;
    case '2020-nay':
      return year >= 2020;
    default:
      return true;
  }
}
