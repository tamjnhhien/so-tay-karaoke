import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  computeSongScore,
  computeAllScores,
  mergeAllData,
  validateImportPayload,
} from '../js/merge.js';
import { filterAndSortSongs, suggestSongs, getDisplayLine, getEffectiveHook } from '../js/data.js';

describe('Tính điểm từ nhật ký sự kiện và tìm kiếm/lọc', () => {
  it('tính đúng điểm cho chuỗi cong, tru, dat-diem theo thứ tự thoiGian và eventId', () => {
    const events = [
      { eventId: 'e2', songId: 'diem-xua', thoiGian: '2026-01-02T10:00:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-01-02T10:00:00.000Z' },
      { eventId: 'e1', songId: 'diem-xua', thoiGian: '2026-01-01T10:00:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-01-01T10:00:00.000Z' },
      { eventId: 'e3', songId: 'diem-xua', thoiGian: '2026-01-03T10:00:00.000Z', loai: 'tru', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-01-03T10:00:00.000Z' },
    ];
    const res = computeSongScore(events, 'diem-xua');
    assert.equal(res.score, 1);
    assert.equal(res.sungCount, 2);
    assert.equal(res.lastSungAt, '2026-01-02T10:00:00.000Z');
  });

  it('Mục 3: bấm trừ từ 0 ra -1, hoàn tác (daXoa = true) trở về 0', () => {
    const ev = {
      eventId: 'ev-minus-1',
      songId: 'duyen-phan',
      thoiGian: '2026-02-01T12:00:00.000Z',
      loai: 'tru',
      giaTri: null,
      lyDo: null,
      daXoa: false,
      suaLuc: '2026-02-01T12:00:00.000Z',
    };
    assert.equal(computeSongScore([ev], 'duyen-phan').score, -1);

    const undone = { ...ev, daXoa: true, suaLuc: '2026-02-01T12:00:03.000Z' };
    assert.equal(computeSongScore([undone], 'duyen-phan').score, 0);
  });

  it('Mục 5: xuất rồi nhập gộp hai lần liên tiếp không làm đổi số lượt', () => {
    const data = {
      events: [
        { eventId: 'a1', songId: 'sau-tat-ca', thoiGian: '2026-01-10T10:00:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-01-10T10:00:00.000Z' },
        { eventId: 'a2', songId: 'sau-tat-ca', thoiGian: '2026-01-11T10:00:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-01-11T10:00:00.000Z' },
      ],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };
    const mergedOnce = mergeAllData(data, data);
    const mergedTwice = mergeAllData(mergedOnce, data);
    assert.equal(mergedTwice.events.length, 2);
    assert.equal(computeSongScore(mergedTwice.events, 'sau-tat-ca').score, 2);
  });

  it('Mục 6: validateImportPayload phát hiện dữ liệu hỏng và trả lỗi rõ ràng', () => {
    assert.equal(validateImportPayload(null).ok, false);
    assert.equal(validateImportPayload([]).ok, false);
    assert.equal(validateImportPayload({ events: 'sai' }).ok, false);
    assert.equal(
      validateImportPayload({
        events: [{ eventId: '1', songId: 'x', loai: 'khong-hop-le' }],
        songNotes: [],
        customSongs: [],
        setlists: [],
      }).ok,
      false
    );
  });

  it('Mục 2 & bài điểm âm: tìm không dấu (đ = d) ra bài có dấu và đẩy bài âm xuống cuối', () => {
    const songs = [
      { id: 'duyen-phan', ten: 'Duyên Phận', tacGia: ['Thái Thịnh'], caSi: ['Như Quỳnh'], theLoai: 'bolero', dip: ['karaoke'], tamTrang: ['buon'], doTuoi: ['25-40'], kieuHat: 'nu', doKho: 3, diepKhuc: '' },
      { id: 'duong-den-ngay-vinh-quang', ten: 'Đường Đến Ngày Vinh Quang', tacGia: ['Trần Lập'], caSi: ['Bức Tường'], theLoai: 'rock-band', dip: ['karaoke'], tamTrang: ['vui'], doTuoi: ['25-40'], kieuHat: 'ai-cung-hat-duoc', doKho: 2, diepKhuc: '' },
    ];
    const events = [
      { eventId: 'neg-1', songId: 'duong-den-ngay-vinh-quang', thoiGian: '2026-01-01T00:00:00.000Z', loai: 'tru', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-01-01T00:00:00.000Z' },
    ];
    const scoresMap = computeAllScores(events);
    const notesMap = new Map();

    // Tìm không dấu "duong den ngay" phải ra "Đường Đến Ngày Vinh Quang"
    const searchRes = filterAndSortSongs(songs, {
      filters: { query: 'duong den ngay', sort: 'ten', hideNegative: false },
      scoresMap,
      notesMap,
    });
    assert.equal(searchRes.length, 1);
    assert.equal(searchRes[0].song.id, 'duong-den-ngay-vinh-quang');

    // Khi hiện tất cả: bài điểm âm phải nằm cuối dù tên có thể đứng trước
    const allRes = filterAndSortSongs(songs, {
      filters: { query: '', sort: 'ten', hideNegative: false },
      scoresMap,
      notesMap,
    });
    assert.equal(allRes[allRes.length - 1].song.id, 'duong-den-ngay-vinh-quang');

    // Khi bật ẩn bài điểm âm
    const hiddenRes = filterAndSortSongs(songs, {
      filters: { query: '', sort: 'ten', hideNegative: true },
      scoresMap,
      notesMap,
    });
    assert.equal(hiddenRes.length, 1);
    assert.equal(hiddenRes[0].song.id, 'duyen-phan');

    // Gợi ý "Hát gì bây giờ?" loại bài điểm âm
    const suggested = suggestSongs(songs, {
      dip: 'karaoke',
      scoresMap,
      notesMap,
    });
    assert.equal(suggested.some((x) => x.song.id === 'duong-den-ngay-vinh-quang'), false);
  });

  it('Thứ tự ưu tiên câu hiển thị: ghi chú riêng > diepKhuc > goiNho; goiNho không tính là đã điền', () => {
    const song = {
      id: 's1',
      diepKhuc: 'Câu mẫu',
      goiNho: 'Điệp khúc lên cao dần về nỗi nhớ',
    };
    const userNote = { songId: 's1', diepKhuc: 'Câu tự ghi', daXoa: false };
    assert.deepEqual(getDisplayLine(song, userNote), { text: 'Câu tự ghi', kind: 'user' });
    assert.deepEqual(getDisplayLine(song, null), { text: 'Câu mẫu', kind: 'lyric' });

    const songOnlyHint = { id: 's2', diepKhuc: '', goiNho: 'Điệp khúc lên cao dần về nỗi nhớ' };
    assert.deepEqual(getDisplayLine(songOnlyHint, null), {
      text: 'Điệp khúc lên cao dần về nỗi nhớ',
      kind: 'hint',
    });
    assert.equal(getEffectiveHook(songOnlyHint, null), '');

    const songEmpty = { id: 's3', diepKhuc: '' };
    assert.deepEqual(getDisplayLine(songEmpty, null), { text: '', kind: 'empty' });
  });

  it('Tìm kiếm không dấu tìm được cả trong trường goiNho', () => {
    const songs = [
      {
        id: 'khoa-ly-biet',
        ten: 'Khóa Ly Biệt',
        tacGia: ['Đông Thiên Đức'],
        caSi: ['Anh Tú'],
        theLoai: 'top-hit',
        dip: ['karaoke'],
        tamTrang: ['buon'],
        doTuoi: ['25-40'],
        kieuHat: 'nam',
        doKho: 3,
        diepKhuc: '',
        goiNho: 'Ballad cao trào mạnh, điệp khúc lên nốt cao xé lòng về nỗi đau chia ly.',
      },
    ];
    const found = filterAndSortSongs(songs, {
      filters: { query: 'not cao xe long', sort: 'ten', hideNegative: false },
      scoresMap: new Map(),
      notesMap: new Map(),
    });
    assert.equal(found.length, 1);
    assert.equal(found[0].song.id, 'khoa-ly-biet');
    assert.equal(found[0].displayLine.kind, 'hint');
  });
});
