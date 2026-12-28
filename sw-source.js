'use strict';
// Keeps one complete copy of the game for offline play. build.cjs fills in the version, so any change installs a fresh copy.
const version='__VERSION__',cacheName='chess-coach-'+version;
const files=['./','manifest.webmanifest','sounds.js','network.js','ai.js','engine/stockfish-19-lite-single.js','engine/stockfish-19-lite-single.wasm','boards/walnut.webp','boards/marble.webp','boards/glass.webp','boards/steel.webp','boards/mat.webp','boards/neon.webp','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
const prints=__PRINTS__;
async function reuse(cache,file){
  for(const key of await caches.keys())if(key.startsWith('chess-coach-'))try{
    const kept=await (await caches.open(key)).match(file);if(!kept)continue;const body=await kept.clone().arrayBuffer(),print=[...new Uint8Array(await crypto.subtle.digest('SHA-256',body))].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16);
    if(print===prints[file]){if(key!==cacheName)await cache.put(file,kept);return true;}
  }catch{}
  return false;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await Promise.all(files.map(async file=>{
    // A file that has not changed is copied from the version already here, or from an earlier try that was cut short.
    if(await reuse(cache,file))return;
    for(let tries=1;;tries++)try{const reply=await fetch(file+'?v='+version,{cache:'reload'});if(!reply.ok)throw new Error(file+' '+reply.status);const body=await reply.arrayBuffer();await cache.put(file,new Response(body,{headers:{'Content-Type':reply.headers.get('Content-Type')||''}}));return;}catch(error){if(tries>=4)throw error;await new Promise(r=>setTimeout(r,tries*1500));}
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('chess-coach-')&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope)||url.pathname.includes('/api/'))return;
  event.respondWith((async()=>{const cache=await caches.open(cacheName);return await cache.match(event.request.mode==='navigate'&&/(\/|index\.html)$/.test(url.pathname)?'./':event.request,{ignoreSearch:true})||fetch(event.request);})());
});
