const { createReadStream, readFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { stripHTML, unescapeHTML } = require('hexo-util');

const WORDS_IN_A_MINUTE = 200;
const STYLES_FROM_PACKAGES = {
  literata: '@fontsource-variable/literata/opsz.css',
  'literata-italic': '@fontsource-variable/literata/opsz-italic.css',
  'jetbrains-mono': '@fontsource-variable/jetbrains-mono/index.css',
  katex: 'katex/dist/katex.min.css',
};

const translate = (...words) => hexo.theme.i18n.__([hexo.config.language, 'en'])(...words);
const chaptersOf = (post) => post.categories.filter((category) => !category.parent).map(({ name }) => name);
const chapterOf = (post) => chaptersOf(post)[0];
const plainText = (html) => unescapeHTML(stripHTML(html.replace(/<span class="katex-mathml">.*?<\/math><\/span>/gs, ''))).replace(/\s+/g, ' ').trim();

hexo.extend.filter.register('before_generate', () => {
  const { chapters } = hexo.theme.config;
  hexo.locals.get('posts').forEach((post) => {
    const own = chaptersOf(post);
    if (own.length !== 1 || !chapters.includes(own[0])) throw new Error(`${post.source}: the post needs one chapter as its first category: ${chapters.join(', ')}`);
  });
}, 20);

hexo.extend.filter.register('after_post_render', (data) => {
  data.content = data.content
    .replace(/<(\/?)h1\b/g, '<$1h2')
    .replace(/<table>.*?<\/table>/gs, '<div class="table" tabindex="0">$&</div>')
    .replace(/<p>(<img [^>]*?alt="([^"]*)"[^>]*>)<\/p>/g, (_, image, caption) =>
      `<figure class="mount">${image}${caption && `<figcaption>${caption}</figcaption>`}</figure>`);
  return data;
});

hexo.extend.helper.register('t', translate);
hexo.extend.helper.register('day', (date, form) => date.clone().locale(hexo.config.language).format(translate(form)));
hexo.extend.helper.register('chapter_of', chapterOf);
hexo.extend.helper.register('category_name', (name) => (hexo.theme.config.chapters.includes(name) ? translate(`chapter.${name}`) : name));
hexo.extend.helper.register('posts_of', (chapter) => hexo.locals.get('posts').sort('-date').filter((post) => chapterOf(post) === chapter).toArray());
hexo.extend.helper.register('minutes', (post) => Math.ceil(post._content.split(/\s+/).length / WORDS_IN_A_MINUTE));
hexo.extend.helper.register('headings', (html) =>
  [...html.matchAll(/<h([23])[^>]*? id="([^"]+)"[^>]*>(.*?)<\/h\1>/gs)].map(([, level, id, text]) => ({ level, id, text: text.replace(/<\/?a\b[^>]*>/g, '') })));
hexo.extend.helper.register('years', (posts) => {
  const years = new Map();
  posts.forEach((post) => years.set(post.date.year(), [...(years.get(post.date.year()) ?? []), post]));
  return [...years].map(([year, entries]) => ({ year, entries }));
});

hexo.extend.generator.register('search', ({ posts, pages }) => ({
  path: 'search.json',
  data: JSON.stringify([...posts.sort('-date').toArray(), ...pages.filter((page) => page.content).toArray()]
    .map(({ title, path, content }) => ({ title, url: hexo.extend.helper.get('url_for').call(hexo, path), text: plainText(content) }))),
}));

hexo.extend.generator.register('styles_from_packages', () =>
  Object.entries(STYLES_FROM_PACKAGES).flatMap(([name, style]) => {
    const file = require.resolve(style);
    const fonts = readFileSync(file, 'utf8').matchAll(/url\(([^)]+\.woff2)\)/g);
    return [[`vendor/${name}/style.css`, file], ...Array.from(fonts, ([, font]) => [join('vendor', name, font), join(dirname(file), font)])]
      .map(([path, source]) => ({ path, data: () => createReadStream(source) }));
  }));
