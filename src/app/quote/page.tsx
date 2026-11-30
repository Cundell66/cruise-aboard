import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { QuoteForm } from '@/components/quote/quote-form';

export const metadata: Metadata = {
  title: 'Request a cruise quote | Cruise Aboard',
  description: 'Tell Charlie about the cruise you have in mind, your cabin preferences and who is travelling.',
  robots: { index: false, follow: false },
};

export default function QuotePage() {
  // This development feature is not a live enquiry channel until approved.
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <main id="quote-main"><QuoteForm /></main>;
}
