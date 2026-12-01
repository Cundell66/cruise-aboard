import {getWidgetyGradeCheck} from '@/lib/quote/widgety-grade-check';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET only; fixed diagnostic target, with the production gate inside the helper. */
export async function GET() {
  return getWidgetyGradeCheck({environment: process.env.VERCEL_ENV, token: process.env.TOKEN, appId: process.env.APPID});
}
