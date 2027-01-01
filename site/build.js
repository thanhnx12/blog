import { spawnSync } from 'node:child_process';
import { cpSync, readdirSync, rmSync } from 'node:fs';

const TIME_ZONE_OF_THE_POSTS = 'Asia/Ho_Chi_Minh';
const LOG_OF_A_FAULT = /\b(ERROR|FATAL)\b/;

function removeCache() {
  rmSync('db.json', { force: true });
  rmSync('_multiconfig.yml', { force: true });
}

function build(language) {
  removeCache();
  const words = ['hexo', 'generate', '--config', `_config.yml,_config.${language}.yml`];
  const { status, stdout, stderr } = spawnSync('npx', ['--no-install', ...words], { encoding: 'utf8', env: { ...process.env, TZ: TIME_ZONE_OF_THE_POSTS } });
  const log = stdout + stderr;
  if (status !== 0 || LOG_OF_A_FAULT.test(log)) {
    console.error(log);
    process.exit(1);
  }
  console.log(`${language}: ${log.match(/\d+ files generated/)?.[0]}`);
}

function fillVietnameseGapsWithEnglish() {
  rmSync('.source-vi', { recursive: true, force: true });
  cpSync('source', '.source-vi', { recursive: true });
  cpSync('source-vi', '.source-vi', { recursive: true });
}

rmSync('public', { recursive: true, force: true });
build('en');
fillVietnameseGapsWithEnglish();
build('vi');
removeCache();
console.log(`public: ${readdirSync('public').length} entries`);
