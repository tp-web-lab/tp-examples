import { documentArchive } from "@tp/tp-components/document-archive";
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig(({ isPreview }) => {
  const runtime = fileURLToPath(new URL('./node_modules/@tp/tp-components/dist/tp-loader.js', import.meta.url));
  const player = fileURLToPath(new URL('./node_modules/@tp/tp-components/dist/components/video-player/video-player.js', import.meta.url));
  if (!isPreview && (!existsSync(runtime) || !existsSync(player))) throw new Error('Build tp-components with tp-video-player and run pnpm install first.');
  const port = Number(process.env.PORT ?? 4316);
  const open = process.env.OPEN_BROWSER !== '0';
  return {
    base: './', appType: 'mpa',
    server: { host: '127.0.0.1', port, open },
    preview: { host: '127.0.0.1', port, open },
    plugins: !isPreview ? [documentArchive(), viteStaticCopy({ targets: [{
      src: 'node_modules/@tp/tp-components/dist/**/*', dest: '@tp/tp-components', rename: { stripBase: 4 },
    }] })] : [],
  };
});
