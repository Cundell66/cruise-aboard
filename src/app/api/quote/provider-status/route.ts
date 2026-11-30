import { checkWidgetyAccess } from '@/lib/quote/widgety-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return checkWidgetyAccess({environment:process.env.VERCEL_ENV,token:process.env.TOKEN,appId:process.env.APPID});
}
