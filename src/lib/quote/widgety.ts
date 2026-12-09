/** Server-side catalogue adapter. Despite the legacy filename this does NOT
 * query authenticated Widgety inventory. No provider stock semantics are assumed.
 * Source: audited original public /api/ships, /api/ports, /api/departure-dates.
 */
export const SUPPORTED_QUOTE_SHIPS = [
  'MSC Virtuosa', 'MSC Preziosa', 'MSC Meraviglia', 'MSC Armonia',
  'MSC Bellissima', 'MSC Divina', 'MSC Euribia', 'MSC Fantasia',
  'MSC Grandiosa', 'MSC Lirica', 'MSC Magnifica', 'MSC Musica',
  'MSC Opera', 'MSC Orchestra', 'MSC Poesia', 'MSC Seascape',
  'MSC Seashore', 'MSC Seaside', 'MSC Seaview', 'MSC Sinfonia',
  'MSC Splendida', 'MSC World America', 'MSC World Asia',
  'MSC World Atlantic', 'MSC World Europa',
] as const;

export type Availability = 'unknown' | 'sold_out' | 'available';
export interface QuoteSailing {
  id: string;
  date: string;
  departurePort: string;
  nights: number | null;
  itinerary: string;
  availability: Record<string, Availability>;
  gradeAvailability: Record<string, Availability>;
}
export interface QuoteCruises {
  ship: string;
  ports: string[];
  sailings: QuoteSailing[];
  complete: boolean;
  availabilityNotice: string;
}
export function isSupportedQuoteShip(ship: string): boolean {
  return (SUPPORTED_QUOTE_SHIPS as readonly string[]).includes(ship);
}
const NOTICE = 'Existing sailing feed loaded from the original public catalogue. Feed freshness and actual cabin stock are not verified; all cabin and grade availability is unknown and requires a trade check. Complete refers only to returned catalogue coverage, not all MSC sailings or live inventory.';
// Preserve the provider's calendar day, not a timezone-shifted local date.
function calendarDate(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return null;
  const day = value.slice(0, 10);
  const parsed = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day || !Number.isFinite(Date.parse(value))) return null;
  return day;
}
function shortText(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function normalizeRow(value: unknown, ship: string, port: string): QuoteSailing | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const date = calendarDate(row.departureDate);
  if (!date) return null;
  const providerId = typeof row.id === 'number' && Number.isSafeInteger(row.id) ? String(row.id) : shortText(row.id, 200);
  const code = shortText(row.itineraryCode, 200);
  // No date-only identity: different itineraries on the same day must survive.
  if (!providerId && !code) return null;
  const id = providerId || 'catalogue:' + JSON.stringify([ship, port, date, code]);
  return {id, date, departurePort: port,
    nights: typeof row.durationNights === 'number' && Number.isSafeInteger(row.durationNights) && row.durationNights >= 0 ? row.durationNights : null,
    itinerary: shortText(row.title), availability: {}, gradeAvailability: {}};
}
type CatalogueFetch = (input: URL, init: RequestInit & {next: {revalidate: number}}) => Promise<Response>;

export async function getQuoteCruises(ship: string, options: {fetch?: CatalogueFetch} = {}): Promise<QuoteCruises> {
  if (!isSupportedQuoteShip(ship)) throw new Error('Unsupported ship');
  const fetcher = options.fetch ?? fetch;
  const deadline = AbortSignal.timeout(12000);
  async function read(endpoint: '/api/ports' | '/api/departure-dates', port?: string): Promise<Record<string, unknown>> {
    // Both endpoint and origin are constants: no caller URL or provider next link.
    const url = new URL(endpoint, 'https://quote.cruiseaboard.co.uk');
    url.searchParams.set('ship', ship);
    if (port !== undefined) url.searchParams.set('port', port);
    const response = await fetcher(url, {method: 'GET', redirect: 'error', credentials: 'omit', headers: {Accept: 'application/json'}, next: {revalidate: 60}, signal: AbortSignal.any([deadline, AbortSignal.timeout(4000)])});
    if (!response.ok || !response.body) throw new Error('Catalogue unavailable');
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 2_000_000) {await reader.cancel(); throw new Error('Catalogue response limited');}
        chunks.push(value);
      }
    } finally {reader.releaseLock();}
    const buffer = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) {buffer.set(chunk, offset); offset += chunk.byteLength;}
    const value: unknown = JSON.parse(new TextDecoder().decode(buffer));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Catalogue unavailable');
    return value as Record<string, unknown>;
  }
  const data = await read('/api/ports');
  if (!Array.isArray(data.ports)) throw new Error('Catalogue unavailable');
  let complete = Object.keys(data).every(key => key === 'ports');
  const portSet = new Set<string>();
  for (const raw of data.ports) {
    if (raw === 'All') continue; // Known broken synthetic option, not a port.
    if (typeof raw !== 'string' || !raw.trim() || raw.length > 200) {complete = false; continue;}
    portSet.add(raw.trim());
  }
  const ports = [...portSet].sort();
  if (data.ports.length && !ports.length) throw new Error('Catalogue unavailable');
  if (ports.length > 32) complete = false;
  const results = new Map<string, QuoteSailing>();
  const work = ports.slice(0, 32);
  let next = 0;
  let successes = 0;
  async function worker() {
    while (next < work.length) {
      const port = work[next++];
      if (deadline.aborted) {complete = false; return;}
      try {
        const data = await read('/api/departure-dates', port);
        if (!Array.isArray(data.dates)) throw new Error('Catalogue unavailable');
        successes++;
        // Audited endpoints return whole arrays, without pagination metadata.
        // Never invent page parameters or follow untrusted next URLs. Any schema
        // extension (including pagination) requires an audit; coverage is partial.
        if (Object.keys(data).some(key => key !== 'dates')) complete = false;
        for (const row of data.dates) {
          const sailing = normalizeRow(row, ship, port);
          if (!sailing) {complete = false; continue;}
          if (!results.has(sailing.id)) results.set(sailing.id, sailing);
        }
      } catch {complete = false;}
    }
  }
  await Promise.all(Array.from({length: Math.min(4, work.length)}, () => worker()));
  if (ports.length && !successes) throw new Error('Catalogue unavailable');
  const sailings = [...results.values()].sort((a,b) => a.date.localeCompare(b.date) || a.departurePort.localeCompare(b.departurePort) || a.id.localeCompare(b.id));
  return {ship, ports, sailings, complete, availabilityNotice: NOTICE + (complete ? '' : ' Catalogue coverage is incomplete: some ports or records could not be verified or were limited. Please contact us for missing departures.')};
}
