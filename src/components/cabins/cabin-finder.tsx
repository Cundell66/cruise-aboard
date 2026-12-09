'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { filterCabins, type SampleCabin, type CabinFilters } from '@/lib/cabin-directory';
import styles from '@/app/meraviglia/cabins/directory.module.css';
import { isNotApplicable } from '@/lib/cabin-display';
export function CabinFinder({ cabins }: { cabins: readonly SampleCabin[] }) {
  const params = useSearchParams(), pathname = usePathname();
  const keys = ['q','type','deck','capacity','connecting','accessible','bathroom','obstructed','whirlpool'] as const;
  const filters: CabinFilters = Object.fromEntries(keys.map(key => [key, params.get(key) || '']));
  const results = filterCabins(cabins, filters);
  function update(key: string, value: string) {
    // Native history updates synchronously and Next syncs useSearchParams.
    // Compose from the live URL, not a render snapshot awaiting navigation.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value); else next.delete(key);
    window.history.replaceState(null, '', pathname + (next.size ? '?' + next.toString() : ''));
  }
  const clear = () => window.history.replaceState(null, '', pathname);
  function select(key: Exclude<keyof CabinFilters, 'q'>, label: string, values: string[]) {
    return <label className={styles.field}>{label}<select aria-label={label} value={filters[key] || ''} onChange={event => update(key, event.target.value)}><option value="">Any</option>{values.map(value => <option key={value} value={value}>{value}</option>)}</select></label>;
  }
  const values = (key: keyof SampleCabin) => Array.from(new Set(cabins.map(c => c[key]).filter((value): value is string => typeof value === 'string' && !isNotApplicable(value)))).sort((a,b) => a.localeCompare(b, undefined, {numeric:true}));
  return <section aria-label="Cabin finder">
    <div className={styles.filters}>
      <label className={styles.search}>Cabin number<input type="search" inputMode="numeric" placeholder="Try 10062" value={filters.q || ''} onChange={event => update('q',event.target.value)} /></label>
      {select('type','Cabin type',values('type'))}{select('deck','Deck',values('deck'))}{select('capacity','Recorded capacity',values('capacity'))}
      <details className={styles.more}><summary>More filters</summary><div className={styles.extra}>
        {select('connecting','Connecting cabin',['Yes','No'])}{select('accessible','Accessible cabin',['Yes','No'])}{select('bathroom','Bathroom',values('bathroom'))}{select('obstructed','Obstructed view',values('obstructed'))}{select('whirlpool','Whirlpool',['Yes','No'])}
      </div><p>Filters use recorded details only. Missing information means unknown, not no.</p></details>
    </div>
    <div className={styles.resultsHeading}><p role="status" aria-live="polite"><strong>{results.length}</strong> of {cabins.length} preview records</p><button type="button" onClick={clear}>Clear all filters</button></div>
    {results.length === 0 ? <div className={styles.empty}><h2>No matching cabins</h2><p>Try another number or remove a filter. Only {cabins.length} preview records are included.</p><button type="button" onClick={clear}>Show all preview records</button></div> : <ul className={styles.grid}>{results.map(cabin => <li key={cabin.demonstration?'design-demo':cabin.number} data-cabin-number={cabin.demonstration?'design-demo':cabin.number}><article className={styles.card}>
      {!isNotApplicable(cabin.type) && <p className={styles.type}>{cabin.type}</p>}<h2 className="font-headline"><Link href={cabin.demonstration?'/meraviglia/cabins/design-demo/':'/meraviglia/cabins/'+cabin.number+'/'}>{cabin.demonstration?'Demo Cabin':'Cabin'} {cabin.number}</Link></h2>
      {!isNotApplicable(cabin.category) && <p className={styles.category}>{cabin.category}</p>}<dl className={styles.snapshot}><div><dt>Deck</dt><dd>{cabin.deck}</dd></div><div><dt>Recorded capacity</dt><dd>{cabin.capacity} {cabin.capacity==='1'?'person':'people'}</dd></div></dl><p className={styles.review}>{cabin.demonstration?'Demo — fictional details · 4/5 sample rating · 1 sample review (not genuine guest feedback)':'0 guest reviews'}</p>
    </article></li>)}</ul>}
  </section>;
}
