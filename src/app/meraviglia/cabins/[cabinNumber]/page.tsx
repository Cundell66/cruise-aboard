import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cabins } from '@/lib/cabin-directory';
import { isCabinPrototypeEnabled } from '@/lib/cabin-reviews';
import styles from '../directory.module.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {title:'MSC Meraviglia cabin record | Private prototype',robots:{index:false,follow:false}};
export default async function CabinShellPage({params}: {params: Promise<{cabinNumber:string}>}) {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV,process.env.CABIN_PROTOTYPE)) notFound();
  const {cabinNumber}=await params;
  const cabin=cabins.find(c=>c.number===cabinNumber);
  if (!cabin) notFound();
  const facts = [['Cabin type',cabin.type],['Deck',cabin.deck],['Recorded capacity',cabin.capacity+' '+(cabin.capacity==='1'?'person':'people')],['MSC category',cabin.code+' / '+cabin.category],['Balcony type',cabin.balcony],['Obstructed view',cabin.obstructed],['Connecting cabin',cabin.connecting],['Accessible cabin',cabin.accessible],['Bathroom',cabin.bathroom],['Whirlpool',cabin.whirlpool],['Recorded bed setup',cabin.beds],['Bed position','Unknown'],['Directly above and below','Unknown'],['Distance to lifts and stairs','Unknown']];
  return <main className={styles.page}>
    <nav aria-label="Breadcrumb"><Link href="/meraviglia/cabins/">Back to cabin finder</Link><span> / Cabin {cabin.number}</span></nav>
    <header className={styles.hero}><h1 className="font-headline">Cabin {cabin.number}</h1><p>{cabin.type} cabin on MSC Meraviglia</p></header>
    <p className={styles.notice}><strong>Private shell record.</strong> Charlie’s supplied spreadsheet; not independently verified. Missing information means unknown, not no. Recorded capacity is not live availability.</p>
    <section aria-labelledby="facts-title"><h2 id="facts-title" className="font-headline">Cabin information</h2><dl className={styles.facts}>{facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
    <section aria-labelledby="reviews-title"><h2 id="reviews-title" className="font-headline">0 guest reviews</h2><p>No guest reviews yet. No photos supplied for this cabin.</p><p>This shell has no submission form or saving connection.</p></section>
  </main>;
}
