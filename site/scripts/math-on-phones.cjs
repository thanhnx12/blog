hexo.extend.injector.register('head_end', `<style>
.content .katex-display { overflow: auto hidden; }
.content :not(.katex-display) > .katex { display: inline-block; max-width: 100%; overflow: auto hidden; vertical-align: bottom; }
</style>`);
