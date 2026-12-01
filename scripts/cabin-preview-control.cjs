'use strict';
const http=require('node:http');
const {randomBytes}=require('node:crypto');
const {refreshSnapshot}=require('./cabin-preview.cjs');
const {createPublisher}=require('./cabin-dev-publisher.cjs');
// Laptop-only HTTP control; publisher remains opt-in and fixed to the dev snapshot.
function createControl({refresh=()=>refreshSnapshot(),publish=createPublisher()}={}) {
 const nonce=randomBytes(32).toString('hex'); let busy=false;
 const server=http.createServer(async(req,res)=>{
  const origin=`http://127.0.0.1:${server.address().port}`;
  res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  const send=(code,body,type='text/plain; charset=utf-8')=>{res.writeHead(code,{'Content-Type':type});res.end(body);};
  if(req.headers.host !== new URL(origin).host) return send(403,'Forbidden');
  if(req.method==='POST' && (req.headers.origin!==origin || req.headers['x-csrf-nonce']!==nonce)) return send(403,'Forbidden');
  if(req.method==='GET' && req.url==='/') return send(200,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cabin dev preview control</title><main><h1>Cabin dev preview control</h1><p>MSC Meraviglia · 9 checked cabins (10062 plus eight supplied previews). Laptop-only control; hosted DEV publication requires the secure launcher's opt-in. Production is never changed.</p><input type="hidden" name="nonce" value="${nonce}"><button id="refresh">Refresh dev preview</button><pre id="result" role="status" aria-live="polite"></pre><p><a href="http://127.0.0.1:9016/meraviglia/cabins/">Open local cabin finder</a></p><p><a href="https://cruise-aboard-git-dev-paul-cundells-projects.vercel.app/meraviglia/cabins/">Open protected hosted DEV preview</a> (Vercel sign-in required).</p><p>Result: local-only means no publication; unchanged means no public data update; queued means pushed but readiness unconfirmed; ready means matching Preview deployment succeeded, not authenticated page verification. Saving SeaTable alone never publishes.</p></main><script nonce="${nonce}">const button=document.querySelector('button');button.onclick=async()=>{button.disabled=true;document.querySelector('#result').textContent='Refreshing…';try{const r=await fetch('/refresh',{method:'POST',headers:{'X-CSRF-Nonce':'${nonce}'}});const data=await r.json();document.querySelector('#result').textContent=JSON.stringify(data,null,2);}catch{document.querySelector('#result').textContent='Refresh failed; last good snapshot retained.';}finally{button.disabled=false;}};</script></html>`,'text/html; charset=utf-8');
  if(req.method!=='POST' || req.url!=='/refresh') return send(404,'Not found');
  if(busy) return send(409,JSON.stringify({error:'Refresh already running'}),'application/json');
  busy=true;
  try {const result=await refresh();let publication;try{publication=await publish();}catch{publication={status:'refused',message:'Local snapshot refreshed; DEV publication refused. Check repository state. No automatic retry.'};}send(200,JSON.stringify({generatedAt:result.generatedAt,changed:result.changed,publication}),'application/json');}
  catch {send(400,JSON.stringify({error:'Refresh failed. Check secure configuration and cabin data; last good snapshot retained.'}),'application/json');}
  finally {busy=false;}
 });
 server.requestTimeout=20000; server.headersTimeout=10000;
 return server;
}
if(require.main===module) createControl().listen(9017,'127.0.0.1',()=>console.log('Local cabin control: http://127.0.0.1:9017'));
module.exports={createControl};
