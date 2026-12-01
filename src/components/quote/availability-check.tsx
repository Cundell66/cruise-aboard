'use client';

import {useState} from 'react';
import {formatUKDate} from '@/lib/quote/uk-date';
import type {DiagnosticGradeRow, MeravigliaGradeAvailability} from '@/lib/quote/grade-availability';

type CheckResult = {
  connection: string;
  outcome: string;
  observedAt: string | null;
  target: {ship: string; port: string; date: string; nights: number};
  referenceOccupancy: {adults: number; children: number};
  providerOccupancyBasis: string;
  complete: boolean;
  mapping: MeravigliaGradeAvailability | null;
  occupancyNotes: {gradeCode: string; description: string; referenceSuitability: string; source: string; bookingCheckRequired: boolean};
};

export function diagnosticResultMessage(data: Pick<CheckResult, 'connection' | 'outcome' | 'mapping'>) {
  if (data.mapping) return 'Diagnostic returned. Current stock remains unverified.';
  if (data.connection === 'not_configured') return 'Provider check is not configured. No availability verified.';
  if (data.outcome === 'not_found' || data.outcome === 'no_match') return 'No matching sailing returned. Availability remains unknown.';
  return 'Provider check unavailable. No availability verified.';
}

function ukTimestamp(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Unknown';
  return new Intl.DateTimeFormat('en-GB', {dateStyle: 'short', timeStyle: 'long', timeZone: 'Europe/London'}).format(new Date(value));
}
function Rows({rows}: {rows: readonly DiagnosticGradeRow[]}) {
  return <ul className="space-y-2">{rows.map((row, index) => <li key={index} className="rounded border border-border bg-white p-3 text-neutral-900 break-words">
    <strong>{row.gradeCode}</strong>{row.gradeName ? ` — ${row.gradeName}` : ''}
    <div>Raw status: {row.availabilityRaw ?? 'unknown'}</div>
    <div>Fare offer {row.fareSetIndex + 1}: {row.fareSetName || 'Unnamed'}</div>
  </li>)}</ul>;
}
export function AvailabilityCheck() {
  const [result, setResult] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('No check requested.');
  async function check() {
    setBusy(true); setResult(null); setMessage('Checking diagnostic sample…');
    try {
      const response = await fetch('/api/quote/provider-grade-check/', {method: 'GET', cache: 'no-store'});
      if (!response.ok) throw new Error('Check unavailable');
      const data: CheckResult = await response.json();
      setResult(data);
      setMessage(diagnosticResultMessage(data));
    } catch {
      setMessage('Provider check unavailable. No availability verified.');
    } finally { setBusy(false); }
  }
  const mapping = result?.mapping;
  return <section className="mx-auto max-w-5xl space-y-6 px-4 py-12 text-foreground" aria-labelledby="availability-title">
    <header className="space-y-3"><p className="font-semibold text-primary">Diagnostic only · development preview</p>
      <h1 id="availability-title" className="text-3xl font-semibold">Meraviglia availability check</h1>
      <p>Current stock unverified. This diagnostic is not a booking guarantee and does not change your quote preferences.</p>
      <p>Observed available does not mean bookable for your party. A closed fare offer does not establish global unavailability. Missing grades remain unknown.</p>
    </header>
    <button type="button" disabled={busy} onClick={check} className="rounded-md bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">{busy ? 'Checking…' : 'Check Meraviglia sample'}</button>
    <p role="status" aria-live="polite">{message}</p>
    {result && <div className="rounded-lg border border-border bg-card p-5 space-y-2">
      <p>Observed (UK): {ukTimestamp(result.observedAt)}</p>
      <p>Freshness: {mapping?.freshness ?? 'unknown'}</p>
      <p>Complete: {result.complete ? 'yes' : 'no'} · Current stock verified: no</p>
      <p>Target: {result.target.ship} · {result.target.port} · {formatUKDate(result.target.date)} · {result.target.nights} nights</p>
      <p>Reference occupancy: {result.referenceOccupancy.adults} adults, {result.referenceOccupancy.children} children</p>
      <p>Provider occupancy basis: {result.providerOccupancyBasis} · Occupancy suitability: unknown</p>
    </div>}
    {mapping && <>
      <aside className="rounded-lg border border-border bg-card p-5 space-y-2" aria-label="Studio occupancy explanation">
        <h2 className="text-xl font-semibold">IS · Studio Interior</h2>
        <p>Studio Interior is single-use accommodation. It is not suitable for the two-adult reference party. This is an occupancy restriction, not a stock conclusion. Booking checks are still required.</p>
        <a className="underline" href="https://www.msccruises.ca/plan-a-cruise/ships/msc-meraviglia" target="_blank" rel="noreferrer">Source: MSC Meraviglia accommodation</a>
      </aside>
      {mapping.sailings.map((sailing, index) => <section key={`${sailing.ref}-${index}`} className="space-y-4 rounded-lg border border-border bg-card p-5" aria-labelledby={`sailing-${index}`}>
        <h2 id={`sailing-${index}`} className="text-xl font-semibold break-words">Sailing reference: {sailing.ref}</h2>
        <p>{sailing.ship} · {sailing.startPort} · {formatUKDate(sailing.startDate)} · {sailing.nights} nights · Target match: {sailing.matchesTarget ? 'yes' : 'no'}</p>
        {sailing.groups.map(group => <section key={`${group.category}-${group.preference}`} className="space-y-2 border-t border-border pt-4">
          <h3 className="font-semibold">{group.category} / {group.preference}</h3>
          <p>Codes: {group.gradeCodes.join(', ') || 'none mapped'} · Observed: {group.observedAvailability} · Stock: unknown</p>
          <p>Mapping basis: {group.mappingBasis}</p>
          {group.rows.length ? <Rows rows={group.rows} /> : <p>No mapped rows. Preference remains selectable.</p>}
        </section>)}
        <section className="space-y-2 border-t border-border pt-4"><h3 className="font-semibold">Unmapped provider rows</h3>{sailing.unmappedRows.length ? <Rows rows={sailing.unmappedRows} /> : <p>No unmapped rows.</p>}</section>
      </section>)}
    </>}
  </section>;
}
