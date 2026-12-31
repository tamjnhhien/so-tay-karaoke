#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const VALID_CATEGORIES = new Set([
  'top-hit',
  'bolero',
  'tinh-khuc-xua',
  'que-huong',
  'vpop-8x9x',
  'vpop-moi',
  'rock-band',
  'hoa-loi-viet',
  'quoc-te',
]);

const MIN_PER_CATEGORY = 25;
const MAX_HOOK_WORDS = 20;
const MAX_HINT_WORDS = 18;

const VALID_OCCASIONS = new Set([
  'dam-cuoi',
  'tiec-tung',
  'karaoke',
  'ban-be',
  'guitar',
  'piano',
]);

const VALID_MOODS = new Set(['vui', 'lang-man', 'buon', 'soi-dong', 'hoai-niem']);
const VALID_AGES = new Set(['duoi-25', '25-40', '40-60', 'tren-60']);
const VALID_STYLES = new Set(['nam', 'nu', 'song-ca', 'ai-cung-hat-duoc']);
const VALID_TEMPOS = new Set(['cham', 'vua', 'nhanh']);
const VALID_YEAR_TYPES = new Set(['sang-tac', 'phat-hanh', 'uoc-chung']);
const VALID_CONFIDENCE = new Set(['cao', 'trung-binh', 'thap']);

const REQUIRED_FIELDS = [
  'id',
  'ten',
  'tacGia',
  'tacGiaLoiViet',
  'caSi',
  'nam',
  'loaiNam',
  'theLoai',
  'dip',
  'tamTrang',
  'doTuoi',
  'kieuHat',
  'doKho',
  'lyDoDoKho',
  'nhip',
  'diepKhuc',
  'goiY',
  'doTinCay',
];

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENT_YEAR = new Date().getFullYear();

function normalizeText(str) {
  return String(str || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function countWords(str) {
  const trimmed = String(str || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const errors = [];
const warnings = [];
const nonHighConfidence = [];

function addError(msg) {
  errors.push(msg);
}

// 1. Validate categories.json
const categoriesPath = path.join(ROOT, 'data', 'categories.json');
let categoriesData;
try {
  categoriesData = JSON.parse(fs.readFileSync(categoriesPath, 'utf8'));
} catch (err) {
  addError(`Không đọc/parse được data/categories.json: ${err.message}`);
}

if (categoriesData) {
  if (!Array.isArray(categoriesData.categories) || categoriesData.categories.length !== VALID_CATEGORIES.size) {
    addError(`data/categories.json phải có đúng ${VALID_CATEGORIES.size} thể loại trong mảng categories.`);
  } else {
    for (const cat of categoriesData.categories) {
      if (!VALID_CATEGORIES.has(cat.id)) {
        addError(`Thể loại không hợp lệ trong categories.json: ${cat.id}`);
      }
      if (!cat.ten || !cat.mau) {
        addError(`Thể loại ${cat.id} thiếu ten hoặc mau.`);
      }
    }
  }
}

// 2. Validate each category song file
const seenIds = new Map();
const seenTitleAuthor = new Map();
const occasionCounts = new Map();
for (const occ of VALID_OCCASIONS) {
  occasionCounts.set(occ, 0);
}

let totalSongs = 0;

for (const catId of VALID_CATEGORIES) {
  const filePath = path.join(ROOT, 'data', 'songs', `${catId}.json`);
  const relPath = `data/songs/${catId}.json`;

  if (!fs.existsSync(filePath)) {
    addError(`Thiếu file thể loại: ${relPath}`);
    continue;
  }

  let songs;
  try {
    songs = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    addError(`JSON hỏng tại ${relPath}: ${err.message}`);
    continue;
  }

  if (!Array.isArray(songs)) {
    addError(`${relPath} phải là một mảng JSON.`);
    continue;
  }

  if (songs.length < MIN_PER_CATEGORY) {
    addError(`${relPath} phải có ít nhất ${MIN_PER_CATEGORY} bài (hiện có ${songs.length} bài).`);
  }

  songs.forEach((song, index) => {
    totalSongs += 1;
    const prefix = `${relPath}[${index}] (${song?.id || song?.ten || 'không rõ'})`;

    if (!song || typeof song !== 'object' || Array.isArray(song)) {
      addError(`${prefix}: phần tử phải là object.`);
      return;
    }

    for (const field of REQUIRED_FIELDS) {
      if (!(field in song)) {
        addError(`${prefix}: thiếu trường bắt buộc "${field}".`);
      }
    }

    // id
    if (typeof song.id !== 'string' || !SLUG_RE.test(song.id)) {
      addError(`${prefix}: id "${song.id}" phải là slug không dấu (chữ thường, số, gạch ngang).`);
    } else if (seenIds.has(song.id)) {
      addError(`${prefix}: trùng id "${song.id}" với ${seenIds.get(song.id)}.`);
    } else {
      seenIds.set(song.id, relPath);
    }

    // ten
    if (typeof song.ten !== 'string' || !song.ten.trim()) {
      addError(`${prefix}: ten phải là chuỗi không rỗng.`);
    }

    // tacGia
    if (!Array.isArray(song.tacGia) || song.tacGia.some((x) => typeof x !== 'string' || !x.trim())) {
      addError(`${prefix}: tacGia phải là mảng chuỗi không rỗng (hoặc mảng rỗng nếu không chắc).`);
    }

    // tacGiaLoiViet
    if (
      song.tacGiaLoiViet !== null &&
      (typeof song.tacGiaLoiViet !== 'string' || !song.tacGiaLoiViet.trim()) &&
      !(Array.isArray(song.tacGiaLoiViet) && song.tacGiaLoiViet.every((x) => typeof x === 'string' && x.trim()))
    ) {
      addError(`${prefix}: tacGiaLoiViet phải là null, chuỗi không rỗng, hoặc mảng chuỗi.`);
    }

    // caSi
    if (
      !Array.isArray(song.caSi) ||
      song.caSi.length < 1 ||
      song.caSi.length > 3 ||
      song.caSi.some((x) => typeof x !== 'string' || !x.trim())
    ) {
      addError(`${prefix}: caSi phải là mảng từ 1 đến 3 chuỗi không rỗng.`);
    }

    // nam & loaiNam
    if (song.nam !== null) {
      if (!Number.isInteger(song.nam) || song.nam < 1900 || song.nam > CURRENT_YEAR) {
        addError(`${prefix}: nam (${song.nam}) phải là null hoặc số nguyên từ 1900 đến ${CURRENT_YEAR}.`);
      }
    }
    if (!VALID_YEAR_TYPES.has(song.loaiNam)) {
      addError(`${prefix}: loaiNam "${song.loaiNam}" không hợp lệ.`);
    }

    // theLoai
    if (!VALID_CATEGORIES.has(song.theLoai)) {
      addError(`${prefix}: theLoai "${song.theLoai}" ngoài danh mục.`);
    } else if (song.theLoai !== catId) {
      addError(`${prefix}: theLoai "${song.theLoai}" không khớp với tên file "${catId}.json".`);
    }

    // dip
    if (!Array.isArray(song.dip) || song.dip.length === 0) {
      addError(`${prefix}: dip phải là mảng có ít nhất 1 dịp.`);
    } else {
      const uniqueDips = new Set();
      for (const d of song.dip) {
        if (!VALID_OCCASIONS.has(d)) {
          addError(`${prefix}: dịp "${d}" không hợp lệ.`);
        } else if (uniqueDips.has(d)) {
          addError(`${prefix}: dịp "${d}" bị lặp trong cùng bài.`);
        } else {
          uniqueDips.add(d);
          occasionCounts.set(d, (occasionCounts.get(d) || 0) + 1);
        }
      }
    }

    // tamTrang
    if (!Array.isArray(song.tamTrang) || song.tamTrang.length === 0) {
      addError(`${prefix}: tamTrang phải là mảng không rỗng.`);
    } else {
      for (const m of song.tamTrang) {
        if (!VALID_MOODS.has(m)) {
          addError(`${prefix}: tamTrang "${m}" không hợp lệ.`);
        }
      }
      if (song.tamTrang.includes('buon') && Array.isArray(song.dip) && song.dip.includes('dam-cuoi')) {
        addError(`${prefix}: bài tâm trạng buồn không được gắn dịp "dam-cuoi".`);
      }
    }

    // doTuoi
    if (!Array.isArray(song.doTuoi) || song.doTuoi.length === 0) {
      addError(`${prefix}: doTuoi phải là mảng không rỗng.`);
    } else {
      for (const age of song.doTuoi) {
        if (!VALID_AGES.has(age)) {
          addError(`${prefix}: doTuoi "${age}" không hợp lệ.`);
        }
      }
    }

    // kieuHat
    if (!VALID_STYLES.has(song.kieuHat)) {
      addError(`${prefix}: kieuHat "${song.kieuHat}" không hợp lệ.`);
    }

    // doKho & lyDoDoKho
    if (!Number.isInteger(song.doKho) || song.doKho < 1 || song.doKho > 5) {
      addError(`${prefix}: doKho (${song.doKho}) phải là số nguyên từ 1 đến 5.`);
    }
    if (typeof song.lyDoDoKho !== 'string' || !song.lyDoDoKho.trim()) {
      addError(`${prefix}: lyDoDoKho phải là chuỗi không rỗng.`);
    }

    // nhip
    if (!VALID_TEMPOS.has(song.nhip)) {
      addError(`${prefix}: nhip "${song.nhip}" không hợp lệ.`);
    }

    // diepKhuc
    if (typeof song.diepKhuc !== 'string') {
      addError(`${prefix}: diepKhuc phải là chuỗi (có thể rỗng "").`);
    } else if (countWords(song.diepKhuc) > MAX_HOOK_WORDS) {
      addError(`${prefix}: diepKhuc vượt quá ${MAX_HOOK_WORDS} từ (${countWords(song.diepKhuc)} từ): "${song.diepKhuc}".`);
    }

    // goiNho (tùy chọn)
    if ('goiNho' in song && song.goiNho !== undefined) {
      if (typeof song.goiNho !== 'string' || !song.goiNho.trim()) {
        addError(`${prefix}: goiNho nếu có phải là chuỗi không rỗng.`);
      } else if (countWords(song.goiNho) > MAX_HINT_WORDS) {
        addError(`${prefix}: goiNho vượt quá ${MAX_HINT_WORDS} từ (${countWords(song.goiNho)} từ): "${song.goiNho}".`);
      }
    }

    // goiY
    if (typeof song.goiY !== 'string' || !song.goiY.trim()) {
      addError(`${prefix}: goiY phải là chuỗi không rỗng.`);
    }

    // doTinCay
    if (!VALID_CONFIDENCE.has(song.doTinCay)) {
      addError(`${prefix}: doTinCay "${song.doTinCay}" không hợp lệ.`);
    } else if (song.doTinCay !== 'cao') {
      nonHighConfidence.push({
        file: relPath,
        id: song.id,
        ten: song.ten,
        doTinCay: song.doTinCay,
      });
    }

    // Duplicate title + author check (accent-insensitive, case-insensitive)
    if (typeof song.ten === 'string' && Array.isArray(song.tacGia)) {
      const normTitle = normalizeText(song.ten);
      const normAuthors = song.tacGia.map(normalizeText).sort().join('|');
      const key = `${normTitle}::${normAuthors}`;
      if (seenTitleAuthor.has(key)) {
        addError(
          `${prefix}: trùng tên và tác giả ("${song.ten}" / "${song.tacGia.join(', ')}") với ${seenTitleAuthor.get(key)}.`
        );
      } else {
        seenTitleAuthor.set(key, `${relPath} (${song.id})`);
      }
    }
  });
}

// 3. Check occasion minimums
for (const [occ, count] of occasionCounts.entries()) {
  if (count < 30) {
    addError(`Dịp "${occ}" chỉ có ${count} bài (yêu cầu tối thiểu 30 bài).`);
  }
}

// 4. Print report
console.log('=== KIỂM TRA DỮ LIỆU SỔ TAY KARAOKE ===');
console.log(`Tổng số bài: ${totalSongs}`);
console.log('Phân bổ theo dịp:');
for (const [occ, count] of occasionCounts.entries()) {
  console.log(`  - ${occ}: ${count} bài`);
}

if (nonHighConfidence.length > 0) {
  console.log(`\nBài có độ tin cậy chưa cao (${nonHighConfidence.length} bài):`);
  for (const item of nonHighConfidence) {
    console.log(`  - [${item.doTinCay}] ${item.file}: ${item.ten} (${item.id})`);
  }
}

if (warnings.length > 0) {
  console.log(`\nCảnh báo (${warnings.length}):`);
  for (const w of warnings) {
    console.warn(`  ! ${w}`);
  }
}

if (errors.length > 0) {
  console.error(`\nPHÁT HIỆN ${errors.length} LỖI:`);
  for (const e of errors) {
    console.error(`  ✗ ${e}`);
  }
  process.exit(1);
}

console.log('\n✓ Tất cả kiểm tra dữ liệu đều ĐẠT.');
