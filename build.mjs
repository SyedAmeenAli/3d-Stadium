// node build.mjs       -> site/  one self-contained app.js, opens straight from disk
// node build.mjs web   -> dist/  photos as separate cached files, night photos only fetched when the floodlights come on
import { build } from 'esbuild'; import fs from 'node:fs';
const web = process.argv[2] === 'web', out = web ? 'dist' : 'site';
if (web) { fs.rmSync('dist', { recursive: true, force: true }); fs.cpSync('site', 'dist', { recursive: true, filter: (f) => !f.endsWith('app.js') }); }
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: out + '/app.js', legalComments: 'none', assetNames: 'photos/[name]-[hash]', loader: { '.webp': web ? 'file' : 'dataurl', '.json': 'json' } });
