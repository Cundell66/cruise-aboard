import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isCabinPrototypeEnabled } from '@/lib/cabin-reviews';
import photos from '@/data/cabin-demo-photos.json';
import base from '../10062/cabin.module.css';
import styles from './demo.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Demo cabin 10064 | Cruise Aboard design preview',
  description: 'Fictional cabin details and a sample review, with clearly identified illustrative photos. Private design comparison only.',
  robots: { index: false, follow: false },
};

// Deliberately fictional fixture, never imported into real cabin or guest-review data.
const facts = [
  ['Bathroom', 'Shower'], ['Connecting', 'No'],
  ['Bed by balcony', 'Main bed'], ['Berths', 'Double/twin bed + double sofa bed'],
  ['Above', 'Cabins'], ['Below', 'Cabins'],
  ['Lifts', 'Short walk'], ['Position', 'Midship, port side'],
  ['Balcony', 'Glass-fronted'], ['View', 'Unobstructed'],
  ['Accessibility', 'Standard cabin'], ['Approximate size', '17 m² + 4 m² balcony'],
];

export default function Cabin10064DemoPage() {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  const hero = photos.photos[0];
  return <main id="cabin-demo-content" className={`${base.page} ${styles.page}`}>
    <p className={styles.notice}>Demo cabin — fictional details and sample review. Photos are illustrative, not cabin 10064.</p>
    <nav aria-label="Breadcrumb" className={base.breadcrumb}><Link href="/meraviglia/cabins/10062/">Compare with cabin 10062</Link><span aria-hidden="true">/</span><span aria-current="page">Demo 10064</span></nav>
    <header className={styles.heading}>
      <div><h1 className="font-headline">Cabin 10064</h1><p className={base.lede}>MSC Meraviglia · Balcony cabin</p></div>
      <a href="#sample-review" className={styles.rating}><strong>4/5 sample rating</strong><span>1 sample review</span></a>
    </header>
    <div className={styles.overview}>
      {hero ? <figure className={styles.hero}>
        {/* Licensed illustrative media, intentionally separate from exact-cabin guest uploads. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={hero.src} alt={hero.alt} width={1600} height={1204} loading="eager" />
        <figcaption>{hero.caption} <a href="#demo-photo-credits">Photo credits</a></figcaption>
      </figure> : <p>Photos pending</p>}
      <section aria-labelledby="snapshot-title" className={styles.snapshot}>
        <h2 id="snapshot-title" className="font-headline">At a glance</h2>
        <dl className={base.snapshot}><div><dt>Cabin type</dt><dd>Balcony</dd></div><div><dt>Deck</dt><dd>10</dd></div><div><dt>Sleeps</dt><dd>4 people</dd></div></dl>
        <p className={styles.highlight}>Main bed by the balcony</p>
        <p className={styles.small}>All details are dummy values for this design comparison.</p>
        <a href="#sample-review" className={base.reviewLink}>Read the sample review</a>
      </section>
    </div>
    <div className={styles.columns}>
      <section aria-labelledby="facts-title" className={styles.details}>
        <h2 id="facts-title" className="font-headline">Cabin information</h2>
        <p className={styles.small}>Example agency information, separate from guest feedback.</p>
        <dl className={base.facts}>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <details><summary>Example agency note</summary><p>A useful option to compare if you want a balcony cabin sleeping four. Check the exact sofa-bed arrangement and balcony layout before booking. This is demonstration advice, not a personal inspection.</p></details>
      </section>
      <section id="sample-review" aria-labelledby="review-title" className={styles.review}>
        <div className={styles.reviewHeading}><h2 id="review-title" className="font-headline">Guest review — sample</h2><span className={styles.score}>4/5 <span>demo</span></span></div>
        <h3 className="font-headline">A comfortable base for a family cruise</h3>
        <p className={styles.byline}><strong>Sample display name: Alex Example</strong><br />Sailing details: May 2026, Mediterranean, 7 nights, 2 adults and 2 children. Fictional sailing and reviewer.</p>
        <p>We liked having the bed near the balcony and being able to step outside in the morning. There was enough storage once we unpacked, although the room felt tighter with the sofa bed open.</p>
        <h3>What worked well</h3><p>The balcony gave us somewhere to sit while the children settled. The lifts were a convenient walk away, and the main bed was comfortable.</p>
        <h3>What could be better</h3><p>We heard occasional corridor noise, and moving past the open sofa bed was awkward. A family of four would need to keep bags tidied away.</p>
        <details><summary>Sample category scores</summary><dl className={base.facts}>{[['Comfort', '4/5'], ['Storage', '4/5'], ['Noise', '3/5'], ['Balcony', '5/5']].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value} — sample</dd></div>)}</dl></details>
        <p className={styles.small}>Fictional demonstration review. It is not a customer submission and contributes nothing to genuine review totals.</p>
      </section>
    </div>
    {photos.photos.length > 0 && <details className={styles.gallery} id="demo-photo-credits"><summary>Cabin photos &amp; credits ({photos.photos.length} illustrative images)</summary>
      <p className={styles.small}>These are photographs of other cabins, not evidence for the dummy details above. Select a photo to open the full image.</p>
      <div className={styles.galleryGrid}>{photos.photos.map(photo => <figure key={photo.src}>
        <a href={photo.src} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo.src} alt={photo.alt} width={1600} height={1200} loading="lazy" /></a>
        <figcaption>{photo.caption}<br />{photo.credit}<br /><a href={photo.sourceUrl}>Original source</a> · <a href={photo.licenceUrl}>{photo.licence}</a></figcaption>
      </figure>)}</div>
    </details>}
    <p className={styles.end}><Link href="/meraviglia/cabins/10062/">Compare with the no-review cabin 10062</Link>. Design preview only; no bookings, photo uploads or review submissions are connected.</p>
  </main>;
}
