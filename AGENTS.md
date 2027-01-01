# Thanh Nguyen's Blog

The personal blog of Nguyen Xuan Thanh about life, interests, engineering work (vLLM, LLM inference, AMD GPUs), and memories, in English and Vietnamese. It is a static site: Hexo with its own theme "paper", on GitHub Pages.

Read `.forge/WORKFLOW.md` before you start. It says how a change moves from an issue to `main`.

The issues are in GitHub.

## Commands

| Need | Command |
|---|---|
| Install | `cd site && npm ci` |
| Start it | `cd site && npm run preview`, then open `http://127.0.0.1:4000/blog/` |
| Fast checks | `scripts/check --fast` |
| All checks | `scripts/check` |

All three forms of `scripts/check` build the site and test each internal link, because this takes only seconds.

## Where things are

| Path | What it holds |
|---|---|
| `site/source/_posts/` | The posts in English |
| `site/source-vi/_posts/` | The Vietnamese post, with the same file name as the English one |
| `site/source/about/`, `site/source/projects/` | The pages, with a Vietnamese file in `site/source-vi/` |
| `site/source/images/` | The images, used in a post as `/images/<name>` |
| `site/_config.en.yml`, `site/_config.vi.yml` | The menu, the description, and the address of each language |
| `site/source/_data/album.yml` | The photos of the home page |
| `site/themes/paper/` | The theme: templates, colours, the words of the interface in each language, and the extensions of Hexo |

## Core files

`site/build.js` makes the two languages. `site/_config.yml` has the form of the permanent links: a change breaks the address of each post.

## Rules, and what enforces them

| Rule | Enforced by |
|---|---|
| Each internal link and image exists | `site/check-site.js` |
| Each formula renders | `site/check-site.js` |
| A page with no Vietnamese file shows the English one | `site/build.js` |
| A post has one chapter as its first category: Life, Interests, Engineering, or Memories | `site/themes/paper/scripts/paper.cjs` |
| A post has `date: YYYY-MM-DD` in its header, and its address and its page show this date | `site/check-site.js` |
| A post has `title` and `lang` in its header | only this text |
| An agent does not publish a text in the name of the author that the author did not read | only this text |
