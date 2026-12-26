import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const repository = 'SajithKSwami/ZenCycle';
const api = 'https://api.github.com/repos/' + repository;

export async function countDownloads(request = fetch) {
  const results = [];
  for (let page = 1; ; page++) {
    const response = await request(api + '/releases?per_page=100&page=' + page);
    if (!response.ok) throw new Error('Cannot read releases: HTTP ' + response.status);
    const releases = await response.json();
    for (const release of releases) {
      if (release.draft) continue;
      for (const asset of release.assets) {
        if (asset.state === 'uploaded' && /^ZenCycle_[\w.-]+\.msi$/i.test(asset.name)) {
          results.push({ version: release.tag_name, installer: asset.name, downloads: asset.download_count });
        }
      }
    }
    if (releases.length < 100) break;
  }
  return results;
}

export async function report(request, summary, alert) {
  const rows = await countDownloads(request);
  const total = rows.reduce((sum, row) => sum + row.downloads, 0);
  const message = 'ZenCycle Windows MSI downloads: ' + total;
  console.table(rows);
  console.log(message);
  if (summary) appendFileSync(summary, message + '\n');
  if (alert && total > 0) await alert(total);
  return total;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await report(fetch, process.env.GITHUB_STEP_SUMMARY);
}
