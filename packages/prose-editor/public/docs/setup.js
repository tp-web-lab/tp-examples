const page = document.querySelector('tp-markup-single-page');
const reference = document.querySelector('#reference');
const frame = reference.querySelector('iframe');
reference.addEventListener('tp-drawer-toggle', ({ detail }) => {
  if (detail.open) {
    if (!frame.hasAttribute('src')) frame.src = reference.querySelector('a').href;
    reference.querySelector('[data-tp-drawer-close]')?.focus();
  } else if (frame.hasAttribute('src')) {
    page.querySelector('[data-reference] button')?.focus();
  }
});

const params = new URLSearchParams(location.search);
if (params.has('blank')) page.setAttribute('src', './docs/blank.html');

page.addEventListener('tp-markup-single-page-rendered', () => {
  const main = page.querySelector('.editor-example');
  if (!main) return;
  main.querySelector('[data-reference]').addEventListener('click', () => reference.show());
  for (const link of main.querySelectorAll('a[href$="?blank"]')) link.href = '?blank';
  const nav = main.querySelector(':scope > nav');
  const editor = main.querySelector('tp-prose-editor');
  if (!nav) return;

  for (const link of nav.querySelectorAll('a')) {
    const name = new URL(link.href).searchParams.get('example');
    link.href = '?example=' + name;
    link.target = '_blank';
    link.rel = 'noopener';
    if (params.has('blank') || name !== params.get('example')) continue;

    const file = 'example-' + name + '.html';
    editor.setAttribute('src', name === 'europe' ? './europe.html' : './' + file);
    main.classList.add('tp-intro');
    editor.classList.add('intro-lab');
    link.setAttribute('aria-current', 'page');
    main.querySelector('.instructions').textContent =
      `The introduction includes ${file}. If you change the filename or format, update the corresponding tp-include src.`;
    document.title = link.textContent + ' · Prose editor';
  }
});
