import { quoteRequestSchema } from '@/lib/quote/form-model';
import { handleQuotePreview } from '@/lib/quote/preview';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleQuotePreview(request, {
    environment: process.env.VERCEL_ENV,
    validate: value => quoteRequestSchema.safeParse(value).success,
  });
}
