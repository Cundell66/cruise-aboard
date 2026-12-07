import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BedDouble, Layers3, Users, Fence, Images, Star, ShowerHead, DoorClosed, Sofa, ArrowUp, ArrowDown, Footprints, MapPin, Eye, Accessibility, Ruler } from 'lucide-react';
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
  { icon: ShowerHead, label: 'Bathroom', value: 'Shower' },
  { icon: DoorClosed, label: 'Connecting', value: 'No' },
  { icon: BedDouble, label: 'Bed by balcony', value: 'Main bed' },
  { icon: Sofa, label: 'Berths', value: 'Double/twin bed + double sofa bed' },
  { icon: ArrowUp, label: 'Above', value: 'Cabins' },
  { icon: ArrowDown, label: 'Below', value: 'Cabins' },
  { icon: Footprints, label: 'Lifts', value: 'Short walk' },
  { icon: MapPin, label: 'Position', value: 'Midship, port side' },
  { icon: Fence, label: 'Balcony', value: 'Glass-fronted' },
  { icon: Eye, label: 'View', value: 'Unobstructed' },
  { icon: Accessibility, label: 'Accessibility', value: 'Standard cabin' },
  { icon: Ruler, label: 'Approximate size', value: '17 m² + 4 m² balcony' },
];
const overview = [
  { icon: Users, label: 'Sleeps', value: '4 people' },
  { icon: Layers3, label: 'Deck', value: '10' },
  { icon: Fence, label: 'Cabin type', value: 'Balcony' },
  { icon: BedDouble, label: 'Bed by balcony', value: 'Main bed' },
];

export default function Cabin10064DemoPage() {
  if (!isCabinPrototypeEnabled(process.env.VERCEL_ENV, process.env.CABIN_PROTOTYPE)) notFound();
  return <main id="cabin-demo-content" className={`${base.page} ${styles.page}`}>
    <p className={styles.notice}>Demo cabin — fictional details and sample review. Photos are illustrative, not cabin 10064.</p>
    <nav aria-label="Breadcrumb" className={base.breadcrumb}><Link href="/meraviglia/cabins/10062/">Compare with cabin 10062</Link><span aria-hidden="true">/</span><span aria-current="page">Demo 10064</span></nav>
    <header className={styles.heading}>
      <div><h1 className="font-headline">Cabin 10064</h1><p className={base.lede}>MSC Meraviglia / Balcony cabin</p></div>
      <a href="#sample-review" className={styles.rating}><Star aria-hidden="true" size={20} /><span><strong>4/5 sample rating</strong><span>1 sample review</span></span></a>
    </header>
    <div className={styles.mosaic} role="group" aria-label="Illustrative cabin photos">
      {photos.photos.map((photo, index) => <figure key={photo.src}>
        {/* Licensed illustrative media only, never exact-cabin guest uploads. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.src} alt={photo.alt} width={1600} height={1200} loading={index === 0 ? 'eager' : 'lazy'} />
        <figcaption>{index === 0 ? 'MSC cabin / ship unverified' : 'MSC Opera / July 2022'}<span>Illustrative, not cabin 10064</span></figcaption>
      </figure>)}
    </div>
    <div className={styles.photoBar}><p>Two illustrative photos. Not this cabin.</p><a href="#photo-gallery"><Images aria-hidden="true" size={17} />View photos &amp; credits</a></div>
    <dl className={styles.overview} aria-label="Cabin overview">
      {overview.map(({ icon: Icon, label, value }) => <div key={label}><Icon aria-hidden="true" size={25} /><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <nav aria-label="Cabin sections" className={styles.jumpnav}><a href="#cabin-information">Cabin information</a><a href="#sleeping">Sleeping</a><a href="#sample-review">Sample review</a><a href="#photo-gallery">Photos &amp; credits</a></nav>
    <div className={styles.columns}>
      <div>
      <section id="cabin-information" aria-labelledby="facts-title" className={styles.details}>
        <h2 id="facts-title" className="font-headline">Cabin information</h2>
        <p className={styles.small}>Fictional cabin facts, not guest feedback.</p>
        <dl className={styles.features} aria-label="Fictional cabin features">{facts.map(({ icon: Icon, label, value }) => <div key={label}><Icon aria-hidden="true" size={23} /><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </section>
      <section id="sleeping" aria-labelledby="sleeping-title" className={styles.section}>
        <h2 id="sleeping-title" className="font-headline">Sleeping arrangements</h2>
        <div className={styles.sleeping} role="group" aria-label="Illustrative sleeping configuration">
          <div><BedDouble aria-hidden="true" size={46} strokeWidth={1.3} /><h3>Double or twin</h3><p>Main bed by the balcony</p></div>
          <div><Sofa aria-hidden="true" size={46} strokeWidth={1.3} /><h3>Double sofa bed</h3><p>Additional sleeping space</p></div>
        </div>
        <p className={styles.small}>Fictional configuration. Not a floor plan or a depiction of the photos.</p>
      </section>
      <section aria-labelledby="advice-title" className={styles.advice}><h2 id="advice-title" className="font-headline">Cruise Aboard example advice</h2><p>Check the sofa-bed arrangement and balcony layout before booking.</p><details><summary>Read the example agency note</summary><p>A useful option to compare if you want a balcony cabin sleeping four. This is demonstration advice, not a personal inspection.</p></details></section>
      </div>
      <aside aria-labelledby="enquiry-title" className={styles.enquiry}>
        <Fence aria-hidden="true" size={30} strokeWidth={1.5} />
        <h2 id="enquiry-title" className="font-headline">Considering a balcony cabin?</h2>
        <p>Check the real cabin before booking.</p>
        <dl><div><dt>Example cabin</dt><dd>10064</dd></div><div><dt>Ship</dt><dd>MSC Meraviglia</dd></div><div><dt>Location</dt><dd>Deck 10 / midship</dd></div></dl>
        <a className={styles.primaryAction} href="https://quote.cruiseaboard.co.uk">Ask Charlie for a quote</a>
        <p className={styles.small}>Opens our existing quote site. This fictional preview does not show prices or availability.</p>
        <Link className={styles.compare} href="/meraviglia/cabins/10062/">Compare cabin 10062</Link>
      </aside>
    </div>
      <section id="sample-review" aria-labelledby="review-title" className={styles.review}>
        <div className={styles.reviewHeading}><div><h2 id="review-title" className="font-headline">Guest review — sample</h2><p className={styles.small}>Fictional opinions, not customer feedback. 0 genuine guest reviews.</p></div></div>
        <div className={styles.reviewSummary}>
          <div className={styles.score}><Star aria-hidden="true" size={28} strokeWidth={1.5} /><strong>4/5 <span>sample score</span></strong><p>1 sample review</p></div>
          <div className={styles.categories}>{[['Comfort', 4], ['Storage', 4], ['Noise', 3], ['Balcony', 5]].map(([label, value]) => <div key={label} className={styles.category}><span>{label}</span><div role="meter" aria-label={`${label} — sample`} aria-valuemin={0} aria-valuemax={5} aria-valuenow={Number(value)} aria-valuetext={`${value} out of 5, sample`}><span style={{ width: `${Number(value) * 20}%` }} /></div><strong>{value}/5</strong></div>)}</div>
        </div>
        <article aria-labelledby="sample-review-heading" className={styles.reviewCard}>
          <div className={styles.reviewer}><Users aria-hidden="true" size={26} /><div><strong>Sample display name: Alex Example</strong><p>Fictional reviewer and sailing</p></div></div>
          <h3 id="sample-review-heading" className="font-headline">A comfortable base for a family cruise</h3>
          <p className={styles.byline}>Sailing details: May 2026, Mediterranean, 7 nights, 2 adults and 2 children.</p>
          <div className={styles.opinions}>
            <div><h4>What worked well</h4><p>A comfortable main bed by the balcony, enough storage once unpacked and lifts a convenient walk away. The balcony was somewhere to sit while the children settled.</p></div>
            <div><h4>What could be better</h4><p>Occasional corridor noise. The room felt tighter with the sofa bed open, making it awkward to walk past. A family of four would need to keep bags tidied away.</p></div>
          </div>
        </article>
        <p className={styles.small}>Fictional demonstration review. It is not a customer submission and contributes nothing to genuine review totals.</p>
      </section>
    {photos.photos.length > 0 && <details className={styles.gallery} id="photo-gallery"><summary>Cabin photos &amp; credits ({photos.photos.length} illustrative images)</summary>
      <p className={styles.small}>These are photographs of other cabins, not evidence for the dummy details above. Select a photo to open the full image.</p>
      <div className={styles.galleryGrid}>{photos.photos.map(photo => <figure key={photo.src}>
        <a href={photo.src} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photo.src} alt={photo.alt} width={1600} height={1200} loading="lazy" /></a>
        <figcaption>{photo.caption}<br />{photo.credit}<br /><a href={photo.sourceUrl}>Original source</a> · <a href={photo.licenceUrl}>{photo.licence}</a></figcaption>
      </figure>)}</div>
    </details>}
    <p className={styles.end}><Link href="/meraviglia/cabins/10062/">Compare with the no-review cabin 10062</Link>. Design preview only; no bookings, photo uploads or review submissions are connected.</p>
  </main>;
}
