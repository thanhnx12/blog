import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://thanhnx12.github.io';
const ROOT = '/blog/';
const NEEDED = ['index.html', 'vi/index.html', 'about/index.html', 'vi/about/index.html', 'projects/index.html', 'vi/projects/index.html', 'atom.xml', 'vi/atom.xml'];

const pages = readdirSync('public', { recursive: true }).filter((name) => name.endsWith('.html'));
const faults = NEEDED.filter((name) => !existsSync(join('public', name))).map((name) => `absent: ${name}`);

function fileOf(path) {
  const file = join('public', decodeURIComponent(path.slice(ROOT.length)));
  return existsSync(file) && statSync(file).isDirectory() ? join(file, 'index.html') : file;
}

for (const name of readdirSync('source/_posts').filter((file) => file.endsWith('.md'))) {
  const date = readFileSync(join('source/_posts', name), 'utf8').match(/^date: (\d{4})-(\d{2})-(\d{2})/m);
  if (!date) {
    faults.push(`${name}: no date in the header`);
    continue;
  }
  const address = join(...date.slice(1), name.replace(/\.md$/, ''), 'index.html');
  for (const file of [address, join('vi', address)]) {
    if (!existsSync(join('public', file))) faults.push(`${name}: absent at the address of its date: ${file}`);
  }
  const shown = new Date(date.slice(1).join('-')).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
  if (existsSync(join('public', address)) && !readFileSync(join('public', address), 'utf8').includes(`>${shown}</time>`)) faults.push(`${name}: the page does not show its date, ${shown}`);
}

let links = 0;
for (const page of pages) {
  const html = readFileSync(join('public', page), 'utf8');
  if (html.includes('katex-error')) faults.push(`${page}: a formula does not render`);
  for (const [, link] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = new URL(link.replaceAll('&amp;', '&'), `${SITE}${ROOT}${page}`);
    if (url.origin !== SITE) continue;
    links += 1;
    if (!url.pathname.startsWith(ROOT) || !existsSync(fileOf(url.pathname))) faults.push(`${page}: broken link ${link}`);
  }
}

if (!pages.length || !links) faults.push('no page or no link was found');
faults.forEach((fault) => console.error(fault));
console.log(`${pages.length} pages, ${links} internal links, ${faults.length} faults`);
process.exit(faults.length ? 1 : 0);
