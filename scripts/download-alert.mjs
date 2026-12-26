import { report } from './downloads.mjs';

const base = 'https://api.github.com/repos/SajithKSwami/ZenCycle';
async function github(url, body) {
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'Content-Type': 'application/json' },
    method: body ? 'POST' : 'GET',
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status);
  return response;
}

export async function alertOnIncrease(total, request = github) {
  // Only use this workflow's own messages as the high-water mark.
  const title = 'ZenCycle Windows installer downloads';
  const marker = /^ZenCycle MSI downloads: (\d+)\b/;
  let issue;
  for (let page = 1; ; page++) {
    const issues = await (await request(base + '/issues?state=all&creator=github-actions%5Bbot%5D&per_page=100&page=' + page)).json();
    issue = issues.find(i => !i.pull_request && i.title === title && i.user.login === 'github-actions[bot]');
    if (issue || issues.length < 100) break;
  }
  const body = 'ZenCycle MSI downloads: ' + total + '\n\n@SajithKSwami [Windows releases](https://github.com/SajithKSwami/ZenCycle/releases) · Includes repeat downloads, not unique installs.';
  if (!issue) {
    await request(base + '/issues', { title, body });
    return;
  }
  if (issue.state === 'closed') return;
  const url = base + '/issues/' + issue.number + '/comments';
  let previous = Number(marker.exec(issue.body)?.[1] ?? 0);
  for (let page = 1; ; page++) {
    const comments = await (await request(url + '?per_page=100&page=' + page)).json();
    for (const comment of comments) {
      if (comment.user.login === 'github-actions[bot]') {
        previous = Math.max(previous, Number(marker.exec(comment.body)?.[1] ?? 0));
      }
    }
    if (comments.length < 100) break;
  }
  if (total > previous) await request(url, { body });
}

if (process.env.GITHUB_ACTIONS === 'true' && process.env.GH_TOKEN) {
  await report(github, process.env.GITHUB_STEP_SUMMARY, alertOnIncrease);
}
