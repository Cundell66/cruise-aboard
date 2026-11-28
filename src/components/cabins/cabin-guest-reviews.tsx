import { guestReviewSummary, type CabinEntry } from '@/lib/cabin-reviews';
import styles from '@/app/meraviglia/cabins/10062/cabin.module.css';
export function CabinGuestReviews({ entries }: { entries: readonly CabinEntry[] }) {
  const { count, reviews } = guestReviewSummary(entries);
  return <section id="guest-reviews" aria-labelledby="reviews-title" className={styles.reviews}>
    <h2 id="reviews-title" className="font-headline">Guest reviews</h2>
    {count === 0 ? <div className={styles.emptyReviews}><h3>No guest reviews yet</h3><p>No rating until genuine guest feedback is approved.</p></div>
      : reviews.map(review => <article key={review.id} className={styles.guestEntry}><p>{review.text}</p></article>)}
    <details><summary>Design preview</summary>
      <section aria-label="Demonstration review layout" className={styles.demo}>
        <h3>Demonstration only</h3><p>Layout examples, not genuine guest reviews. Admin notes and demos never affect the count or create a rating.</p>
        {[1, 2].map(number => <article key={number} className={styles.demoEntry}>
          <h4>Guest contribution layout {number}</h4><dl>
            <div><dt>What worked well</dt><dd>Approved guest feedback would appear here.</dd></div>
            <div><dt>What could be better</dt><dd>Concerns stay with the individual contribution.</dd></div>
            <div><dt>Sailing details &amp; media</dt><dd>Only supplied details and permissioned media would be shown.</dd></div>
          </dl>
        </article>)}
      </section>
    </details>
  </section>;
}
