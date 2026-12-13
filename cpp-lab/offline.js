'use strict'
// Only the public, self-contained book and its own app icons belong in this cache.
const root=self.registration.scope
const cacheName='cpp-lab:offline:v1:'+root
const paths=['','manifest.webmanifest','icon192.png','icon512.png']
const urlFor=name=>new URL(name,root).href
async function obtain(req,entry){
 const r=await fetch(req,{cache:'no-cache'})
 if(!r.ok||r.redirected)throw Error('offline: bad HTTP result')
 if(!entry){
  const html=await r.clone().text()
  if(!html.includes('<meta name="application-name" content="算法自习室">')||!html.trimEnd().endsWith('</html>'))throw Error('offline: incomplete')
 }
 return r
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const rows=await Promise.all(paths.map(name=>obtain(urlFor(name),name)))
 const cache=await caches.open(cacheName)
 await Promise.all(rows.map((r,i)=>cache.put(urlFor(paths[i]),r)))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method!=='GET'||!u.href.startsWith(root)||req.headers.has('range'))return
 let path=u.pathname.slice(new URL(root).pathname.length)
 if(path==='index.html')path=''
 if(!paths.includes(path))return
 if(!path&&req.mode!=='navigate')return
 // Requests with arbitrary search parameters must never overwrite the canonical page.
 if(u.search&&req.mode!=='navigate')return
 const key=urlFor(path)
 const network=obtain(req,path)
 event.waitUntil(network.then(async r=>{
  if(u.search)return
  const copy=r.clone()
  if(await caches.has(cacheName)){
   const cached=await caches.open(cacheName)
   await cached.put(key,copy)
  }
 }).catch(()=>{}))
 event.respondWith((async()=>{
  const existing=await caches.match(key,{cacheName})
  if(!existing)return network
  const delay=new Promise(resolve=>setTimeout(resolve,3000,existing))
  return Promise.race([network.catch(()=>existing),delay])
 })())
})
