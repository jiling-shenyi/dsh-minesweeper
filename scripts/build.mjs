import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
const { name } = JSON.parse(await readFile(new URL('../package.json', import.meta.url)))
const common = { bundle: true, charset: 'utf8', legalComments: 'none', logLevel: 'info' }
await build({
  ...common,
  entryPoints: ['src/host/index.ts'],
  platform: 'node',
  format: 'esm',
  target: 'node24',
  outfile: 'dist/index.js',
})
await build({
  ...common,
  entryPoints: ['src/client/index.tsx'],
  platform: 'browser',
  format: 'cjs',
  target: 'es2022',
  external: ['react'],
  loader: { '.css': 'text' },
  outfile: 'dist/client.js',
  banner: {
    js: `window.__ModuleLoader__.load({id: ${JSON.stringify(name)}, factory(require) { const module = {exports:{}};`,
  },
  footer: { js: 'return module.exports; }});' },
})
