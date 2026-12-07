import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isCabinPrototypeEnabled } from '@/lib/cabin-reviews';
import { suppliedPreviewCabins, previewCabins } from '@/lib/cabin-directory';
import { CabinFinder } from '@/components/cabins/cabin-finder';
import styles from './directory.module.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'MSC Meraviglia cabin finder | Private prototype', robots: { index: false, follow: false } };
export default function CabinDirectoryPage() {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  return <main className={styles.page}>
    <nav aria-label="Breadcrumb"><Link href="/ships/msc-meraviglia/">MSC Meraviglia</Link><span> / Cabins</span></nav>
    <header className={styles.hero}><h1 className="font-headline">Find your cabin</h1><p>Explore MSC Meraviglia by cabin number, deck and cabin type.</p></header>
    <p className={styles.notice}><strong>Private preview: {suppliedPreviewCabins.length} supplied + 1 demo; {previewCabins.length} preview records.</strong> From Charlie’s supplied spreadsheet, not independently verified. {suppliedPreviewCabins.length < 2214 ? 'This is not the full supplied dataset. ' : 'The full supplied 2,214-cabin dataset is included. '}No guest reviews or photos supplied for the source records. <Link href="/meraviglia/cabins/design-demo/">Demo 10064</Link> has fictional details, a sample review and illustrative photos; it is separate from real cabin 10064.</p>
    <CabinFinder cabins={previewCabins} />
  </main>;
}
