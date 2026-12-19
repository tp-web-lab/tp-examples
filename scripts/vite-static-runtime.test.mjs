import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

for (const name of ['derivatives', 'toeic']) {
  test(`${name} builds with a published runtime without the local AI server`, async () => {
    const fixture = await mkdtemp(join(tmpdir(), 'tp-static-runtime-'));
    try {
      const source = new URL(`../packages/${name}/`, import.meta.url);
      const runtime = join(fixture, 'node_modules/@tp/tp-components');
      await mkdir(join(runtime, 'dist'), { recursive: true });
      const published = new URL('node_modules/@tp/tp-components/', source);
      const manifest = JSON.parse(await readFile(new URL('package.json', published), 'utf8'));
      const archive = manifest.exports['./document-archive'];
      assert.equal(archive, './scripts/document-archive.mjs');
      await mkdir(join(runtime, 'scripts'));
      await copyFile(new URL(archive, published), join(runtime, archive));
      await writeFile(join(runtime, 'package.json'), JSON.stringify({
        name: manifest.name, type: manifest.type, exports: { './document-archive': archive },
      }));
      await writeFile(join(runtime, 'dist/tp-loader.js'), '');
      await writeFile(join(fixture, 'package.json'), '{"type":"module"}');
      for (const dependency of ['vite', 'vite-plugin-static-copy']) {
        await symlink(new URL(`node_modules/${dependency}`, source), join(fixture, 'node_modules', dependency));
      }
      const configPath = join(fixture, 'vite.config.js');
      await copyFile(new URL('vite.config.js', source), configPath);
      const { loadConfigFromFile } = await import(createRequire(new URL('package.json', source)).resolve('vite'));
      const { config: result } = await loadConfigFromFile(
        { command: 'build', mode: 'production', isPreview: false }, configPath, fixture,
      );
      assert.ok(result.plugins.flat().some(plugin => plugin.name === 'tp-document-archive'));
      assert.ok(result.plugins.flat().some(plugin => plugin.name.startsWith('vite-plugin-static-copy')));
      assert.ok(!result.plugins.flat().some(plugin => plugin.name.includes('question-ai')));
    } finally {
      await rm(fixture, { recursive: true, force: true });
    }
  });
}
