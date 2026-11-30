type Options = {environment?: string; token?: string; appId?: string; fetch?: typeof fetch};
type Row = Record<string, unknown>;
const object = (v: unknown): Row => v && typeof v === 'object' && !Array.isArray(v) ? v as Row : {};
const TARGET = {ship:'MSC Meraviglia',port:'Southampton',date:'2027-05-29',nights:7} as const;
const LIMITS = {pages:3,perPage:25,bodyBytes:2_000_000,fareSets:30,gradeRows:300,requestMs:6000,totalMs:15000} as const;
const reply = (status: number, data: Row) => Response.json(data, {status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});

/**
 * Preview-only V2 diagnostic. No prices, booking actions, or provider-link traversal.
 * Source: developer.widgety.co.uk, Cruises (V2) / Cruise Search / All Cruises.
 * Verified live DOM: full ship_name (case insensitive), operator slug, ISO date
 * bounds, capitalized start_from, limit/page, and Accept api_version=2.
 * The documented upper bound is exclusive: query through the following day,
 * then accept only records whose actual departure day exactly matches TARGET.
 */
export async function getWidgetySample(options: Options): Promise<Response> {
  if (options.environment === 'production') return reply(404,{error:'Not found'});
  const notices = new Set<string>(['Diagnostic only, not a booking guarantee. No prices returned. Missing grades or raw statuses do not establish stock.','Occupancy basis unverified; not a like-for-like trade-screen comparison.']);
  const sailings: Row[]=[];
  let pagesFetched=0,recordsInspected=0,fareSetCount=0,gradeRowCount=0,complete=false,outputIncomplete=false;
  const result = (connection: string) => reply(200,{connection,inventoryVerified:false,referenceOccupancy:{adults:2,children:0},providerOccupancyBasis:'unverified',occupancyBasisUnverified:true,comparison:'not_like_for_like',target:TARGET,observedAt:new Date().toISOString(),outcome:connection === 'connected' ? (sailings.length ? 'matched' : 'not_found') : 'unknown',complete,pagesFetched,recordsInspected,fareSetCount,gradeRowCount,limits:LIMITS,sailings,notices:[...notices]});
  if (!options.token || !options.appId) return result('not_configured');
  const safe = (v: unknown): string | null => {
    if (v === undefined || v === null) return null;
    if (typeof v !== 'string' || v.length>160 || !/^[\p{L}\p{N} ._()+,'’–-]*$/u.test(v) || [options.token!,options.appId!].some(secret=>v.toLowerCase().includes(secret.toLowerCase()))) {
      outputIncomplete=true; notices.add('Unsafe or non-string provider fields omitted.'); return null;
    }
    return v;
  };
  const deadline=Date.now()+LIMITS.totalMs;
  try {
    for (let page=1;page<=LIMITS.pages;page++) {
      const remaining=deadline-Date.now();
      if (remaining<=0) throw Error('deadline');
      const url=new URL('https://www.widgety.co.uk/api/cruises.json');
      for (const [key,value] of Object.entries({operator:'msc-cruises',ship_name:TARGET.ship,start_date_range_beginning:TARGET.date,start_date_range_end:'2027-05-30',start_from:TARGET.port,limit:String(LIMITS.perPage),page:String(page),token:options.token,app_id:options.appId})) url.searchParams.set(key,value);
      const controller=new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('deadline'));},Math.min(LIMITS.requestMs,remaining));});
      const readPage=async (): Promise<Row> => {
        const response=await (options.fetch ?? fetch)(url,{method:'GET',redirect:'error',cache:'no-store',headers:{Accept:'application/json;api_version=2'},signal:controller.signal});
        if (!response.ok || !response.body) throw Error('response');
        const reader=response.body.getReader();
        const cancel=()=>{void reader.cancel().catch(()=>{});};
        controller.signal.addEventListener('abort',cancel,{once:true});
        const chunks: Uint8Array[]=[]; let bytes=0;
        try {
          for (;;) {
            const chunk=await reader.read(); if (chunk.done) break;
            bytes+=chunk.value.byteLength;
            if (bytes>LIMITS.bodyBytes) {cancel();throw Error('limit');}
            chunks.push(chunk.value);
          }
        } finally {controller.signal.removeEventListener('abort',cancel);reader.releaseLock();}
        const buffer=new Uint8Array(bytes);let offset=0;
        for (const chunk of chunks) {buffer.set(chunk,offset);offset+=chunk.byteLength;}
        return object(JSON.parse(new TextDecoder().decode(buffer)));
      };
      let data: Row;
      try {data=await Promise.race([readPage(),timeout]);} finally {clearTimeout(timer);}
      if (!Array.isArray(data.cruises)) throw Error('shape');
      pagesFetched++;
      if (data.cruises.length>LIMITS.perPage) {outputIncomplete=true;notices.add('Provider page exceeded requested limit; excess records omitted.');}
      for (const value of data.cruises.slice(0,LIMITS.perPage)) {
        recordsInspected++;
        const c=object(value);
        if (typeof c.ship_title !== 'string' || c.ship_title.toLowerCase() !== TARGET.ship.toLowerCase() || typeof c.starts_on !== 'string' || !/^2027-05-29(?:$|T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$)/.test(c.starts_on) || typeof c.starts_at !== 'string' || c.starts_at.toLowerCase() !== TARGET.port.toLowerCase() || c.cruise_nights !== TARGET.nights) continue;
        const gradeRows: Row[]=[];
        const sets=Array.isArray(c.fare_sets) ? c.fare_sets : [];
        if (!Array.isArray(c.fare_sets)) {outputIncomplete=true;notices.add('Fare sets absent or malformed; availability unknown.');}
        for (let index=0;index<sets.length;index++) {
          if (fareSetCount>=LIMITS.fareSets) {outputIncomplete=true;notices.add('Fare-set limit reached.');break;}
          fareSetCount++;
          const set=object(sets[index]);const name=safe(set.name);
          if (!Array.isArray(set.fares)) {outputIncomplete=true;notices.add('Fare rows absent or malformed; availability unknown.');continue;}
          for (const rawFare of set.fares) {
            if (gradeRowCount>=LIMITS.gradeRows) {outputIncomplete=true;notices.add('Grade-row limit reached.');break;}
            const fare=object(rawFare);
            gradeRows.push({fareSetIndex:index,fareSetName:name,gradeCode:safe(fare.grade_code),gradeName:safe(fare.grade_name),availabilityRaw:safe(fare.availability)});
            gradeRowCount++;
          }
        }
        sailings.push({ref:safe(c.ref),vendorId:safe(c.vendor_id),ship:TARGET.ship,startDate:TARGET.date,startPort:TARGET.port,endPort:safe(c.ends_at),nights:TARGET.nights,gradeData:gradeRows.length?'present':'no_grade_data',gradeRows});
      }
      const links=object(data._links);
      if (Object.prototype.hasOwnProperty.call(links,'next') && links.next === null) {complete=true;break;}
      if (data.cruises.length<LIMITS.perPage) {notices.add('No explicit end-of-pagination evidence; coverage unknown.');break;}
      if (page===LIMITS.pages) notices.add('Page limit reached; coverage partial.');
    }
    complete=complete && !outputIncomplete;
    return result('connected');
  } catch {
    complete=false;notices.add('Provider unavailable, response invalid, or diagnostic limit reached. No stock conclusion.');
    return result('unavailable');
  }
}