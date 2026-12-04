import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CabinPhotoHero } from '@/components/cabins/cabin-photo-hero';
import type { CabinPhoto } from '@/lib/cabin-photos';
import { CabinGuestReviews } from '@/components/cabins/cabin-guest-reviews';
import { guestReviewSummary, isCabinPrototypeEnabled, type CabinEntry } from '@/lib/cabin-reviews';
import preview from '../../../../data/cabin-preview.json';
import styles from './cabin.module.css';
import type { CheckedCabin as PreviewCabin } from '@/lib/cabin-directory';
import { CabinFacts } from '@/components/cabins/cabin-facts';
import { isNotApplicable, cabinCategoryLabel } from '@/lib/cabin-display';
const supplied: PreviewCabin = { key: 'msc-meraviglia:10062', ship: 'MSC Meraviglia', number: '10062', deck: 10, occupancy: 4, type: 'Balcony', categoryCode: 'BR1', categoryName: 'Deluxe Balcony', balcony: 'Glass', obstructed: false, connecting: false, accessible: false, whirlpool: false, bathroom: 'Shower', bedSetup: 'bunk bed or convertible sofa bunks', mainBedPosition: 'Unknown', advice: '' };
const snapshot = preview as unknown as { cabins?: PreviewCabin[]; generatedAt?: string } | null;
const cabin = snapshot?.cabins?.find(entry => entry.number === '10062') ?? supplied;
const yesNo = (value: boolean | null) => value === true ? 'Yes' : value === false ? 'No' : 'Unknown';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private prototype | MSC Meraviglia cabin 10062 | Cruise Aboard',
  description: 'Private one-cabin design preview. Supplied cabin information is unverified; no guest reviews have been supplied.',
  robots: { index: false, follow: false },
};

// One supplied row only. This is not an import or independently verified ship data.
const notes: readonly CabinEntry[] = [];
const facts = [
  ['MSC category', cabinCategoryLabel(cabin.categoryCode, cabin.categoryName)],
  ['Balcony', cabin.balcony || 'Unknown'], ['Obstructed view', cabin.obstructedDetails || yesNo(cabin.obstructed)],
  ['Connecting cabin', cabin.connectingDetails || yesNo(cabin.connecting)], ['Accessible cabin', cabin.accessibleDetails || yesNo(cabin.accessible)],
  ['Bathroom', cabin.bathroom], ['Whirlpool', cabin.whirlpoolDetails || yesNo(cabin.whirlpool)],
];

export default function Cabin10062Page() {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  const summary = guestReviewSummary(notes);
  const hasBedSetup = !isNotApplicable(cabin.bedSetup);
  const hasBedPosition = !!cabin.mainBedPosition && cabin.mainBedPosition !== 'Unknown' && !isNotApplicable(cabin.mainBedPosition);
  return (
    <main className={styles.page} id="cabin-content">
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/ships/msc-meraviglia/">MSC Meraviglia</Link><span aria-hidden="true">/</span><span aria-current="page">Cabin 10062</span>
      </nav>
      <header className={styles.hero}>
        <div>
          <h1 className="font-headline">Cabin 10062</h1>
          <p className={styles.lede}>{isNotApplicable(cabin.type) ? 'Cabin' : `${cabin.type} cabin`} on {cabin.ship}</p>
          {cabin.label && !isNotApplicable(cabin.label) && <p className={styles.source}>Cabin label: {cabin.label}</p>}
          <a href="#guest-reviews" className={styles.reviewLink}>{summary.count} guest reviews</a>
        </div>
        <dl className={styles.snapshot} aria-label="At a glance, supplied information">
          {!isNotApplicable(cabin.type) && <div><dt>Cabin type</dt><dd>{cabin.type}</dd></div>}
          <div><dt>Deck</dt><dd>{cabin.deck}</dd></div>
          <div><dt>Recorded capacity</dt><dd>{cabin.occupancy} {cabin.occupancy === 1 ? 'person' : 'people'}</dd></div>
        </dl>
      </header>
      <CabinPhotoHero photos={[] as readonly CabinPhoto[]} ship="msc-meraviglia" cabin="10062" />
      <p className={styles.source}><strong>Private prototype.</strong> Supplied by Charlie’s spreadsheet; not independently verified.</p>
      <section id="cabin-information" aria-labelledby="information-title" className={styles.information}>
        <div className={styles.sectionHeading}>
          <h2 id="information-title" className="font-headline">Cabin information</h2>
        </div>
        <CabinFacts facts={facts} />
      </section>
      <CabinGuestReviews entries={notes} />
      <div className={styles.supporting}>
        {!isNotApplicable(cabin.configurationNotes) && <details><summary>Configuration notes</summary><p className={styles.label}>Supplied cabin notes, not a guest review</p><p className="whitespace-pre-wrap break-words">{cabin.configurationNotes || 'No configuration notes supplied.'}</p></details>}
        {cabin.advice && !isNotApplicable(cabin.advice) && <details><summary>Cruise Aboard Advice</summary><p className={styles.label}>Cruise Aboard note, not a guest review; supplied information remains unverified.</p><p>{cabin.advice}</p></details>}
        {(hasBedSetup || hasBedPosition) && <details><summary>Sleeping arrangements</summary>

          {hasBedSetup && <p>Recorded bed setup: {cabin.bedSetup}.</p>}
          {hasBedPosition && <p>Main bed position: {cabin.mainBedPosition}</p>}
          <p className={styles.label}>Supplied bed setup, not a guest review</p>
          <p className={styles.caution}>The exact arrangement still needs confirmation. No age guidance is being presented as verified policy.</p>
        </details>}
        <details><summary>Location &amp; unknowns</summary>
          <p>Not yet confirmed. Missing information doesn’t mean “no”.</p>
          <dl className={styles.unknownList}>
            {!isNotApplicable(cabin.mainBedPosition) && <div><dt>Main bed position</dt><dd>{cabin.mainBedPosition}</dd></div>}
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
