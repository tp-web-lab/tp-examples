import { copyFile, readFile, writeFile } from 'node:fs/promises';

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
    let markdown = await readFile(new URL('intro.md', source), 'utf8');
    for (const [line, indent, path] of markdown.matchAll(/^( +)::include\{\.\/(examples\/[\w-]+\.md)\}$/gm)) {
      const fragment = await readFile(new URL(path, source), 'utf8');
      markdown = markdown.replace(line, () => fragment.trimEnd().replace(/^./gm, char => indent + char));
    }
    const html = await renderMarkdownToHtml(markdown, window.location.pathname);
    const template = window.document.createElement('template');
    template.innerHTML = html;
    for (const link of template.content.querySelectorAll('[data-doc-site][href]'))
      link.setAttribute('href', new URL(link.getAttribute('href'), window.location.href).href);
    // The map populates the solution dynamically. Keep it outside the editable prose.
    template.content.querySelector('.eu-countries')?.setAttribute('contenteditable', 'false');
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
  await writeFile(new URL('intro.html', target), await editableIntroduction(source));
  for (const path of ['intro.css', 'frere-jacques.mid', 'capitals.json', 'shuffle.test.ts']) {
    await copyFile(new URL(path, source), new URL(path, target));
  }
  await copyFile(new URL('src/eu-map.js', home), new URL('eu-map.js', target));
  const { capitals } = await import(new URL('src/eu-capitals.js', home).href);
  const english = Object.fromEntries(Object.entries(capitals).map(([id, { names, ...data }]) =>
    [id, { ...data, names: { en: names.en } }]));
  await writeFile(new URL('eu-capitals.js', target), `export const capitals = ${JSON.stringify(english)};\n`);
}
