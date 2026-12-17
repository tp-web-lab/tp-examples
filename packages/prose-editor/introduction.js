import { copyFile, cp, readFile, writeFile } from 'node:fs/promises';

const home = new URL('../../../tp-docs/packages/home/', import.meta.url);
const target = new URL('./public/docs/', import.meta.url);

// Prepare an ordinary HTML document for the rich-text editor, with no markup blocks.
async function editableIntroduction(source) {
  const { JSDOM } = await import('jsdom');
  const { window } = new JSDOM('', { url: 'https://tp-web-lab.github.io/tp-docs/docs/intro.md' });
  const globals = ['window', 'document', 'DOMParser', 'Node', 'Text', 'Comment', 'DocumentFragment', 'Element', 'HTMLElement'];
  const previous = new Map(globals.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  try {
    for (const name of globals) Object.defineProperty(globalThis, name, { value: window[name], configurable: true });
    const module = new URL('./node_modules/@tp/tp-components/dist/renderers/markdown.js', import.meta.url);
    const { renderMarkdownToHtml } = await import(module.href);
    const markdown = (await readFile(new URL('intro.md', source), 'utf8'))
      .replace(/::include\{\.\/examples\/([\w-]+)\.md\}/g, '<tp-include src="./example-$1.html"></tp-include>');
    const html = await renderMarkdownToHtml(markdown, window.location.pathname);
    const template = window.document.createElement('template');
    template.innerHTML = html;
    for (const link of template.content.querySelectorAll('[data-doc-site][href]'))
      link.setAttribute('href', new URL(link.getAttribute('href'), window.location.href).href);
    return template.innerHTML;
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
    window.close();
  }
}

export async function prepareIntroduction() {
  const source = new URL('public/docs/', home);
  // Keep the editable resources with the page, including when it leaves this host.
  const css = await readFile(new URL('intro.css', source), 'utf8');
  const documentHTML = (title, body, classes = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${css}</style>
<script type="module">
import { setupEuropeMap } from './eu-map.js';
setupEuropeMap(document);
</script>
</head>
<body${classes ? ` class="${classes}"` : ''}>
${body}
</body>
</html>
`;
  await writeFile(new URL('intro.html', target), documentHTML('TP Web Ecosystem', await editableIntroduction(source)));
  // The included fragment stays free of page-level scripts and styles.
  const europe = await readFile(new URL('example-europe.html', target), 'utf8');
  await writeFile(new URL('europe.html', target), documentHTML('Europe', europe, 'tp-intro intro-lab'));
  // Keep the original Markdown examples independent of the editable HTML files.
  const reference = new URL('reference/', target);
  await cp(new URL('examples/', source), new URL('examples/', reference), { recursive: true });
  await copyFile(new URL('intro.md', source), new URL('intro.md', reference));
  for (const path of ['intro.css', 'frere-jacques.mid', 'capitals.json', 'shuffle.test.ts']) {
    await copyFile(new URL(path, source), new URL(path, target));
    if (path !== 'intro.css') await copyFile(new URL(path, source), new URL(path, reference));
  }
  await copyFile(new URL('src/eu-map.js', home), new URL('eu-map.js', target));
  const { capitals } = await import(new URL('src/eu-capitals.js', home).href);
  const english = Object.fromEntries(Object.entries(capitals).map(([id, { names, ...data }]) =>
    [id, { ...data, names: { en: names.en } }]));
  await writeFile(new URL('eu-capitals.js', target), `export const capitals = ${JSON.stringify(english)};\n`);
}
