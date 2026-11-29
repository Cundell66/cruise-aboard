'use strict';
const KEY = 'msc-meraviglia:10062';
function projectRows(rows, now = new Date()) {
 const invalid = () => { throw new Error('Invalid cabin data'); };
 if (!Array.isArray(rows) || rows.length !== 1 || !rows[0] || typeof rows[0] !== 'object' || Array.isArray(rows[0])) invalid();
 const r = rows[0];
 if(r['Record Key'] !== KEY || r.Ship !== 'MSC Meraviglia' || String(r['Cabin Number']) !== '10062') invalid();
 for(const [field,max] of [['Deck',19],['Overall Occupancy',8]]) {
  const v=r[field]; if(!['string','number'].includes(typeof v) || !/^\d+$/.test(String(v)) || Number(v)<1 || Number(v)>max) invalid();
 }
 for(const field of ['Cabin Type','MSC Category Code','MSC Category Name','Balcony Type','Bathroom Type','Bed Setup','Main Bed Position','Cruise Aboard Advice']) {
  if(r[field] == null && ['Cruise Aboard Advice','Balcony Type','Main Bed Position'].includes(field)) continue;
  if(typeof r[field] !== 'string' || r[field].length>4000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(r[field])) invalid();
 }
 if(!['Unknown','By balcony','By bathroom','',null,undefined].includes(r['Main Bed Position'])) invalid();
 for(const field of ['Obstructed View?','Connecting Cabin','Accessible Cabin','Whirlpool?']) if(!['Yes','No','Unknown','',null,undefined,true,false].includes(r[field])) invalid();
 const tri = name => r[name] === 'Yes' || r[name] === true ? true : r[name] === 'No' || r[name] === false ? false : null;
 return { version: 1, generatedAt: now.toISOString(), sourceVerification: 'Supplied CSV - not independently verified', cabin: {
 key:KEY, ship:'MSC Meraviglia', number:'10062', deck:Number(r.Deck), occupancy:Number(r['Overall Occupancy']),
 type:r['Cabin Type'], categoryCode:r['MSC Category Code'], categoryName:r['MSC Category Name'], balcony:r['Balcony Type'] || 'Unknown',
 obstructed:tri('Obstructed View?'), connecting:tri('Connecting Cabin'), accessible:tri('Accessible Cabin'), whirlpool:tri('Whirlpool?'),
 bathroom:r['Bathroom Type'], bedSetup:r['Bed Setup'], mainBedPosition:r['Main Bed Position'] || 'Unknown', advice:r['Cruise Aboard Advice'] || ''
 }};
}
const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const SNAPSHOT_PATH = path.resolve(__dirname,'../src/data/cabin-preview.json');
async function refreshSnapshot({token=process.env.SEATABLE_API_TOKEN,fetchImpl=fetch,file=SNAPSHOT_PATH,now=new Date()}={}) {
 let temporary;
 try {
  if(typeof token !== 'string' || !token.trim()) throw Error();
  const get = async (url, bearer) => {
   const response = await fetchImpl(url,{method:'GET',headers:{Authorization:`Bearer ${bearer}`},redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!response.ok) throw Error();
   return response.json();
  };
  const auth = await get('https://cloud.seatable.io/api/v2.1/dtable/app-access-token/',token);
  if(!auth || typeof auth.access_token !== 'string' || !auth.access_token || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(auth.dtable_uuid)) throw Error();
  if(auth.dtable_uuid !== '9a105708-a986-409d-98d4-afba03595a01' || String(auth.workspace_id) !== '119147') throw Error();
  const payload = await get(`https://cloud.seatable.io/api-gateway/api/v2/dtables/${auth.dtable_uuid}/rows/?table_name=Cabins&convert_keys=true&start=0&limit=1000`,auth.access_token);
  const snapshot = projectRows(payload.rows,now);
  let previous=null;
  try {previous=JSON.parse(await fs.readFile(file,'utf8'));} catch(e) {if(e.code !== 'ENOENT') throw e;}
  if(previous && (!Number.isFinite(Date.parse(previous.generatedAt)) || Date.parse(previous.generatedAt)>=now.getTime())) throw Error();
  const changed=Object.keys(snapshot.cabin).filter(k=>JSON.stringify(previous?.cabin?.[k]) !== JSON.stringify(snapshot.cabin[k]));
  temporary=`${file}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary,JSON.stringify(snapshot,null,2)+'\n',{flag:'wx',mode:0o600});
  await fs.rename(temporary,file); temporary=null;
  return {generatedAt:snapshot.generatedAt,changed};
 } catch {throw new Error('Refresh failed. Check secure configuration and cabin data; last good snapshot retained.');}
 finally {if(temporary) await fs.rm(temporary,{force:true}).catch(()=>{});}
}
module.exports = { projectRows, refreshSnapshot, SNAPSHOT_PATH };
