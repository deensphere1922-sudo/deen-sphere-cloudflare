// Publish only explicitly selected client files. Never deploy the repository root.
import { cp, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of [
  'index.html','public-config.js','manifest.json','service-worker.js',
  'push-service-worker.js','widget-sync.js','Deensphere_app_icon.png',
  'Deensphere_og_banner.jpg','news-fallback.png','fonts'
]) await cp(resolve(root,file),resolve(out,file),{recursive:true});
console.log('Static assets ready (client allowlist only).');
