import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read = (file) => readFileSync(file, 'utf8');
const licenses = ['lucide/LICENSE', 'monaco-editor/LICENSE', 'monaco-editor/ThirdPartyNotices.txt']
  .map((f) => read('node_modules/' + f))
  .join('\n');
writeFileSync('dist/NOTICE.txt', licenses);
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^dist\//, ''));
const hash = createHash('sha256');
for (const file of files.sort()) hash.update(file).update(readFileSync('dist/' + file));
const version = hash.digest('hex').slice(0, 16);
writeFileSync(
  'dist/sw.js',
  `
const prefix='scl-ide:'+self.registration.scope+':',key=prefix+'${version}';
const files=${JSON.stringify(files)};
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(files))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==key)await caches.delete(old);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
 const url=new URL(event.request.url);
 if(url.pathname===new URL(self.registration.scope).pathname)url.pathname+='index.html';
 event.respondWith(caches.open(key).then(async cache=>(await cache.match(url.href,{ignoreSearch:true}))||fetch(event.request)));
});
`,
);
