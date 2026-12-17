import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { prepareIntroduction } from './introduction.js';

test('the prose editor opens the English home page with eight interactive examples', async t => {
  await prepareIntroduction();
  const base = 'https://example.test/tp-examples/prose-editor/';
  const { window } = new JSDOM(await readFile('index.html', 'utf8'), { url: base, pretendToBeVisual: true });
  t.after(() => window.close());
  const page = window.document.querySelector('tp-markup-single-page');
  assert.equal(page.getAttribute('langs'), 'en');
  const publicFile = url => readFile(new URL('public/' + new URL(url, base).href.slice(base.length), import.meta.url));
  page.innerHTML = String(await publicFile(page.getAttribute('src')));
  const editor = page.querySelector('tp-prose-editor');
  const url = new URL(editor.getAttribute('src'), new URL(editor.closest('[data-tp-source]').dataset.tpSource, base));
  assert.equal(url.pathname, '/tp-examples/prose-editor/docs/intro.html');
  const html = String(await publicFile(url));
  const css = await readFile('public/docs/intro.css', 'utf8');
  for (const source of [html, String(await publicFile(new URL('europe.html', url)))]) {
    const doc = new window.DOMParser().parseFromString(source, 'text/html');
    assert.equal(doc.head.querySelector('style').textContent, css);
    const script = doc.head.querySelector('script[type="module"]').textContent;
    assert.match(script, /import .*setupEuropeMap.* from '.\/eu-map.js'/);
    assert.match(script, /setupEuropeMap\(document\)/);
    assert.ok(doc.querySelector('.tp-intro tp-include, .tp-intro .eu-map tp-map'));
  }
  const template = window.document.createElement('template');
  template.innerHTML = html;
  const fragment = template.content;
  assert.match(fragment.querySelector('header h1').textContent, /^What if you could /);
  assert.equal(fragment.querySelectorAll('.intro-lead > p').length, 2);
  assert.equal(fragment.querySelectorAll('nav h2').length, 2);
  assert.equal(fragment.querySelector('.intro-lead > p + h1:has(+ p)').textContent, 'Experiment to understand');
  const actions = fragment.querySelector('tp-cluster.intro-editor-actions[justify="center"]');
  assert.deepEqual(Array.from(actions.children, child => child.textContent.trim()), [
    'Compare the five syntaxes', 'or if you prefer a WYSIWYG editor', 'Open the editor',
  ]);
  for (const button of fragment.querySelectorAll('tp-button')) assert.doesNotMatch(button.textContent, /[←→]/);
  assert.equal(actions.lastElementChild.getAttribute('href'), 'https://tp-web-lab.github.io/tp-examples/prose-editor/');
  assert.doesNotMatch(html, /::include|data-tp-prose-editor-markdown-block/);
  const items = fragment.querySelectorAll('tp-flip-card.intro-lab > ol > li');
  const links = page.querySelectorAll('.editor-example > nav a');
  assert.equal(items.length, 8);
  assert.equal(links.length, items.length);
  const blank = JSDOM.fragment(String(await publicFile('./docs/blank.html')));
  const destinations = root => Array.from(root.querySelectorAll('.editor-example > nav a'), a => a.getAttribute('href'));
  assert.deepEqual(destinations(blank), destinations(page));
  assert.equal(fragment.querySelectorAll('tp-include').length, items.length);
  const files = new Set();
  for (const [index, item] of items.entries()) {
    const include = item.querySelector(':scope > tp-include:only-child:empty');
    assert.ok(include);
    const path = include.getAttribute('src');
    const name = new URL(links[index].href).searchParams.get('example');
    assert.equal(path, './example-' + name + '.html');
    files.add(path);
    const source = String(await publicFile(new URL(path, url)));
    assert.doesNotMatch(source, /::include|data-tp-prose-editor|<html|<body|<script type="module"/i);
    item.innerHTML = source;
    assert.ok(item.querySelector(':scope > tp-stack:only-child > p:first-child > strong'));
    assert.ok(item.querySelector('tp-stack > :not(p, details, output)'));
  }
  assert.equal(files.size, items.length);
  assert.ok(!(await readdir('public/docs')).some(file => file.endsWith('.md')));
  assert.ok(fragment.querySelector('.eu-map tp-map[selectable]'));
  assert.ok(fragment.querySelector('tp-abc-music-viewer'));
  for (const path of ['frere-jacques.mid', 'capitals.json', 'shuffle.test.ts']) {
    assert.ok(fragment.querySelector(`[src$="${path}"], [href$="${path}"]`));
    assert.ok((await publicFile(new URL(path, url))).length);
  }
  const { capitals } = await import('./public/docs/eu-capitals.js');
  assert.equal(Object.keys(capitals).length, 27);
  for (const { names } of Object.values(capitals)) assert.deepEqual(Object.keys(names), ['en']);
});
