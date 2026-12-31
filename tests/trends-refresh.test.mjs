import test from 'node:test';
import assert from 'node:assert/strict';
import { refreshTrends } from '../js/trends-refresh.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

function mockGithub({ dispatchStatus = 204, conclusion = 'success' } = {}) {
  const calls = [];
  let dispatched = false;
  let polls = 0;
  globalThis.fetch = async (url, options = {}) => {
    calls.push(`${options.method || 'GET'} ${url.replace(/^.*so-tay-karaoke/, '')}`);
    if (url.endsWith('/dispatches')) {
      dispatched = dispatchStatus === 204;
      return dispatched ? new Response(null, { status: 204 }) : json({}, dispatchStatus);
    }
    if (url.includes('/workflows/')) return json({ workflow_runs: [{ id: dispatched ? 2 : 1 }] });
    if (url.includes('/actions/runs/2')) {
      polls += 1;
      return json(polls < 2 ? { status: 'in_progress' } : { status: 'completed', conclusion });
    }
    return json({ items: [{ ten: 'Mới' }] });
  };
  return calls;
}

test('Chạy workflow, đợi đúng lượt mới xong rồi mới đọc bảng', async () => {
  const calls = mockGithub();
  const data = await refreshTrends('t', { pollMs: 1 });
  assert.equal(data.items[0].ten, 'Mới');
  assert.equal(calls.filter((c) => c.startsWith('POST')).length, 1);
  assert.match(calls.at(-1), /contents\/data\/trends\.json/);
});

test('Mã sai hoặc thiếu quyền thì yêu cầu nhập lại mã', async () => {
  for (const status of [401, 403]) {
    mockGithub({ dispatchStatus: status });
    await assert.rejects(refreshTrends('t', { pollMs: 1 }), (e) => e.badToken === true);
  }
});

test('Workflow lỗi thì giữ mã và báo lỗi', async () => {
  mockGithub({ conclusion: 'failure' });
  await assert.rejects(refreshTrends('t', { pollMs: 1 }), (e) => e.badToken === false);
});
