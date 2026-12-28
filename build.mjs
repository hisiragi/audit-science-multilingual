// Single-file Pages Functions advanced-mode bundle for Direct Upload or Git builds.
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await build({entryPoints:['src/worker.js'],outfile:'dist/_worker.js',bundle:true,format:'esm',platform:'browser',target:'es2022',charset:'utf8',legalComments:'inline',sourcemap:false});
await writeFile('dist/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]},null,2)+'\n');
await writeFile('dist/robots.txt','User-agent: *\nDisallow: /\n');
await writeFile('dist/index.html','<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Audit Science Global Viewer</title><style>body{max-width:650px;margin:15vh auto;padding:20px;font:16px/1.8 system-ui;color:#173c48}a{color:#173c48}</style><h1>Audit Science Global Viewer</h1><p>この画面が表示される場合、Pages Functionsがまだ有効になっていません。</p><p><a href="/ja/">日本語版を開く</a> · <a href="https://audit.science/">原サイト</a></p></html>');
console.log('Pages output: dist/_worker.js + _routes.json + index.html + robots.txt');
