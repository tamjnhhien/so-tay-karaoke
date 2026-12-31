/**
 * Cloudflare Worker lấy bảng thịnh hành Apple Music Việt Nam theo thời gian thực.
 * Chỉ nhận GET/OPTIONS, chỉ gọi đúng một địa chỉ Apple Music cố định, CORS cho GitHub Pages.
 */
import { APPLE_TRENDS_URL, buildTrendsPayload } from './trends-parser.mjs';
import { KNOWN_ARTISTS } from './known-artists.mjs';

export const ALLOWED_ORIGIN = 'https://tamjnhhien.github.io';
const CACHE_TTL_SECONDS = 600;
const CACHE_KEY_URL = 'https://so-tay-karaoke-trends.internal/v1/trends';

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    Vary: 'Origin',
    ...extra,
  };
}

function jsonResponse(body, { status = 200, cacheControl = 'no-store', extraHeaders = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      ...extraHeaders,
    }),
  });
}

export async function handleTrendsRequest(
  request,
  {
    fetchImpl = fetch,
    cache = typeof caches !== 'undefined' ? caches.default : null,
    ctx = null,
  } = {}
) {
  const method = (request.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders({ 'Access-Control-Max-Age': '86400' }),
    });
  }

  if (method !== 'GET') {
    return jsonResponse(
      { error: 'Chỉ hỗ trợ phương thức GET.' },
      { status: 405, extraHeaders: { Allow: 'GET, OPTIONS' } }
    );
  }

  const cacheKey = new Request(CACHE_KEY_URL, { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
  }

  let upstream;
  try {
    upstream = await fetchImpl(APPLE_TRENDS_URL, {
      cf: { cacheTtl: CACHE_TTL_SECONDS, cacheEverything: true },
    });
  } catch {
    return jsonResponse(
      { error: 'Không kết nối được tới Apple Music.' },
      { status: 502 }
    );
  }

  if (!upstream || !upstream.ok) {
    return jsonResponse(
      { error: 'Apple Music phản hồi lỗi.' },
      { status: 502 }
    );
  }

  let data;
  try {
    data = await upstream.json();
  } catch {
    return jsonResponse(
      { error: 'Dữ liệu từ Apple Music không hợp lệ.' },
      { status: 502 }
    );
  }

  if (!data?.feed || !Array.isArray(data.feed.results)) {
    return jsonResponse(
      { error: 'Dữ liệu từ Apple Music thiếu danh sách bài.' },
      { status: 502 }
    );
  }

  const payload = buildTrendsPayload(data.feed, KNOWN_ARTISTS);
  if (payload.items.length === 0) {
    return jsonResponse({ error: 'Không nhận ra bài hát Việt nào trong bảng.' }, { status: 502 });
  }
  const response = jsonResponse(payload, {
    status: 200,
    cacheControl: `public, max-age=${CACHE_TTL_SECONDS}`,
  });

  if (cache) {
    const putPromise = cache.put(cacheKey, response.clone());
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }

  return response;
}

export default {
  fetch(request, _env, ctx) {
    return handleTrendsRequest(request, { ctx });
  },
};
