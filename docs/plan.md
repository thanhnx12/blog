# Plan: rebuild the blog

1. Hexo 8 with the theme Icarus 7 from npm (issue #1 replaced it with the theme `paper`), in `site/`. The folder is separate because Hexo loads each file of `scripts/`, and the kit of Forge needs `scripts/check`.
2. Two builds make one site: English at the root, Vietnamese at `/vi/`. A page with no Vietnamese file shows the English one.
3. Move the two old texts. "About me and this site" becomes the page About.
4. Math renders at build time, so no page needs pandoc or MathJax.
5. Add the kit of Forge, and one check that builds the site and tests each internal link.
6. Publish to GitHub Pages with GitHub Actions.

Later: comments with giscus (needs the public repository with Discussions), and the content of Projects.
