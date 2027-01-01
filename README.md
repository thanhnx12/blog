# Thanh Nguyen's Blog

The personal logbook of Nguyen Xuan Thanh: life, interests, engineering, and memories. English and Vietnamese.

Site: https://thanhnx12.github.io/blog/

```
cd site
npm ci
npm run preview
```

To write a post, add `site/source/_posts/<name>.md`. Its Vietnamese version is `site/source-vi/_posts/<name>.md`. It starts like this:

```
---
title: A walk around the lake
date: 2026-01-11
lang: en
categories: [Memories]
toc: true
---
```

The first category is the chapter: `Life`, `Interests`, `Engineering`, or `Memories`. Leave out `toc` for a post with no contents list.

To add a photo to the home page, put it in `site/source/images/` and name it in `site/source/_data/album.yml`. Remove its location data first, with the command in that file.
