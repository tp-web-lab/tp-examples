import { documentArchive } from '@tp/tp-components/document-archive';
import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import { prepareIntroduction } from './introduction.js';

export default defineConfig(async ({ isPreview }) => {
  if (!isPreview) await prepareIntroduction();
  const server = { host: '127.0.0.1', port: Number(process.env.PORT ?? 4327), open: process.env.OPEN_BROWSER !== '0' };
  return {
    appType: 'mpa',
    base: './',
    server,
    preview: server,
    plugins: isPreview ? [] : [
      documentArchive(),
      viteStaticCopy({
        targets: [{
          src: 'node_modules/@tp/tp-components/dist/**/*',
          dest: '@tp/tp-components',
          rename: { stripBase: 4 },
        }],
      }),
    ],
  };
});
