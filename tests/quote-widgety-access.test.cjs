const test=require('node:test');const assert=require('node:assert/strict');const load=require('./quote-test-loader.cjs');
test('Widgety access check stays private to preview and reports absent credentials without a request',async()=>{
 const {checkWidgetyAccess}=load('src/lib/quote/widgety-access.ts');let calls=0;const fetcher=async()=>{calls++;throw Error('must not run');};
 const production=await checkWidgetyAccess({environment:'production',token:'synthetic-token',appId:'synthetic-app',fetch:fetcher});assert.equal(production.status,404);
 const missing=await checkWidgetyAccess({environment:'preview',fetch:fetcher});assert.equal(missing.status,200);assert.equal((await missing.json()).connection,'not_configured');assert.equal(calls,0);
});
test('configured check performs one bounded MSC read and never exposes keys or supplier records',async()=>{
 const {checkWidgetyAccess}=load('src/lib/quote/widgety-access.ts');let calls=0;
 const response=await checkWidgetyAccess({environment:'preview',token:'synthetic-token',appId:'synthetic-app',fetch:async(url,init)=>{
  calls++;const u=new URL(url);assert.equal(u.origin,'https://www.widgety.co.uk');assert.equal(u.pathname,'/api/cruises.json');assert.equal(u.searchParams.get('operator'),'msc-cruises');assert.equal(u.searchParams.get('page'),'1');assert.equal(init.method,'GET');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.equal(init.headers.Accept,'application/json;api_version=2');assert.ok(init.signal);
  return Response.json({cruises:[{fare_sets:[{availability:'Available'}],private_supplier_text:'not-for-client'}]});
 }});
 assert.equal(calls,1);const body=await response.json();assert.equal(body.connection,'connected');assert.equal(body.credentialsConfigured,true);assert.equal(body.inventoryVerified,false);
 const text=JSON.stringify(body);for(const secret of ['synthetic-token','synthetic-app','not-for-client','fare_sets'])assert.equal(text.includes(secret),false);
});
test('dev endpoint reports safe outcomes without returning supplier errors or credential values',async()=>{
 const {GET}=load('src/app/api/quote/provider-status/route.ts');const originalFetch=global.fetch;const saved={VERCEL_ENV:process.env.VERCEL_ENV,TOKEN:process.env.TOKEN,APPID:process.env.APPID};
 try{
  Object.assign(process.env,{VERCEL_ENV:'preview',TOKEN:'synthetic-token',APPID:'synthetic-app'});
  for(const [response,expected] of [[new Response('private provider text',{status:401}),'authentication_failed'],[new Response('private provider text',{status:429}),'unavailable'],[Response.json({wrong:'shape'}),'unexpected_response'],[new Response('x'.repeat(2000001)),'response_limited']]){
   global.fetch=async()=>response;const result=await GET();const text=await result.text();assert.equal(JSON.parse(text).connection,expected);assert.equal(text.includes('private provider text'),false);assert.equal(text.includes('synthetic-token'),false);assert.equal(result.headers.get('cache-control'),'no-store');
  }
  global.fetch=async()=>{throw Error('https://private.example.test/?token=synthetic-token');};assert.equal((await (await GET()).json()).connection,'unavailable');
  process.env.VERCEL_ENV='production';assert.equal((await GET()).status,404);
 }finally{global.fetch=originalFetch;for(const [key,value]of Object.entries(saved)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
