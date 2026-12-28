import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  computeSongScore,
  mergeEvent,
  mergeSongNote,
  mergeCustomSong,
  mergeSetlist,
  mergeAllData,
} from '../js/merge.js';

describe('Kiểm thử tự động logic gộp đồng bộ (Mục 13 đến 17)', () => {
  it('Mục 13: A và B cùng mất mạng, A bấm + 2 lần, B bấm + 3 lần -> sau khi gộp cả hai đều tăng đúng 5', () => {
    const deviceA = {
      events: [
        { eventId: 'a-1', songId: 'mot-nha', thoiGian: '2026-05-01T10:00:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-05-01T10:00:00.000Z' },
        { eventId: 'a-2', songId: 'mot-nha', thoiGian: '2026-05-01T10:05:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-05-01T10:05:00.000Z' },
      ],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };

    const deviceB = {
      events: [
        { eventId: 'b-1', songId: 'mot-nha', thoiGian: '2026-05-01T10:01:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-05-01T10:01:00.000Z' },
        { eventId: 'b-2', songId: 'mot-nha', thoiGian: '2026-05-01T10:02:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-05-01T10:02:00.000Z' },
        { eventId: 'b-3', songId: 'mot-nha', thoiGian: '2026-05-01T10:03:00.000Z', loai: 'cong', giaTri: null, lyDo: null, daXoa: false, suaLuc: '2026-05-01T10:03:00.000Z' },
      ],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };

    const mergedAB = mergeAllData(deviceA, deviceB);
    const mergedBA = mergeAllData(deviceB, deviceA);

    assert.equal(computeSongScore(mergedAB.events, 'mot-nha').score, 5);
    assert.equal(computeSongScore(mergedBA.events, 'mot-nha').score, 5);
    assert.deepEqual(mergedAB.events, mergedBA.events);
  });

  it('Mục 14: Hai máy cùng mất mạng bấm "Không hợp với tôi" -> điểm vẫn là -1, không thành -2', () => {
    const initial = {
      eventId: 'prev-1',
      songId: 'em-gai-mua',
      thoiGian: '2026-05-01T09:00:00.000Z',
      loai: 'cong',
      giaTri: null,
      lyDo: null,
      daXoa: false,
      suaLuc: '2026-05-01T09:00:00.000Z',
    };

    const deviceA = {
      events: [
        initial,
        {
          eventId: 'nfm-a',
          songId: 'em-gai-mua',
          thoiGian: '2026-05-01T10:00:00.000Z',
          loai: 'dat-diem',
          giaTri: -1,
          lyDo: 'qua-cao',
          daXoa: false,
          suaLuc: '2026-05-01T10:00:00.000Z',
        },
      ],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };

    const deviceB = {
      events: [
        initial,
        {
          eventId: 'nfm-b',
          songId: 'em-gai-mua',
          thoiGian: '2026-05-01T10:02:00.000Z',
          loai: 'dat-diem',
          giaTri: -1,
          lyDo: 'khong-thich',
          daXoa: false,
          suaLuc: '2026-05-01T10:02:00.000Z',
        },
      ],
      songNotes: [],
      customSongs: [],
      setlists: [],
    };

    const merged = mergeAllData(deviceA, deviceB);
    assert.equal(computeSongScore(merged.events, 'em-gai-mua').score, -1);
  });

  it('Mục 15: Hoàn tác hoặc xóa ở A, B giữ bản cũ rồi có mạng lại -> dữ liệu đã xóa không sống lại', () => {
    // 1. Sự kiện đã hoàn tác (daXoa = true luôn thắng kể cả nếu bản cũ có suaLuc bất kỳ)
    const evOldB = {
      eventId: 'ev-1',
      songId: 'bien-tinh',
      thoiGian: '2026-05-01T10:00:00.000Z',
      loai: 'cong',
      giaTri: null,
      lyDo: null,
      daXoa: false,
      suaLuc: '2026-05-01T10:00:00.000Z',
    };
    const evUndoneA = {
      ...evOldB,
      daXoa: true,
      suaLuc: '2026-05-01T10:00:04.000Z',
    };

    assert.equal(mergeEvent(evUndoneA, evOldB).daXoa, true);
    assert.equal(mergeEvent(evOldB, evUndoneA).daXoa, true);
    assert.equal(computeSongScore([mergeEvent(evOldB, evUndoneA)], 'bien-tinh').score, 0);

    // 2. Xóa setlist ở A, B đang giữ bản cũ chưa xóa
    const slOldB = {
      id: 'sl-1',
      ten: 'Tiệc công ty',
      items: [{ songId: 'bien-tinh', daHat: false, eventId: null }],
      daXoa: false,
      suaLuc: '2026-05-01T10:00:00.000Z',
    };
    const slDeletedA = {
      ...slOldB,
      daXoa: true,
      suaLuc: '2026-05-01T10:05:00.000Z',
    };
    assert.equal(mergeSetlist(slDeletedA, slOldB).daXoa, true);
    assert.equal(mergeSetlist(slOldB, slDeletedA).daXoa, true);

    // 3. Xóa bài tự thêm ở A, B đang giữ bản cũ
    const customOldB = {
      id: 'custom-1',
      ten: 'Bài tự thêm',
      theLoai: 'bolero',
      daXoa: false,
      suaLuc: '2026-05-01T10:00:00.000Z',
    };
    const customDeletedA = {
      ...customOldB,
      daXoa: true,
      suaLuc: '2026-05-01T10:05:00.000Z',
    };
    assert.equal(mergeCustomSong(customDeletedA, customOldB).daXoa, true);
    assert.equal(mergeCustomSong(customOldB, customDeletedA).daXoa, true);
  });

  it('Mục 16: Sửa tone ở A (iPad), sửa ghi chú cùng bài ở B (iPhone) -> giữ được cả hai', () => {
    const noteA = {
      songId: 'diem-xua',
      diepKhuc: '',
      tone: 'Am (hạ 1 tone)',
      capo: '',
      maSo: '',
      ghiChu: '',
      trangThai: '',
      fieldUpdatedAt: {
        tone: '2026-05-02T08:00:00.000Z',
      },
      daXoa: false,
      suaLuc: '2026-05-02T08:00:00.000Z',
    };

    const noteB = {
      songId: 'diem-xua',
      diepKhuc: '',
      tone: '',
      capo: 'Ngăn 2',
      maSo: '',
      ghiChu: 'Đoạn cuối ngân nhẹ',
      trangThai: 'hat-tot',
      fieldUpdatedAt: {
        capo: '2026-05-02T08:01:00.000Z',
        ghiChu: '2026-05-02T08:01:00.000Z',
        trangThai: '2026-05-02T08:01:00.000Z',
      },
      daXoa: false,
      suaLuc: '2026-05-02T08:01:00.000Z',
    };

    const mergedAB = mergeSongNote(noteA, noteB);
    const mergedBA = mergeSongNote(noteB, noteA);

    assert.equal(mergedAB.tone, 'Am (hạ 1 tone)');
    assert.equal(mergedAB.ghiChu, 'Đoạn cuối ngân nhẹ');
    assert.equal(mergedAB.capo, 'Ngăn 2');
    assert.equal(mergedAB.trangThai, 'hat-tot');
    assert.deepEqual(mergedAB, mergedBA);
  });

  it('Mục 17: Gửi lại hàng đợi sau khi tắt và mở lại web không làm trùng sự kiện hay lệch điểm', () => {
    const queuedEvent = {
      eventId: 'retry-uuid-1',
      songId: 'perfect-ed-sheeran',
      thoiGian: '2026-05-03T19:00:00.000Z',
      loai: 'cong',
      giaTri: null,
      lyDo: null,
      daXoa: false,
      suaLuc: '2026-05-03T19:00:00.000Z',
    };

    const cloudBefore = { events: [], songNotes: [], customSongs: [], setlists: [] };
    const localQueuePayload = { events: [queuedEvent], songNotes: [], customSongs: [], setlists: [] };

    // Lần gửi 1 (đã lên cloud nhưng máy bị tắt trước khi kịp xóa queue)
    const cloudAfterFirstSend = mergeAllData(cloudBefore, localQueuePayload);
    assert.equal(computeSongScore(cloudAfterFirstSend.events, 'perfect-ed-sheeran').score, 1);

    // Mở lại web, hàng đợi vẫn còn item đó -> gửi lại lần 2
    const cloudAfterSecondSend = mergeAllData(cloudAfterFirstSend, localQueuePayload);
    assert.equal(cloudAfterSecondSend.events.length, 1);
    assert.equal(computeSongScore(cloudAfterSecondSend.events, 'perfect-ed-sheeran').score, 1);
  });

  it('Tie-breaker cố định khi suaLuc bằng nhau luôn cho cùng kết quả trên mọi thiết bị', () => {
    const recA = { id: 'sl-tie', ten: 'Buổi A', items: [], daXoa: false, suaLuc: '2026-05-04T12:00:00.000Z' };
    const recB = { id: 'sl-tie', ten: 'Buổi B', items: [], daXoa: false, suaLuc: '2026-05-04T12:00:00.000Z' };

    const ab = mergeSetlist(recA, recB);
    const ba = mergeSetlist(recB, recA);
    assert.deepEqual(ab, ba);
  });
});
