/**
 * Chạy workflow cập nhật bảng thịnh hành trên GitHub ngay từ trang web.
 * Apple không cho trình duyệt đọc thẳng bảng xếp hạng (thiếu CORS), nên phải nhờ GitHub Actions lấy hộ.
 */
import { GITHUB_REPO } from './constants.js';

const API = `https://api.github.com/repos/${GITHUB_REPO}`;
const WORKFLOW = 'weekly-trends.yml';
const POLL_MS = 5000;
const TIMEOUT_MS = 4 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class TrendsRefreshError extends Error {
  constructor(message, { badToken = false } = {}) {
    super(message);
    this.badToken = badToken;
  }
}

async function call(path, token, options = {}) {
  let res;
  try {
    res = await fetch(`${API}${path}`, {
      cache: 'no-store',
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
  } catch {
    throw new TrendsRefreshError('Không kết nối được GitHub. Kiểm tra mạng rồi thử lại.');
  }
  if (res.ok) return res;
  if (res.status === 401) {
    throw new TrendsRefreshError('Mã GitHub sai hoặc đã hết hạn. Hãy nhập mã mới.', { badToken: true });
  }
  if (res.status === 403 || res.status === 404) {
    throw new TrendsRefreshError(
      `Mã GitHub chưa có quyền "Actions: Read and write" trên repo ${GITHUB_REPO}.`,
      { badToken: true }
    );
  }
  throw new TrendsRefreshError(`GitHub báo lỗi ${res.status}. Hãy thử lại sau.`);
}

async function latestRunId(token) {
  const res = await call(
    `/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=1`,
    token
  );
  const { workflow_runs: runs = [] } = await res.json();
  return runs[0]?.id ?? 0;
}

/**
 * Kích hoạt workflow, đợi chạy xong rồi đọc bảng mới thẳng từ nhánh main
 * (không phải đợi GitHub Pages triển khai lại).
 */
export async function refreshTrends(token, { pollMs = POLL_MS, timeoutMs = TIMEOUT_MS } = {}) {
  const previousId = await latestRunId(token);
  await call(`/actions/workflows/${WORKFLOW}/dispatches`, token, {
    method: 'POST',
    body: JSON.stringify({ ref: 'main' }),
  });

  const deadline = Date.now() + timeoutMs;
  let runId = 0;
  while (Date.now() < deadline) {
    await sleep(pollMs);
    if (!runId) {
      const id = await latestRunId(token);
      if (id === previousId) continue;
      runId = id;
    }
    const run = await (await call(`/actions/runs/${runId}`, token)).json();
    if (run.status !== 'completed') continue;
    if (run.conclusion !== 'success') {
      throw new TrendsRefreshError('Workflow chạy bị lỗi, bảng cũ vẫn được giữ. Xem chi tiết ở tab Actions trên GitHub.');
    }
    const file = await call('/contents/data/trends.json?ref=main', token, {
      headers: { Accept: 'application/vnd.github.raw+json' },
    });
    return file.json();
  }
  throw new TrendsRefreshError('GitHub chạy lâu hơn bình thường. Bảng mới sẽ tự hiện khi bạn mở lại trang sau vài phút.');
}
