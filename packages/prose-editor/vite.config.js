import { documentArchive } from '@tp/tp-components/document-archive';
import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { prepareIntroduction } from './introduction.js';

// A sandboxed srcdoc has an opaque origin. Expose only public TP files and the demo resources.
function servePreviewModules(server) {
  server.middlewares.use((request, response, next) => {
    const path = request.url?.split('?')[0] ?? '';
    if (request.headers.origin === 'null' && !path.includes('..') &&
        (/^\/docs\/(?:example-[a-z-]+\.html|eu-(?:map|capitals)\.js|frere-jacques\.mid|capitals\.json)$/.test(path) ||
        /^\/@tp\/tp-components\/(?:components|chunks|utilities|assets)\/[a-zA-Z0-9_./-]+\.(?:js|css|json|woff2?|svg|wasm)$/.test(path))) {
      response.setHeader('Access-Control-Allow-Origin', '*');
    }
    next();
  });
}

export default defineConfig(async ({ isPreview }) => {
  if (!isPreview) await prepareIntroduction();
  const server = { host: '127.0.0.1', port: Number(process.env.PORT ?? 4327), open: process.env.OPEN_BROWSER !== '0' };
  return {
    appType: 'mpa',
    base: './',
    server,
    preview: server,
    plugins: [
      { name: 'prose-preview-modules', configureServer: servePreviewModules, configurePreviewServer: servePreviewModules },
      !isPreview && documentArchive(),
      !isPreview && viteStaticCopy({
        targets: [{
          src: 'node_modules/@tp/tp-components/dist/**/*',
          dest: '@tp/tp-components',
          rename: { stripBase: 4 },
        }],
      }),
    ],
  };
});
