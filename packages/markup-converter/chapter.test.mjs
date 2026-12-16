import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { stylePreviews } from './preview.js';

test('the converter receives the numbered chapter and translates it into four formats', async t => {
  const server = await createServer({ server: { port: 0, open: false } });
  t.after(() => server.close());
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const { window } = new JSDOM(await (await fetch(url)).text(), { url });
  t.after(() => window.close());
  // The conversion library uses the browser DOM to read tables and figures.
  for (const key of [
    'window', 'document', 'HTMLElement', 'HTMLImageElement', 'HTMLAnchorElement',
    'HTMLTableElement', 'HTMLTableCellElement', 'Element', 'Node', 'DOMParser',
    'NodeFilter', 'MutationObserver', 'CustomEvent', 'Event', 'HTMLScriptElement', 'Text', 'DocumentFragment', 'customElements',
  ]) globalThis[key] = window[key];

  const page = window.document.querySelector('tp-markup-single-page[toolbar][logo="logo-tp"]');
  assert.equal(page.getAttribute('src'), './docs/index.rst');
  assert.equal(page.getAttribute('logo-href'), 'https://tp-web-lab.github.io/tp-examples/');
  assert.match(page.getAttribute('git'), /tp-examples\/tree\/main\/packages\/markup-converter$/);
  assert.equal(page.getAttribute('label'), 'Convertisseur <tp-markup-converter>');
  assert.equal(page.querySelector('script'), null);
  const introURL = new URL(page.getAttribute('src'), url);
  const intro = await (await fetch(introURL)).text();
  assert.match(intro, /^\.\. tp-markup-converter::$/m);
  assert.match(intro, /^   :language: html$/m);
  assert.doesNotMatch(intro, /^   :show-code:/m);
  const baseURL = new URL(intro.match(/^   :src: (.+)$/m)[1], introURL).href;
  const html = await (await fetch(baseURL)).text();
  const navbar = await fetch(new URL('navbar.rst', introURL));
  assert.equal(navbar.status, 200);
  assert.doesNotMatch(await navbar.text(), /:download:/);

  const chapter = new window.DOMParser().parseFromString(html, 'text/html');
  const numbers = doc => [...doc.querySelectorAll('tp-equanum')].map(eq => eq.getAttribute('number'));
  assert.deepEqual(numbers(chapter), ['W1.1', '1.1', 'W1.2', 'W1.3', '1.2', '1.3', 'W1.4', '1.4', '1.5', 'W1.5']);
  const references = [...chapter.querySelectorAll('a[data-numbering-ref]')];
  assert.equal(references.length, 10);
  for (const link of references) {
    const label = link.textContent;
    assert.match(label, /^(Figure( web)?|Tableau) 1\.\d+$/);
    const target = chapter.querySelector(link.getAttribute('href'));
    assert.ok(target.querySelector('figcaption, caption').textContent.startsWith(label + '. '));
  }
  for (const element of chapter.querySelectorAll('[src]')) {
    const src = element.getAttribute('src');
    if (!src.startsWith('./') && !src.startsWith('../')) continue;
    const response = await fetch(new URL(src, baseURL));
    assert.equal(response.status, 200, src);
    await response.body.cancel();
  }

  const { convertMarkup, markupToHtml } = await import('./node_modules/@tp/tp-components/dist/utilities/markup-conversion.js');
  const formats = {
    asciidoc: /^= Lois de l’optique géométrique/m,
    latex: /\\chapter\*\{Lois de l’optique géométrique\}/,
    markdown: /^# Lois de l’optique géométrique/m,
    restructuredtext: /\.\. tp-toc::/,
  };
  for (const [language, pattern] of Object.entries(formats)) {
    const source = await convertMarkup(html, 'html', language, { baseURL });
    assert.match(source, pattern, language);
    assert.ok(source.includes('reflexion-exercise.html'), language);
    assert.ok(source.includes('Bibliographie'), language);
    assert.doesNotMatch(source, /\.\. html-table::|\\wcTable\b|::: table |^\[table,/m, language);
    if (language === 'restructuredtext') {
      assert.match(source, /\.\. list-table:: Tableau 1\\\.1/);
      assert.match(source, /:stub-columns: 1/);
    }
    if (language !== 'restructuredtext') {
      const rendered = language === 'asciidoc'
        ? await (await import('./node_modules/@tp/tp-components/dist/components/asciidoc/asciidoc.js'))
          .renderAsciidocToHtml(source, new URL(baseURL))
        : await markupToHtml(source, language, baseURL);
      const output = new window.DOMParser().parseFromString(rendered, 'text/html');
      assert.deepEqual(numbers(output), numbers(chapter), language);
      const table = output.querySelector('table#tableau-1-1');
      assert.equal(table?.rows.length, 2, language);
      assert.equal(table.rows[1].cells.length, 6, language);
      for (const reference of references) {
        const href = reference.getAttribute('href');
        const link = output.querySelector(`a[href="${href}"]`);
        assert.equal(link?.textContent, reference.textContent, language + ' ' + href);
        assert.ok(output.querySelector(href), language + ' ' + href);
      }
      if (language !== 'latex') continue;
      assert.equal(output.querySelectorAll('tp-equanum').length, chapter.querySelectorAll('tp-equanum').length);
      assert.ok(output.querySelector('figure tp-graph-geometric-optics script[type="tp/graph"]'));
      assert.ok(output.querySelector('tp-biblio'));
    } else {
      const levels = [...chapter.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => h.localName.slice(1));
      assert.ok(source.includes('.. heading-levels:: ' + levels.join(',')));
      const rstNumbers = [...source.matchAll(/^ +:number: (W?1\.\d+)$/gm)].map(match => match[1]);
      assert.deepEqual(rstNumbers, numbers(chapter), language);
      for (const reference of references)
        assert.ok(source.includes(reference.textContent + ' <' + reference.getAttribute('href') + '>'));
      assert.match(source, /\.\. tp-graph-geometric-optics::[\s\S]*?\.\. script::\s+:type: tp\/graph/);
      assert.doesNotMatch(source, /\.\. role:: .*\(script\)/);
    }
  }
});

test('each preview loads the book layout relative to the example, not the chapter', async t => {
  const url = 'https://example.org/tp-examples/markup-converter/';
  const index = await readFile(new URL('index.html', import.meta.url), 'utf8');
  const { window } = new JSDOM(index, { url });
  t.after(() => window.close());
  const page = window.document.querySelector('tp-markup-single-page');
  stylePreviews(page);
  const converter = window.document.createElement('tp-markup-converter');
  page.append(converter);
  for (const language of ['html', 'asciidoc', 'latex', 'markdown', 'restructuredtext']) {
    const viewer = window.document.createElement('tp-' + language + '-viewer');
    converter.append(viewer);
    const frame = window.document.createElement('iframe');
    frame.srcdoc = '<p>Preview</p>';
    viewer.append(frame);
    // jsdom exposes about:blank instead of parsing iframe.srcdoc.
    const preview = frame.contentDocument;
    Object.defineProperty(preview, 'URL', { value: 'about:srcdoc' });
    preview.head.innerHTML = '<base href="https://example.org/docs/optique/">';
    frame.dispatchEvent(new window.Event('load'));
    assert.equal(preview.querySelector('link[rel=stylesheet]').href, url + 'docs/preview.css');
    assert.ok(preview.body.classList.contains('tp-markup-multi-pages-html-output'));
    viewer.remove();
  }
});
