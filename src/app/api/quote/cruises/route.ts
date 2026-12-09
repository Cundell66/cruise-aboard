import {getQuoteCruises, isSupportedQuoteShip} from '@/lib/quote/widgety';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const ships = new URL(request.url).searchParams.getAll('ship');
  if (ships.length !== 1 || !isSupportedQuoteShip(ships[0])) {
    return Response.json({error: 'Choose a supported MSC ship.'}, {status: 400, headers: {'Cache-Control': 'no-store'}});
  }
  try {
    const result = await getQuoteCruises(ships[0]);
    return Response.json(result, {headers: {'Cache-Control': result.complete ? 'public, max-age=30, s-maxage=60' : 'no-store'}});
  } catch {
    return Response.json({error: 'Sailing lookup is temporarily unavailable. Please try again.'}, {status: 503, headers: {'Cache-Control': 'no-store'}});
  }
}
