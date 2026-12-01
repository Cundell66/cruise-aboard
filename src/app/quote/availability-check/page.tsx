import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {AvailabilityCheck} from '@/components/quote/availability-check';

export const metadata: Metadata = {
  title: 'Meraviglia diagnostic | Cruise Aboard',
  robots: {index: false, follow: false},
};

export default function AvailabilityCheckPage() {
  if (process.env.VERCEL_ENV === 'production' || (process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview')) notFound();
  return <main id="availability-check-main"><AvailabilityCheck /></main>;
}
