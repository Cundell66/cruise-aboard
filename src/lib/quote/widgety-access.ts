type AccessOptions = { environment?: string; token?: string; appId?: string; fetch?: typeof fetch };
const reply = (status: number, value: Record<string, unknown>) => Response.json(value, {status, headers: {'Cache-Control':'no-store'}});

/** Preview-only, non-secret capability check. Never returns supplier records. */
export async function checkWidgetyAccess(options: AccessOptions): Promise<Response> {
  if (options.environment === 'production') return reply(404, {error:'Not found'});
  if (!options.token || !options.appId) return reply(200, {credentialsConfigured:false,connection:'not_configured',inventoryVerified:false,message:'Widgety credentials are not available in this development environment.'});
  const result = (connection: string) => reply(200, {credentialsConfigured:true,connection,inventoryVerified:false,message:'Connection check only. Cabin pricing permissions, exact grade mapping and live stock are not yet verified.'});
  try {
    const url = new URL('https://www.widgety.co.uk/api/cruises.json');
    url.searchParams.set('operator','msc-cruises');
    url.searchParams.set('page','1');
    url.searchParams.set('token',options.token);
    url.searchParams.set('app_id',options.appId);
    const response = await (options.fetch ?? fetch)(url, {method:'GET',redirect:'error',cache:'no-store',headers:{Accept:'application/json;api_version=2'},signal:AbortSignal.timeout(6000)});
    if (response.status === 401 || response.status === 403) return result('authentication_failed');
    if (!response.ok || !response.body) return result('unavailable');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 2_000_000) {await reader.cancel(); return result('response_limited');}
        chunks.push(chunk.value);
      }
    } finally {reader.releaseLock();}
    const buffer = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) {buffer.set(chunk,offset); offset += chunk.byteLength;}
    const data: unknown = JSON.parse(new TextDecoder().decode(buffer));
    if (!data || typeof data !== 'object' || !Array.isArray((data as Record<string,unknown>).cruises)) return result('unexpected_response');
    return result('connected');
  } catch {return result('unavailable');}
}
