/**
 * Ca sĩ Việt trong kho bài mẫu, để nhận ra bài có tên và ca sĩ không dấu (SOOBIN, HIEUTHUHAI, Vũ…).
 * Dùng chung cho scripts/fetch-trends.mjs và worker/index.mjs, nên hai bảng luôn giống nhau.
 */
import vpopMoi from '../data/songs/vpop-moi.json' with { type: 'json' };
import vpop8x9x from '../data/songs/vpop-8x9x.json' with { type: 'json' };
import rockBand from '../data/songs/rock-band.json' with { type: 'json' };
import topHit from '../data/songs/top-hit.json' with { type: 'json' };
import { keepVietnamese } from './trends-parser.mjs';

// Top hit có cả ca sĩ nước ngoài nên chỉ lấy các bài nhận ra là nhạc Việt
export const KNOWN_ARTISTS = [...vpopMoi, ...vpop8x9x, ...rockBand, ...keepVietnamese(topHit)].flatMap(
  (s) => s.caSi
);
