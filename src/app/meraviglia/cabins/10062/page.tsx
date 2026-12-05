import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isCabinPrototypeEnabled } from '@/lib/cabin-reviews';
import { previewCabins, checkedCabin } from '@/lib/cabin-directory';
import { RealCabinProperty } from '@/components/cabins/real-cabin-property';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private prototype | MSC Meraviglia cabin 10062 | Cruise Aboard',
  description: 'Private one-cabin design preview. Supplied cabin information is unverified; no guest reviews have been supplied.',
  robots: { index: false, follow: false },
};

export default function Cabin10062Page() {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  const cabin = previewCabins.find(cabin => cabin.number === '10062');
  if (!cabin) notFound();
  return <RealCabinProperty cabin={cabin} checked={checkedCabin('10062')} />;
}
