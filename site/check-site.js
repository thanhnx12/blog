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
