import {getWidgetySample} from '@/lib/quote/widgety-sample';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET only; fixed target, no user-supplied upstream URL or booking data. */
export async function GET() {
  return getWidgetySample({environment:process.env.VERCEL_ENV,token:process.env.TOKEN,appId:process.env.APPID});
}
