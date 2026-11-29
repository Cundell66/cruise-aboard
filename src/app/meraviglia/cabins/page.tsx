import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isCabinPrototypeEnabled } from '@/lib/cabin-reviews';
import { cabins, previewCabins } from '@/lib/cabin-directory';
import { CabinFinder } from '@/components/cabins/cabin-finder';
import styles from './directory.module.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'MSC Meraviglia cabin finder | Private prototype', robots: { index: false, follow: false } };
export default function CabinDirectoryPage() {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  return <main className={styles.page}>
    <nav aria-label="Breadcrumb"><Link href="/ships/msc-meraviglia/">MSC Meraviglia</Link><span> / Cabins</span></nav>
    <header className={styles.hero}><h1 className="font-headline">Find your cabin</h1><p>Explore MSC Meraviglia by cabin number, deck and cabin type.</p></header>
    <p className={styles.notice}><strong>Private sample: {cabins.length} supplied + 1 demo; 21 preview records.</strong> Selected from Charlie’s supplied spreadsheet, not independently verified. This is not the full ship. No guest reviews or photos supplied for the source records. Demo 10064 has fictional details, a sample review and illustrative photos.</p>
    <CabinFinder cabins={previewCabins} />
  </main>;
}
