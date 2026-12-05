import Link from 'next/link';
import { BedDouble, Layers3, Users, Fence, Tag, Eye, DoorOpen, Accessibility, Bath, Droplets, Sofa, ArrowUp, ArrowDown, Footprints, type LucideIcon } from 'lucide-react';
import type { SampleCabin, CheckedCabin } from '@/lib/cabin-directory';
import { isNotApplicable, cabinCategoryLabel } from '@/lib/cabin-display';
import { guestReviewSummary, type CabinEntry } from '@/lib/cabin-reviews';
import { CabinPhotoHero } from '@/components/cabins/cabin-photo-hero';
import base from '@/app/meraviglia/cabins/10062/cabin.module.css';
import styles from './real-cabin-property.module.css';

const notes: readonly CabinEntry[] = [];
type Fact = { label: string; value: string; icon: LucideIcon };
function FactList({ facts, className, label }: { facts: readonly Fact[]; className: string; label: string }) {
  const applicable = facts.filter(fact => !isNotApplicable(fact.value));
  if (!applicable.length) return null;
  return <dl className={className} aria-label={label}>{applicable.map(({label, value, icon: Icon}) => <div key={label}><Icon aria-hidden="true" size={23} /><dt>{label}</dt><dd>{value || 'Unknown'}</dd></div>)}</dl>;
}

/** Real records only: no demo media, sample opinions or inferred amenities. */
export function RealCabinProperty({ cabin, checked }: { cabin: SampleCabin; checked: CheckedCabin | null }) {
  const ship = checked?.ship || 'MSC Meraviglia';
  const bedPosition = checked?.mainBedPosition || 'Unknown';
  const hasBeds = !!cabin.beds && !isNotApplicable(cabin.beds);
  const hasPosition = !isNotApplicable(bedPosition);
  const hasSleeping = hasBeds || hasPosition;
  const summary = guestReviewSummary(notes);
  const facts: Fact[] = [
    { label: 'MSC category', value: cabinCategoryLabel(cabin.code, cabin.category), icon: Tag },
    { label: 'Balcony', value: cabin.balcony, icon: Fence },
    { label: 'Obstructed view', value: checked?.obstructedDetails || cabin.obstructed, icon: Eye },
    { label: 'Connecting cabin', value: checked?.connectingDetails || cabin.connecting, icon: DoorOpen },
    { label: 'Accessible cabin', value: checked?.accessibleDetails || cabin.accessible, icon: Accessibility },
    { label: 'Bathroom', value: cabin.bathroom, icon: Bath },
    { label: 'Whirlpool', value: checked?.whirlpoolDetails || cabin.whirlpool, icon: Droplets },
  ];
  const overview: Fact[] = [
    { label: 'Recorded capacity', value: `${cabin.capacity} ${cabin.capacity === '1' ? 'person' : 'people'}`, icon: Users },
    { label: 'Deck', value: cabin.deck, icon: Layers3 },
    { label: 'Cabin type', value: cabin.type, icon: Fence },
    { label: 'Main bed position', value: bedPosition, icon: BedDouble },
  ];
  return <main id="cabin-content" className={`${base.page} ${styles.page}`}>
    <nav aria-label="Breadcrumb" className={base.breadcrumb}><Link href="/ships/msc-meraviglia/">MSC Meraviglia</Link><span aria-hidden="true">/</span><span aria-current="page">Cabin {cabin.number}</span></nav>
    <header className={styles.heading}><div><h1 className="font-headline">Cabin {cabin.number}</h1><p className={base.lede}>{isNotApplicable(cabin.type) ? 'Cabin' : `${cabin.type} cabin`} on {ship}</p>
      {checked?.label && !isNotApplicable(checked.label) && <p className={styles.small}>Cabin label: {checked.label}</p>}
    </div><a href="#guest-reviews" className={styles.reviewLink}>{summary.count} guest reviews</a></header>
    <CabinPhotoHero photos={[]} ship="msc-meraviglia" cabin={cabin.number} />
    <p className={styles.small}><strong>Private prototype.</strong> Supplied by Charlie’s spreadsheet; not independently verified.</p>
    <FactList facts={overview} className={styles.overview} label="Cabin overview" />
    <nav aria-label="Cabin sections" className={styles.jumpnav}><a href="#cabin-information">Cabin information</a>{hasSleeping && <a href="#sleeping">Sleeping</a>}<a href="#guest-reviews">Guest reviews</a><a href="#sources">Sources &amp; limitations</a></nav>
    <div className={styles.columns}><div>
      <section id="cabin-information" aria-labelledby="information-title" className={styles.details}><h2 id="information-title" className="font-headline">Cabin information</h2><p className={styles.small}>Supplied cabin facts, not guest feedback.</p><FactList facts={facts} className={styles.features} label="Supplied cabin features" /></section>
      {hasSleeping && <section id="sleeping" aria-labelledby="sleeping-title" className={styles.section}><h2 id="sleeping-title" className="font-headline">Sleeping arrangements</h2><div className={styles.sleeping} role="group" aria-label="Supplied sleeping configuration">
        {hasBeds && <div><Sofa aria-hidden="true" size={46} strokeWidth={1.3} /><h3>Recorded bed setup</h3><p>Recorded bed setup: {cabin.beds}.</p></div>}
        {hasPosition && <div><BedDouble aria-hidden="true" size={46} strokeWidth={1.3} /><h3>Main bed position</h3><p>Main bed position: {bedPosition}</p></div>}
      </div><p className={styles.small}>Supplied bed setup, not a guest review or floor plan. The exact arrangement still needs confirmation. No age guidance is being presented as verified policy.</p></section>}
      {checked?.advice && !isNotApplicable(checked.advice) && <section className={styles.advice} aria-labelledby="advice-title"><h2 id="advice-title" className="font-headline">Cruise Aboard Advice</h2><p className={styles.small}>Cruise Aboard note, not a guest review; supplied information remains unverified.</p><p className={styles.plainText}>{checked.advice}</p></section>}
      <div className={styles.supporting}>
        {checked?.configurationNotes && !isNotApplicable(checked.configurationNotes) && <details><summary>Configuration notes</summary><p className={styles.small}>Supplied cabin notes, not a guest review</p><p className={styles.plainText}>{checked.configurationNotes}</p></details>}
        <details><summary>Location &amp; unknowns</summary><p>Not yet confirmed. Missing information doesn’t mean “no”.</p><FactList facts={[
          {label: 'What’s directly above', value: 'Unknown', icon: ArrowUp}, {label: 'What’s directly below', value: 'Unknown', icon: ArrowDown}, {label: 'Distance to lifts and stairs', value: 'Unknown', icon: Footprints},
        ]} className={styles.features} label="Unconfirmed location details" /></details>
      </div>
    </div><aside aria-labelledby="enquiry-title" className={styles.enquiry}><Fence aria-hidden="true" size={30} strokeWidth={1.5} /><h2 id="enquiry-title" className="font-headline">Considering this cabin?</h2><p>Check the cabin details before booking.</p><dl><div><dt>Cabin</dt><dd>{cabin.number}</dd></div><div><dt>Ship</dt><dd>{ship}</dd></div><div><dt>Deck</dt><dd>{cabin.deck}</dd></div></dl><a className={styles.primaryAction} href="https://quote.cruiseaboard.co.uk/">Ask Charlie for a quote</a><p className={styles.small}>Opens our existing quote site. Recorded capacity isn’t a live availability check.</p><Link className={styles.compare} href="/meraviglia/cabins/">Compare cabins</Link></aside></div>
    <section id="guest-reviews" aria-labelledby="reviews-title" className={styles.review}><h2 id="reviews-title" className="font-headline">Guest reviews</h2>
      {summary.count === 0 ? <div className={styles.emptyReviews}><h3>No guest reviews yet</h3><p>No rating until genuine guest feedback is approved.</p></div>
        : summary.reviews.map(review => <article key={review.id} className={styles.reviewCard}><p className={styles.plainText}>{review.text}</p></article>)}
      <p className={styles.small}>{summary.count} genuine guest {summary.count === 1 ? 'review' : 'reviews'}. Nothing can be submitted or saved.</p>
    </section>
    <details id="sources" className={styles.sources}><summary>Photos, sources &amp; limitations</summary><p>No cabin photos or videos supplied. Only approved, permission-confirmed guest photos of this exact cabin can become the hero.</p><p>All supplied details need confirmation before publication. Recorded capacity isn’t a live availability check. No deck map or review collection is connected; nothing can be submitted or saved.</p></details>
  </main>;
}
