#!/usr/bin/env node
/**
 * Script tự động lấy danh sách bài hát thịnh hành hàng tuần từ nguồn RSS công khai
 * của Apple Music / iTunes (Việt Nam & Quốc tế), lọc trùng với các bài đã có trong
 * data/songs/*.json và xuất ra data/trends.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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

function loadExistingTitles() {
  const songsDir = path.join(ROOT, 'data', 'songs');
  const set = new Set();
  for (const file of fs.readdirSync(songsDir)) {
    if (!file.endsWith('.json')) continue;
    const arr = JSON.parse(fs.readFileSync(path.join(songsDir, file), 'utf8'));
    for (const s of arr) {
      if (s?.ten) set.add(normalizeText(s.ten));
    }
  }
  return set;
}

async function fetchItunesRss(country, limit) {
  const url = `https://itunes.apple.com/${country}/rss/topsongs/limit=${limit}/json`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'so-tay-karaoke-weekly-rss/1.0' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} từ ${url}`);
  const data = await res.json();
  const entries = data?.feed?.entry || [];
  return entries.map((e) => {
    const title = e?.['im:name']?.label || '';
    const artist = e?.['im:artist']?.label || '';
    const releaseStr = e?.['im:releaseDate']?.label || '';
    const yearMatch = releaseStr.match(/\b(20\d{2})\b/);
    return {
      ten: title.trim(),
      caSi: artist.trim(),
      nam: yearMatch ? Number.parseInt(yearMatch[1], 10) : new Date().getFullYear(),
      khuVuc: country.toUpperCase(),
      nguon: 'iTunes RSS',
    };
  });
}

async function main() {
  const existingTitles = loadExistingTitles();
  const collected = [];

  for (const [country, limit] of [
    ['vn', 25],
    ['us', 15],
  ]) {
    try {
      const list = await fetchItunesRss(country, limit);
      collected.push(...list);
    } catch (err) {
      console.warn(`Không lấy được RSS (${country}): ${err.message}`);
    }
  }

  if (collected.length === 0) {
    console.warn('Không tải được nguồn RSS nào trong lượt này; giữ nguyên data/trends.json hiện tại.');
    return;
  }

  const seen = new Set();
  const filtered = [];
  for (const item of collected) {
    if (!item.ten) continue;
    const norm = normalizeText(item.ten);
    if (!norm || existingTitles.has(norm) || seen.has(norm)) continue;
    seen.add(norm);
    filtered.push(item);
    if (filtered.length >= 20) break;
  }

  const out = {
    updatedAt: new Date().toISOString(),
    sources: ['Apple iTunes RSS Top Songs VN', 'Apple iTunes RSS Top Songs US'],
    items: filtered,
  };

  const outPath = path.join(ROOT, 'data', 'trends.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(`Đã cập nhật ${filtered.length} bài thịnh hành mới vào data/trends.json.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
