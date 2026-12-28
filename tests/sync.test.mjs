import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../js/storage.js';
import { computeSongScore } from '../js/merge.js';

// Trong Node không có IndexedDB nên LocalStore chạy bằng bộ nhớ, cùng quy tắc gộp và hàng đợi.
async function newStore() {
  const store = new LocalStore();
  await store.init();
  return store;
}

const event = (extra = {}) => ({
  eventId: 'e1',
  songId: 'diem-xua',
  thoiGian: '2026-12-01T10:00:00.000Z',
  loai: 'cong',
  giaTri: null,
  lyDo: null,
  daXoa: false,
  suaLuc: '2026-12-01T10:00:00.000Z',
  ...extra,
});

test('Hoàn tác trong lúc đang gửi: không bị bản cũ ghi đè và vẫn còn trong hàng đợi', async () => {
  const store = await newStore();
  await store.putRecord('events', event());
  const [sending] = await store.getSyncQueue();

  await store.putRecord('events', event({ daXoa: true, suaLuc: '2026-12-01T10:00:03.000Z' }));
  await store.mergeIncoming({ events: [event()] });
  await store.removeFromSyncQueue(sending);

  assert.equal((await store.getRecord('events', 'e1')).daXoa, true);
  assert.equal((await store.getSyncQueue()).length, 1);
});

test('Gửi xong bản mới nhất thì hàng đợi trống', async () => {
  const store = await newStore();
  await store.putRecord('events', event());
  const [item] = await store.getSyncQueue();
  await store.removeFromSyncQueue(item);
  assert.equal((await store.getSyncQueue()).length, 0);
});

test('Nhận lại dữ liệu đã có thì báo không thay đổi', async () => {
  const store = await newStore();
  assert.equal(await store.mergeIncoming({ events: [event()] }), true);
  assert.equal(await store.mergeIncoming({ events: [event()] }), false);
});

test('Thay thế từ tệp: khôi phục được lượt đã hoàn tác và ghi chú cũ, kể cả sau khi gộp với máy khác', async () => {
  const store = await newStore();
  const note = (tone, at) => ({ songId: 'diem-xua', tone, fieldUpdatedAt: { tone: at }, suaLuc: at });
  const file = {
    events: [event()],
    songNotes: [note('Am', '2026-12-01T10:00:00.000Z')],
    customSongs: [],
    setlists: [
      {
        id: 's1',
        ten: 'Tiệc',
        suaLuc: '2026-12-01T10:00:00.000Z',
        items: [{ songId: 'diem-xua', daHat: true, eventId: 'e1' }],
      },
    ],
  };
  const cloud = {
    events: [event({ daXoa: true, suaLuc: '2026-12-02T10:00:00.000Z' })],
    songNotes: [note('Dm', '2026-12-02T10:00:00.000Z')],
  };
  await store.mergeIncoming(cloud);
  await store.importSnapshot(file, { mode: 'replace' });
  await store.mergeIncoming(cloud);

  const data = await store.loadAllPersonalData();
  assert.equal(computeSongScore(data.events, 'diem-xua').score, 1);
  assert.equal(data.songNotes[0].tone, 'Am');
  const linked = data.events.find((e) => e.eventId === data.setlists[0].items[0].eventId);
  assert.equal(linked.daXoa, false);
});
