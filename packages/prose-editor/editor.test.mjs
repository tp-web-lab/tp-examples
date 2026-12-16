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
  const template = window.document.createElement('template');
  template.innerHTML = html;
  const fragment = template.content;
  assert.match(fragment.querySelector('header h1').textContent, /^What if you could /);
  assert.equal(fragment.querySelectorAll('.intro-lead > p').length, 2);
  assert.equal(fragment.querySelectorAll('nav h2').length, 2);
  assert.doesNotMatch(html, /::include|data-tp-prose-editor-markdown-block/);
  assert.equal(fragment.querySelectorAll('tp-flip-card > ol > li > tp-stack > strong').length, 8);
  assert.ok(!(await readdir('public/docs')).some(file => file.endsWith('.md')));
  assert.equal(fragment.querySelectorAll('.intro-lab > ol > li > tp-stack').length, 8);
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
