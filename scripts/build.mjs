import {cp,mkdir,copyFile} from 'node:fs/promises';
import {build} from 'esbuild';
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true});
await copyFile('worker/progress.mjs','dist/progress.mjs');
await build({entryPoints:['src/auth.js'],outfile:'dist/auth.js',bundle:true,format:'esm',platform:'browser',target:['safari17','chrome120','firefox120'],minify:true});
console.log('Built Path for Cloudflare Workers.');
