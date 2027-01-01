const LETTERS_AROUND_A_MATCH = 60;
const { copy, copied } = document.body.dataset;

for (const pre of document.querySelectorAll('.prose pre')) {
  const box = document.createElement('div');
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: copy });
  box.className = 'code';
  pre.replaceWith(box);
  box.append(pre, button);
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(pre.innerText);
    button.textContent = copied;
    setTimeout(() => { button.textContent = copy; }, 2000);
  });
}

const links = new Map(Array.from(document.querySelectorAll('.contents a'), (link) => [decodeURIComponent(link.hash.slice(1)), link]));
const observer = new IntersectionObserver((entries) => {
  const seen = entries.find((entry) => entry.isIntersecting);
  if (!seen) return;
  links.forEach((link) => link.removeAttribute('aria-current'));
  links.get(seen.target.id).setAttribute('aria-current', 'true');
}, { rootMargin: '0px 0px -70% 0px' });
links.forEach((_, id) => observer.observe(document.getElementById(id)));

const dialog = document.getElementById('search');
const input = dialog.querySelector('input');
const results = dialog.querySelector('.results');
const opener = document.getElementById('open-search');
const simple = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
let index;

function resultOf({ title, url, text }, query) {
  const at = Math.max(0, simple(text).indexOf(query) - LETTERS_AROUND_A_MATCH);
  const link = Object.assign(document.createElement('a'), { href: url });
  link.append(
    Object.assign(document.createElement('b'), { textContent: title }),
    Object.assign(document.createElement('span'), { textContent: `${text.slice(at, at + 3 * LETTERS_AROUND_A_MATCH)}…` }),
  );
  return link;
}

function search() {
  const query = simple(input.value.trim());
  const found = query && index ? index.filter(({ title, text }) => simple(`${title} ${text}`).includes(query)) : [];
  results.replaceChildren(...found.map((entry) => resultOf(entry, query)));
  if (query && index && !found.length) results.append(Object.assign(document.createElement('p'), { textContent: dialog.dataset.none }));
}

opener.hidden = false;
opener.addEventListener('click', async () => {
  dialog.showModal();
  index ??= await (await fetch(dialog.dataset.index)).json();
  search();
});
input.addEventListener('input', search);
input.addEventListener('keydown', (event) => { if (event.key === 'Enter') event.preventDefault(); });
