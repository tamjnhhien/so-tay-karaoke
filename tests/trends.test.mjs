import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, keepVietnamese } from '../scripts/fetch-trends.mjs';
import { findTrendInBook } from '../js/data.js';

test('Tách ca sĩ góp giọng khỏi tên bài', () => {
  const it = parseEntry({ name: 'Tìm Em (feat. Bảo Anh)', artistName: 'Hngle', releaseDate: '2026-06-18' });
  assert.deepEqual(it, { ten: 'Tìm Em', caSi: ['Hngle', 'Bảo Anh'], nam: 2026 });
});

test('Giữ nhạc Việt có tên tiếng Anh, bỏ nhạc ngoại', () => {
  const mk = (ten, ...caSi) => ({ ten, caSi });
  const kept = keepVietnamese(
    [
      mk('DANCING IN THE DARK', 'SOOBIN'),
      mk('Tháng Năm', 'SOOBIN'),
      mk('In Love', 'Low G', 'JustaTee'),
      mk('SWIM', 'BTS'),
    ],
    ['JustaTee']
  );
  assert.deepEqual(kept.map((i) => i.ten), ['DANCING IN THE DARK', 'Tháng Năm', 'In Love']);
});

test('Trùng tên nhưng khác ca sĩ thì không coi là đã có trong sổ', () => {
  const songs = [{ id: 'a', ten: 'Quê Hương', caSi: ['Cẩm Ly'], tacGia: [] }];
  assert.equal(findTrendInBook(songs, { ten: 'Quê hương', caSi: ['Người Khác'] }), null);
  assert.equal(findTrendInBook(songs, { ten: 'quê hương', caSi: ['cẩm ly'] }).id, 'a');
});
