# TP Examples

Independent examples of TP Components, organized as a dedicated pnpm workspace.
Each package owns its content, entry page, Vite configuration and static build.

## Document layout

Keep the complete authoring tree under `public/docs/`. Store pages, translations, figures, data, styles and attachments together and use relative links. Keep the application entry point `index.html` at the package root.

Add `documentArchive()` from `@tp/tp-components/document-archive` to the Vite plugins. The `zip` toolbar command can then include the entire `docs/` tree, including files that readers have not opened.

## Prerequisites

Use Node.js 22.12 or later and pnpm 9.15.5. Keep `tp-examples` next to
`tp-components` and build the component library first:

```sh
cd ../tp-components
pnpm build
cd ../tp-examples
pnpm install
pnpm dev
```

`pnpm dev` (or `pnpm dev:home`) opens the home page at
`http://127.0.0.1:4310/`. Its content is ordinary Markdown rendered by
`tp-markup-single-page` in the independent `packages/home` package.

The derivatives card opens its published site at
https://tp-web-lab.github.io/derivatives/. No local derivatives server is needed
when browsing from the home page. For local development, run
`pnpm dev:derivatives` separately (port 4313).

Set `OPEN_BROWSER=0` to disable automatic browser opening. Stop each local
server with Ctrl+C. Edit the cards in `packages/home/public/docs/index.md`.

## Packages

| Package | Container | Purpose |
| --- | --- | --- |
| `@tp/example-play-with-prolog` | `tp-asciidoc-multi-pages` | Play seven logic games with Prolog, follow solutions and test your own puzzles. Run `pnpm dev:play-with-prolog` (port 4337). |
| `@tp/example-latex-paper` | `tp-latex-single-page` | An academic paper template with TP notes, bibliography and generated placeholder text. |
| `@tp/example-dynamic-programming` | `tp-latex-multi-pages` | Pascal Michaillat’s complete Dynamic Programming notes, adapted under CC BY 4.0. |
| `@tp/example-pint-of-science-rv` | `tp-asciidoc-multi-slides` | Jacques Tisseau’s 2018 Pint of Science talk, with progressive reveals and speaker notes. |
| `@tp/example-jt-vr` | `tp-markdown-single-page` | An interactive video ending with three clickable destinations. |
| `@tp/example-home` | `tp-markup-single-page` | A Markdown home page linking to the examples. |
| `@tp/example-toeic` | Markdown | Workplace English with corrected questions, writing fields and the library audio recorder. |
| `@tp/example-derivatives` | `tp-markup-multi-pages` | A French introduction to derivatives, transcribed from a PDF with editable math. |

Run `pnpm dev:toeic` for the independent four-skills English practice sampler at
`http://127.0.0.1:4315/`. See [its README](packages/toeic/README.md) for content,
timing, recordings and assessment limits. It is not yet published.

## Build and preview

`pnpm build` creates a separate `dist/` directory in each package, including
`packages/home/dist/`. In a package, run `pnpm build` and `pnpm preview` independently.
The home page links to the published examples. Keep new cards’ links public
when publishing the home page. Serve each build at the root
of its own HTTP site: the multipage repository uses `/docs`.

Vite uses `vite-plugin-static-copy` to serve the compiled library during development.
The build copies the installed library's complete `dist/` under `@tp/tp-components/`
to preserve the loader's dynamic imports, styles, help manifests and assets.
This favors a reliable starting point over a minimal download size. A built
example no longer needs the sibling repository or a package installation.
Some advanced library components may load third-party resources; these examples
do not promise complete offline support.

## Independence and dependencies

This workspace is separate from the parent `@tp` workspace. Its packages declare
`@tp/tp-components` through a local `link:` dependency and do not depend on each
other or on shared example code. To move one package elsewhere, update that
link to the component library's location before installing. The default path
is relative to `packages/<example>/`. No registry publication is assumed.

## Add an example

Add a `tp-card` containing a title, description and link button to
`packages/home/public/docs/index.md`. There is no discovery script or special
metadata: edit the home page like any other document.

Copy a package, give it a unique name in `package.json` and a default port in
`vite.config.js`, then edit `index.html` and its `public/` content. Keep the document inside either
`tp-markup-single-page` or `tp-markup-multi-pages`. Use the native TP syntax
when writing Markdown, AsciiDoc or reStructuredText content. Prefer existing
TP components for interactive controls. Keep documentation and content in English.

## Vite configuration

The entry point is `index.html` at each package root. Documents stay in `public/`
and trigger browser reloads when edited. `dev`, `build` and `preview` invoke Vite
directly. Override the port with `pnpm dev --port 4400` inside a package, or with
the `PORT` environment variable.

The library's module script uses `vite-ignore`: it is already compiled and must
retain its path so the loader can find dynamically loaded components. The loader
injects the shared styles, and each component injects its own styles; these
examples do not need a separate stylesheet link. The static-copy plugin serves them at `/@tp/tp-components/` and includes them
in the production build. Missing documents return 404 rather than the app shell.

References: [Vite](https://vite.dev/guide/) and
[vite-plugin-static-copy](https://github.com/sapphi-red/vite-plugin-static-copy).

Run `pnpm dev:derivatives` to open the French derivatives document on port 4313.
See `packages/derivatives/README.md` for transcription notes and question authoring.

## Automatic publication

Every push to main runs Examples Pages: it builds the home page, derivatives and geometry
with the compiled tp-components revision recorded in
`.github/tp-components-revision`. GitHub Actions publishes the home page to
https://tp-web-lab.github.io/tp-examples/ and updates the compiled course in
`tp-web-lab/derivatives` and `tp-web-lab/geometry`, whose Pages deployments follow automatically.
A successful tp-components documentation build updates this revision and
therefore republishes all examples with the new library. Manual runs are
available in Actions. The old gh-pages branch is retained but no longer used.

`DERIVATIVES_PUBLISH_KEY` is a deploy key granting write access only to the
compiled derivatives repository; `GEOMETRY_PUBLISH_KEY` grants write access only to the compiled geometry repository. No credentials for private dependencies are
needed here: this workflow consumes the public compiled runtime branch.

## Course images

The derivatives course uses responsive WebP images with intrinsic dimensions.
The originals remain in `packages/derivatives/public/docs/images/`; generated
variants are committed and are copied by the existing publication workflow.
After replacing an original, run `node scripts/optimize-course-images.mjs`
with the WebP `cwebp` command installed (quality 85), review the results and
commit the generated files. Keep the Markdown `width`, `height` and `srcset`
attributes in sync if the original dimensions change. Below-the-fold images
in the nature examples use native lazy loading.

## Static mathematics

The Pages build renders inline `tp-math` expressions (LaTeX and AsciiMath) into
self-contained SVGs using MathJax 4.1.3 in Node.js. Their source, notation and
accessibility labels are retained. The browser reuses this output, including
copies in reference tooltips and lists, without downloading the MathJax engine.
Changing a formula or its rendering attributes loads the browser renderer on
demand. Formulas with an external `src` remain dynamic. Invalid inline formulas
fail the build rather than silently publishing an error. Markdown source files
and code examples remain unchanged; ordinary development still renders live.

This step runs automatically with `build:pages` for both sites and their
translations. Run `pnpm test:prerender` to verify the conversion contract.

## Geometry

Run `pnpm dev:geometry` for the French ruler-and-compass course (port 4314), using `tp-markdown-multi-pages`. See [packages/geometry](packages/geometry/README.md) for the four sections and validation commands. The Examples Pages workflow builds and publishes the course to https://tp-web-lab.github.io/geometry/. The public `tp-web-lab/geometry` repository contains the compiled site only; Pages serves `main` from the repository root. The `GEOMETRY_PUBLISH_KEY` Actions secret in `tp-examples` holds a deploy key with write access restricted to that publication repository.

## JT VR

Run `pnpm dev:jt-vr` (port 4316) for the interactive video example. It plays four YouTube videos and displays a clickable image menu when the introduction finishes. No MP4 files are needed in the repository. See [packages/jt-vr](packages/jt-vr/README.md). Its page uses `tp-markdown-single-page` and the official `tp-video-player`. The Markdown declares the interface and the example script only connects its navigation through the public player API. The Pages workflow includes its lightweight player under `/tp-examples/jt-vr/`; personal MP4 files are excluded.

## Pint of Science — Virtual reality

Run `pnpm dev:pint-of-science-rv` from this workspace or from tp-docs (port 4319).
The 18-slide French presentation uses `tp-asciidoc-multi-slides`, native AsciiDoc documents and TP brand colors. See [the example README](packages/pint-of-science-rv/README.md).

## TikZ pour l’impatient

`pnpm dev:tikz` opens the TikZ gallery (15 editable examples, port 4325). See [packages/tikz](packages/tikz/README.md).

Run `pnpm dev:dynamic-programming` (port 4332) for the economics course.
See [its README](packages/dynamic-programming/README.md) for the original source, license and reproducible adaptation.

Run `pnpm dev:latex-paper` (port 4334) for the [academic paper template](packages/latex-paper/README.md).

Run `pnpm dev:math-openai` (port 4336) for the [complete OpenAI mathematics paper](packages/math-openai/README.md), including its conversion notes.

## Markup converter · Geometrical optics

Keep `tp-books` next to `tp-examples` and `tp-components`. Run
`pnpm dev:markup-converter` to open http://127.0.0.1:4326/.
The example reads the original French chapter from
`tp-books/packages/optique-geometrique/public/docs/lois.html`.
Vite prepares the chapter and its local resources in `public/docs/optique/`
from the book sources before serving or building the example. The four translations are generated in the browser.
The download keeps the original HTML. For conversion, Vite uses the book’s
numbering rules to insert the figure and table labels into the captions and
links of `lois-numbered.html`. This example starts at chapter 1. Book-wide
glossary entries and navigation still depend on the full book.

Run `pnpm --filter @tp/example-markup-converter test` to check the source,
resources and conversions, or `pnpm --filter @tp/example-markup-converter build`
to build the standalone example.

## Prose editor

Run `pnpm dev:prose-editor` to open http://127.0.0.1:4327/.
Keep a checkout of `tp-docs` beside `tp-examples`. Starting Vite or building
converts the English introduction and its eight examples into an HTML document
for the rich-text editor. The original source in `tp-docs/packages/home` stays
unchanged. Build the Markdown renderer with `pnpm build:renderers` in
`tp-components` if it is missing.

Click a heading or paragraph to edit it, select words to format them, or edit
the instructions on a card. Reload to discard changes. Run
`pnpm --filter @tp/example-prose-editor test` to check the example.
