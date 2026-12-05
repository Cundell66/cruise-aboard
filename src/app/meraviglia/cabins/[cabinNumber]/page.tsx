import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isCabinPrototypeEnabled } from '@/lib/cabin-reviews';
import { cabins, previewCabins, checkedCabin } from '@/lib/cabin-directory';
import { RealCabinProperty } from '@/components/cabins/real-cabin-property';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private prototype | MSC Meraviglia cabin record | Cruise Aboard',
  description: 'Private cabin design preview. Supplied cabin information is unverified; no guest reviews have been supplied.',
  robots: { index: false, follow: false },
};

export default async function CabinShellPage({params}: {params: Promise<{cabinNumber:string}>}) {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  const {cabinNumber} = await params;
  if (!cabins.some(cabin => cabin.number === cabinNumber)) notFound();
  const cabin = previewCabins.find(cabin => cabin.number === cabinNumber);
  if (!cabin) notFound();
  return <RealCabinProperty cabin={cabin} checked={checkedCabin(cabinNumber)} />;
}
