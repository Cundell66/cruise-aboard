import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabinPhotoHero } from '@/components/cabins/cabin-photo-hero';
import type { CabinPhoto } from '@/lib/cabin-photos';
import { CabinGuestReviews } from '@/components/cabins/cabin-guest-reviews';
import { guestReviewSummary, isCabinPrototypeEnabled, type CabinEntry } from '@/lib/cabin-reviews';
import { previewCabins, checkedCabin } from '@/lib/cabin-directory';
import styles from '../10062/cabin.module.css';
import { CabinFacts } from '@/components/cabins/cabin-facts';
import { isNotApplicable, cabinCategoryLabel } from '@/lib/cabin-display';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private prototype | MSC Meraviglia cabin record | Cruise Aboard',
  description: 'Private cabin design preview. Supplied cabin information is unverified; no guest reviews have been supplied.',
  robots: { index: false, follow: false },
};

export default async function CabinShellPage({params}: {params: Promise<{cabinNumber:string}>}) {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  const {cabinNumber}=await params;
  const cabin=previewCabins.find(c=>c.number===cabinNumber);
  if (!cabin) notFound();
  const checked=checkedCabin(cabinNumber);
  const notes: readonly CabinEntry[] = [];
  const summary = guestReviewSummary(notes);
  const hasBedSetup = !isNotApplicable(cabin.beds);
  const hasBedPosition = !!checked?.mainBedPosition && checked.mainBedPosition !== 'Unknown' && !isNotApplicable(checked.mainBedPosition);
  const facts = [['MSC category',cabinCategoryLabel(cabin.code,cabin.category)],['Balcony',cabin.balcony],['Obstructed view',checked?.obstructedDetails || cabin.obstructed],['Connecting cabin',checked?.connectingDetails || cabin.connecting],['Accessible cabin',checked?.accessibleDetails || cabin.accessible],['Bathroom',cabin.bathroom],['Whirlpool',checked?.whirlpoolDetails || cabin.whirlpool]];
  return (
    <main className={styles.page} id="cabin-content">
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/ships/msc-meraviglia/">MSC Meraviglia</Link><span aria-hidden="true">/</span><span aria-current="page">Cabin {cabin.number}</span>
      </nav>
      <header className={styles.hero}>
        <div>
          <h1 className="font-headline">Cabin {cabin.number}</h1>
          <p className={styles.lede}>{isNotApplicable(cabin.type) ? 'Cabin' : `${cabin.type} cabin`} on {checked?.ship || 'MSC Meraviglia'}</p>
          {checked?.label && !isNotApplicable(checked.label) && <p className={styles.source}>Cabin label: {checked.label}</p>}
          <a href="#guest-reviews" className={styles.reviewLink}>{summary.count} guest reviews</a>
        </div>
        <dl className={styles.snapshot} aria-label="At a glance, supplied information">
          {!isNotApplicable(cabin.type) && <div><dt>Cabin type</dt><dd>{cabin.type}</dd></div>}
          <div><dt>Deck</dt><dd>{cabin.deck}</dd></div>
          <div><dt>Recorded capacity</dt><dd>{cabin.capacity} {cabin.capacity==='1'?'person':'people'}</dd></div>
        </dl>
      </header>
      <CabinPhotoHero photos={[] as readonly CabinPhoto[]} ship="msc-meraviglia" cabin={cabin.number} />
      <p className={styles.source}><strong>Private prototype.</strong> Supplied by Charlie’s spreadsheet; not independently verified.</p>
      <section id="cabin-information" aria-labelledby="information-title" className={styles.information}>
        <div className={styles.sectionHeading}>
          <h2 id="information-title" className="font-headline">Cabin information</h2>
        </div>
        <CabinFacts facts={facts} />
      </section>
      <CabinGuestReviews entries={notes} />
      <div className={styles.supporting}>
        {!isNotApplicable(checked?.configurationNotes) && <details><summary>Configuration notes</summary><p className={styles.label}>Supplied cabin notes, not a guest review</p><p className="whitespace-pre-wrap break-words">{checked?.configurationNotes || 'No configuration notes supplied.'}</p></details>}
        {checked?.advice && !isNotApplicable(checked.advice) && <details><summary>Cruise Aboard Advice</summary><p className={styles.label}>Cruise Aboard note, not a guest review; supplied information remains unverified.</p><p>{checked.advice}</p></details>}
        {(hasBedSetup || hasBedPosition) && <details><summary>Sleeping arrangements</summary>

          {hasBedSetup && <p>Recorded bed setup: {cabin.beds}.</p>}
          {hasBedPosition && <p>Main bed position: {checked?.mainBedPosition}</p>}
          <p className={styles.label}>Charlie’s supplied configuration note, not a guest review</p>
          <p className={styles.caution}>The exact arrangement still needs confirmation. No age guidance is being presented as verified policy.</p>
        </details>}
        <details><summary>Location &amp; unknowns</summary>
          <p>Not yet confirmed. Missing information doesn’t mean “no”.</p>
          <dl className={styles.unknownList}>
            {checked && !isNotApplicable(checked.mainBedPosition) && <div><dt>Main bed position</dt><dd>{checked.mainBedPosition ?? 'Unknown'}</dd></div>}
            {['What’s directly above', 'What’s directly below', 'Distance to lifts and stairs'].map(label => <div key={label}><dt>{label}</dt><dd>Unknown</dd></div>)}
          </dl>
        </details>
        <details><summary>Photos, sources &amp; limitations</summary>
          <p>No cabin photos or videos supplied. Only approved, permission-confirmed guest photos of this exact cabin can become the hero.</p>
          <p>All supplied details need confirmation before publication. Recorded capacity isn’t a live availability check. No deck map or review collection is connected; nothing can be submitted or saved.</p>
        </details>
      </div>
    </main>
  );
}
