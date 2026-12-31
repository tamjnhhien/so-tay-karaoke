#!/usr/bin/env node
/**
 * Lấy bảng nghe nhiều nhất trên Apple Music Việt Nam, giữ lại nhạc Việt và ghi ra data/trends.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APPLE_TRENDS_URL,
  TRENDS_SOURCE,
  parseEntry,
  keepVietnamese,
} from '../worker/trends-parser.mjs';

export { parseEntry, keepVietnamese };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FEED_URL = APPLE_TRENDS_URL;
const MIN_ITEMS = 10;

function catalogVietnameseArtists() {
  const dir = path.join(ROOT, 'data', 'songs');
  return ['vpop-moi', 'vpop-8x9x', 'rock-band'].flatMap((name) =>
    JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8')).flatMap((s) => s.caSi)
  );
}

/** Chỉ ghi khi thứ hạng đổi hoặc sang ngày mới (giờ Việt Nam), để không triển khai lại vô ích. */
export function hasNews(old, next) {
  const day = (iso) => new Date(Date.parse(iso) + 7 * 3600 * 1000).toISOString().slice(0, 10);
  return (
    !old.updatedAt ||
    day(old.updatedAt) !== day(next.updatedAt) ||
    JSON.stringify(old.items) !== JSON.stringify(next.items)
  );
}

async function main() {
  const res = await fetch(FEED_URL, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} từ ${FEED_URL}`);
  const { feed } = await res.json();
  const items = keepVietnamese((feed?.results || []).map(parseEntry), catalogVietnameseArtists());
  if (items.length < MIN_ITEMS) {
    throw new Error(`Chỉ nhận ra ${items.length} bài, giữ nguyên bảng cũ để tránh ghi dữ liệu hỏng.`);
  }
  const out = {
    updatedAt: new Date(feed.updated || Date.now()).toISOString(),
    source: TRENDS_SOURCE,
    items: items.slice(0, 50),
  };
  const file = path.join(ROOT, 'data', 'trends.json');
  const old = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!hasNews(old, out)) {
    console.log('Bảng không đổi trong ngày, không ghi lại.');
    return;
  }
  fs.writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Đã cập nhật ${out.items.length} bài thịnh hành vào data/trends.json.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
