'use strict';
// Keeps one complete copy of the game for offline play. build.cjs fills in the version, so any change installs a fresh copy.
const version='a1aa525c7dec',cacheName='chess-coach-'+version;
const files=['./','manifest.webmanifest','sounds.js','network.js','ai.js','engine/stockfish-19-lite-single.js','engine/stockfish-19-lite-single.wasm','boards/walnut.webp','boards/marble.webp','boards/glass.webp','boards/steel.webp','boards/mat.webp','boards/neon.webp','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await Promise.all(files.map(async file=>{const reply=await fetch(file+'?v='+version,{cache:'reload'});if(!reply.ok)throw new Error(file+' '+reply.status);await cache.put(file,reply);}));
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
