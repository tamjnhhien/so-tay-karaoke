import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, keepVietnamese, hasNews } from '../scripts/fetch-trends.mjs';
import { findTrendInBook, loadTrends, pickNewerTrends } from '../js/data.js';
import { handleTrendsRequest, ALLOWED_ORIGIN } from '../worker/index.mjs';
import { APPLE_TRENDS_URL } from '../worker/trends-parser.mjs';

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

test('Chỉ ghi lại bảng khi đổi thứ hạng hoặc sang ngày mới giờ Việt Nam', () => {
  const at = (updatedAt, ...items) => ({ updatedAt, items });
  assert.equal(hasNews(at('2026-12-31T03:00:00Z', 1), at('2026-12-31T09:37:00Z', 1)), false);
  assert.equal(hasNews(at('2026-12-31T03:00:00Z', 1), at('2026-12-31T09:37:00Z', 2)), true);
  assert.equal(hasNews(at('2026-12-31T09:37:00Z', 1), at('2026-12-31T21:37:00Z', 1)), true);
});

test('Worker: GET trả JSON đúng định dạng, lọc nhạc Việt, chỉ gọi URL Apple cố định và gắn CORS', async () => {
  let calledUrl = null;
  const mockFetch = async (url) => {
    calledUrl = url;
    return new Response(
      JSON.stringify({
        feed: {
          updated: '2026-12-31T04:00:00.000Z',
          results: [
            { name: 'Vạn Sự Như Ý', artistName: 'Trúc Nhân', releaseDate: '2026-01-08' },
            { name: 'DANCING IN THE DARK', artistName: 'SOOBIN', releaseDate: '2024-06-25' },
            { name: 'Tháng Năm', artistName: 'SOOBIN', releaseDate: '2020-12-15' },
            { name: 'APT.', artistName: 'ROSÉ & Bruno Mars', releaseDate: '2024-10-18' },
          ],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const req = new Request('https://worker.example/?url=https://evil.example/steal', { method: 'GET' });
  const res = await handleTrendsRequest(req, { fetchImpl: mockFetch, cache: null });

  assert.equal(calledUrl, APPLE_TRENDS_URL);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ALLOWED_ORIGIN);
  assert.equal(res.headers.get('Cache-Control'), 'public, max-age=600');

  const body = await res.json();
  assert.equal(body.updatedAt, '2026-12-31T04:00:00.000Z');
  assert.deepEqual(
    body.items.map((x) => x.ten),
    ['Vạn Sự Như Ý', 'DANCING IN THE DARK', 'Tháng Năm']
  );

  // Kiểm tra OPTIONS và chặn phương thức không phải GET
  const optRes = await handleTrendsRequest(new Request('https://worker.example/', { method: 'OPTIONS' }), {
    cache: null,
  });
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get('Access-Control-Allow-Origin'), ALLOWED_ORIGIN);

  const postRes = await handleTrendsRequest(new Request('https://worker.example/', { method: 'POST' }), {
    cache: null,
  });
  assert.equal(postRes.status, 405);
});

test('Worker: trả mã 502 kèm thông báo ngắn khi Apple Music lỗi hoặc mất kết nối', async () => {
  const resHttpErr = await handleTrendsRequest(new Request('https://worker.example/', { method: 'GET' }), {
    fetchImpl: async () => new Response('Upstream error', { status: 503 }),
    cache: null,
  });
  assert.equal(resHttpErr.status, 502);
  assert.equal(resHttpErr.headers.get('Access-Control-Allow-Origin'), ALLOWED_ORIGIN);
  const errBody = await resHttpErr.json();
  assert.ok(typeof errBody.error === 'string' && errBody.error.length > 0);

  const resNetErr = await handleTrendsRequest(new Request('https://worker.example/', { method: 'GET' }), {
    fetchImpl: async () => {
      throw new Error('network down');
    },
    cache: null,
  });
  assert.equal(resNetErr.status, 502);
});

test('Nút cập nhật bảng tự quay về data/trends.json khi Worker lỗi hoặc quá giờ', async () => {
  const fallbackPayload = {
    updatedAt: '2026-12-30T09:00:00.000Z',
    source: 'Apple Music Việt Nam, bài hát nghe nhiều nhất',
    items: [{ ten: 'Bài Dự Phòng', caSi: ['Ca Sĩ A'], nam: 2026 }],
  };
  const calls = [];
  const mockFetch = async (url) => {
    calls.push(url);
    if (String(url).startsWith('https://worker.example')) {
      return new Response(JSON.stringify({ error: 'Apple lỗi' }), { status: 502 });
    }
    return new Response(JSON.stringify(fallbackPayload), { status: 200 });
  };

  let savedFromWorker = null;
  const result = await loadTrends({
    fresh: true,
    apiUrl: 'https://worker.example/trends',
    fetchImpl: mockFetch,
    onWorkerData: (d) => {
      savedFromWorker = d;
    },
  });

  assert.equal(savedFromWorker, null);
  assert.equal(calls.length, 2);
  assert.equal(calls[0], 'https://worker.example/trends');
  assert.ok(calls[1].startsWith('./data/trends.json?t='));
  assert.deepEqual(result, fallbackPayload);
});

test('Khi mở lại trang, chọn bảng có updatedAt mới hơn giữa bản lưu trên máy và data/trends.json', async () => {
  const savedNewer = {
    updatedAt: '2026-12-31T10:00:00.000Z',
    source: 'Worker',
    items: [{ ten: 'Bài Mới Từ Worker', caSi: ['Ca Sĩ B'], nam: 2026 }],
  };
  const staticOlder = {
    updatedAt: '2026-12-31T04:00:00.000Z',
    source: 'Static',
    items: [{ ten: 'Bài Cũ', caSi: ['Ca Sĩ A'], nam: 2026 }],
  };

  assert.equal(pickNewerTrends(savedNewer, staticOlder).updatedAt, savedNewer.updatedAt);

  const loaded = await loadTrends({
    fresh: false,
    savedTrends: savedNewer,
    fetchImpl: async () => new Response(JSON.stringify(staticOlder), { status: 200 }),
  });
  assert.equal(loaded.items[0].ten, 'Bài Mới Từ Worker');
});


test('Worker: nhận ra ca sĩ Việt không dấu nhờ kho bài mẫu, và báo lỗi khi bảng không có nhạc Việt', async () => {
  const call = (results) =>
    handleTrendsRequest(new Request('https://worker.example/'), {
      cache: null,
      fetchImpl: async () => new Response(JSON.stringify({ feed: { updated: '2026-12-31T04:00:00Z', results } })),
    });
  const ok = await (await call([{ name: 'Exit Sign', artistName: 'HIEUTHUHAI' }, { name: 'APT.', artistName: 'Bruno Mars' }])).json();
  assert.deepEqual(ok.items.map((x) => x.ten), ['Exit Sign']);
  assert.equal((await call([{ name: 'APT.', artistName: 'Bruno Mars' }])).status, 502);
});
