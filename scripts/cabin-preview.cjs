'use strict';
const RECORD_KEY = /^msc-meraviglia:(\d{4,5})$/;
const SHIP = 'MSC Meraviglia';
const STATUS = 'Draft';
const V2_PUBLIC_FIELDS = ['key','ship','number','deck','occupancy','type','categoryCode','categoryName','balcony','obstructed','connecting','accessible','whirlpool','bathroom','bedSetup','mainBedPosition','advice'];
const PUBLIC_FIELDS = [...V2_PUBLIC_FIELDS,'label','configurationNotes','obstructedDetails','connectingDetails','accessibleDetails','whirlpoolDetails'];
const {scopeKeys,assertApprovedKeys}=require('./cabin-approved-scope.cjs');
const isNotApplicable = value => typeof value === 'string' && value.trim().toUpperCase() === 'N/A';
const IDENTITY_ERROR = 'Invalid cabin data: identity mismatch. Ship and Cabin Number must match the saved Record Key; routes are not retargeted.';

function projectRow(r) {
 const invalid = () => { throw new Error('Invalid cabin data'); };
 if (!r || typeof r !== 'object' || Array.isArray(r)) invalid();
 const key = r['Record Key'];
 const match = typeof key === 'string' ? RECORD_KEY.exec(key) : null;
 if (!match) invalid();
 if (r.Ship !== SHIP) throw new Error(IDENTITY_ERROR);
 const number = String(r['Cabin Number'] == null ? '' : r['Cabin Number']);
 if (number !== match[1]) throw new Error(IDENTITY_ERROR);
 if (r['Publication Status'] !== STATUS) invalid();
 for (const [field, max] of [['Deck',19],['Overall Occupancy',8]]) {
  const v = r[field];
  if (!['string','number'].includes(typeof v) || !/^\d+$/.test(String(v)) || Number(v) < 1 || Number(v) > max) invalid();
 }
 for (const field of ['Cabin Type','MSC Category Code','MSC Category Name','Balcony Type','Bathroom Type','Bed Setup','Main Bed Position','Cruise Aboard Advice']) {
  if (r[field] == null && ['Cruise Aboard Advice','Balcony Type','Main Bed Position','MSC Category Code'].includes(field)) continue;
  if (typeof r[field] !== 'string' || r[field].length > 4000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(r[field])) invalid();
 }
 if (!['Unknown','By balcony','By bathroom','',null,undefined].includes(r['Main Bed Position']) && !isNotApplicable(r['Main Bed Position'])) invalid();
 const text = name => {
  const v = r[name];
  if (v == null || v === '') return '';
  if (typeof v !== 'string' || v.length > 4000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) invalid();
  return v;
 };
 const detail = name => typeof r[name] === 'boolean' ? (r[name] ? 'Yes' : 'No') : text(name) || 'Unknown';
 const tri = name => {
  const value = r[name];
  if (value === true || value === false) return value;
  if (name === 'Obstructed View?' && value === 'Partially') return true;
  if (value == null || value === '' || value === 'Unknown' || isNotApplicable(value)) return null;
  // Supplied text may carry a linked-cabin detail, e.g. "Yes with Cabin 13247".
  if (typeof value === 'string' && /^Yes\b/.test(value)) return true;
  if (typeof value === 'string' && /^No\b/.test(value)) return false;
  invalid();
 };
 return {
  key, ship: SHIP, number,
  label: text('Cabin Label'), configurationNotes: text('Configuration Notes'),
  obstructedDetails: detail('Obstructed View?'), connectingDetails: detail('Connecting Cabin'),
  accessibleDetails: detail('Accessible Cabin'), whirlpoolDetails: detail('Whirlpool?'),
  deck: Number(r.Deck), occupancy: Number(r['Overall Occupancy']),
  type: r['Cabin Type'], categoryCode: r['MSC Category Code'] ?? '', categoryName: r['MSC Category Name'],
  balcony: r['Balcony Type'] || 'Unknown',
  obstructed: tri('Obstructed View?'), connecting: tri('Connecting Cabin'),
  accessible: tri('Accessible Cabin'), whirlpool: tri('Whirlpool?'),
  bathroom: r['Bathroom Type'], bedSetup: r['Bed Setup'],
  mainBedPosition: r['Main Bed Position'] || 'Unknown', advice: r['Cruise Aboard Advice'] || '',
 };
}

function projectRows(rows, now = new Date(), {scope='approved20'}={}) {
 const invalid = () => { throw new Error('Invalid cabin data'); };
 assertApprovedKeys(Array.isArray(rows)?rows.map(r=>r?.['Record Key']):null,scope);
 const cabins = rows.map(projectRow);
 assertApprovedKeys(cabins.map(c => c.key),scope);
 if (new Set(cabins.map(c => c.key)).size !== cabins.length) invalid();
 if (new Set(cabins.map(c => c.number)).size !== cabins.length) invalid();
 cabins.sort((a, b) => a.deck - b.deck || (a.number < b.number ? -1 : a.number > b.number ? 1 : 0));
 return { version: 3, generatedAt: now.toISOString(), sourceVerification: 'Supplied CSV - not independently verified', cabins };
}

const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const SNAPSHOT_PATH = path.resolve(__dirname,'../src/data/cabin-preview.json');

function changedRecords(previous, cabins) {
 if (!previous || !Array.isArray(previous.cabins)) return cabins.map(c => c.key);
 const before = new Map(previous.cabins.map(c => [c.key, JSON.stringify(c)]));
 const changed = cabins.filter(c => before.get(c.key) !== JSON.stringify(c)).map(c => c.key);
 const seen = new Set(cabins.map(c => c.key));
 for (const c of before.keys()) if (!seen.has(c)) changed.push('removed:' + c);
 return changed;
}

async function refreshSnapshot({token=process.env.SEATABLE_API_TOKEN,fetchImpl=fetch,file=SNAPSHOT_PATH,now=new Date(),scope='approved20'}={}) {
 let temporary;
 try {
  const expected=scopeKeys(scope);
  if(typeof token !== 'string' || !token.trim()) throw Error();
  const get = async (url, bearer) => {
   const response = await fetchImpl(url,{method:'GET',headers:{Authorization:['Bearer',bearer].join(' ')},redirect:'error',signal:AbortSignal.timeout(15000)});
   if(!response.ok) throw Error();
   return response.json();
  };
  const auth = await get('https://cloud.seatable.io/api/v2.1/dtable/app-access-token/',token);
  if(!auth || typeof auth.access_token !== 'string' || !auth.access_token || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(auth.dtable_uuid)) throw Error();
  if(auth.dtable_uuid !== '9a105708-a986-409d-98d4-afba03595a01' || String(auth.workspace_id) !== '119147') throw Error();
  const rows=[], pageSize=1000, maxPages=Math.floor(expected.length/pageSize)+1;
  let complete=false;
  for(let page=0;page<maxPages;page++){
   const payload=await get(`https://cloud.seatable.io/api-gateway/api/v2/dtables/${auth.dtable_uuid}/rows/?table_name=Cabins&convert_keys=true&start=${page*pageSize}&limit=${pageSize}`,auth.access_token);
   if(!payload||!Array.isArray(payload.rows)||payload.rows.length>pageSize)throw Error();
   rows.push(...payload.rows);
   if(rows.length>expected.length)throw Error();
   if(payload.rows.length<pageSize){complete=true;break;}
  }
  if(!complete)throw Error();
  const snapshot = projectRows(rows,now,{scope});
  let previous=null;
  try {previous=JSON.parse(await fs.readFile(file,'utf8'));} catch(e) {if(e.code !== 'ENOENT') throw e;}
  if(previous && (!Number.isFinite(Date.parse(previous.generatedAt)) || Date.parse(previous.generatedAt)>=now.getTime())) throw Error();
  const changed=changedRecords(previous,snapshot.cabins);
  temporary=`${file}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary,JSON.stringify(snapshot,null,2)+'\n',{flag:'wx',mode:0o600});
  await fs.rename(temporary,file); temporary=null;
  return {generatedAt:snapshot.generatedAt,changed,count:snapshot.cabins.length};
 } catch(error) {throw new Error(error?.message === IDENTITY_ERROR ? IDENTITY_ERROR + ' Last good snapshot retained.' : 'Refresh failed. Check secure configuration and cabin data; last good snapshot retained.');}
 finally {if(temporary) await fs.rm(temporary,{force:true}).catch(()=>{});}
}
module.exports = { projectRow, projectRows, refreshSnapshot, changedRecords, PUBLIC_FIELDS, V2_PUBLIC_FIELDS, SNAPSHOT_PATH };
