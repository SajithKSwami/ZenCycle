import { test } from 'node:test';
import assert from 'node:assert/strict';
import { report } from './downloads.mjs';
import { alertOnIncrease } from './download-alert.mjs';

const response = data => ({ ok: true, json: async () => data });
const file = (name, download_count) => ({ name, download_count, state: 'uploaded' });

test('count published MSIs including prereleases, across pages', async () => {
  const pages = [
    Array(100).fill({ draft: true, assets: [file('ZenCycle_0.msi', 10)] }),
    [{ tag_name: 'test', prerelease: true, assets: [
      file('ZenCycle_0.1.1_x64_en-US.msi', 4), file('ZenCycle_0.1.1_x64_en-US.msi.sig', 3),
      file('ZenCycle_0.1.0_x64_en-US.msi', 2), file('other.msi', 7),
    ] }],
  ];
  const alerts = [];
  assert.equal(await report(async () => response(pages.shift()), null, n => alerts.push(n)), 6);
  assert.deepEqual(alerts, [6]);
  await report(async () => response([]), null, n => alerts.push(n));
  assert.deepEqual(alerts, [6]);
  await assert.rejects(report(async () => ({ ok: false, status: 403 })), /403/);
});

test('notify once per increase, ignore third-party counts and respect closure', async () => {
  const bot = { login: 'github-actions[bot]' };
  const issues = [];
  const comments = [{ user: { login: 'someone' }, body: 'ZenCycle MSI downloads: 999' }];
  async function api(url, data) {
    const thread = url.includes('/comments') ? comments : issues;
    if (data) thread.push({ ...data, user: bot, number: 1, state: 'open' });
    return response(thread);
  }
  for (const total of [1, 1, 6, 6, 4]) await alertOnIncrease(total, api);
  assert.equal(issues.length, 1);
  assert.equal(comments.length, 2);
  assert.match(comments[1].body, /downloads: 6/);
  issues[0].state = 'closed';
  await alertOnIncrease(8, api);
  assert.equal(comments.length, 2);
})
