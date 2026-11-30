"use client";

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { formatUKDate, parseUKDate } from '@/lib/quote/uk-date';
import { CABIN_CONFIG, SHIPS } from '@/lib/quote/cabin-config';
import { initialQuote, drinksPackageFor, newCabin, validateStep, membershipErrors, saveMembership, resizeGuests, reconcileAvailability, type Cabin, type Membership, type QuotePayload, type Availability } from '@/lib/quote/form-model';

type Sailing = { id: string; date: string; departurePort: string; nights: number | null; itinerary: string; availability: Availability; gradeAvailability: Availability };
type Feed = { ship: string; ports: string[]; sailings: Sailing[]; complete: boolean; availabilityNotice?: string };
const control = 'w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';
function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) { return <div className="min-w-0 space-y-2 [&_input]:bg-white [&_select]:bg-white [&_textarea]:bg-white"><Label htmlFor={id}>{label}</Label>{children}</div>; }
const emptyMember = (): Membership => ({ firstName: '', lastName: '', dob: '', clubNumber: '' });

export function QuoteForm() {
  const [form, setForm] = useState<QuotePayload>(initialQuote);
  const [rangeText, setRangeText] = useState({ dateFrom: '', dateTo: '' });
  const [step, setStep] = useState(1);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState('');
  const [memberCabin, setMemberCabin] = useState<string | null>(null);
  const [member, setMember] = useState<Membership>(emptyMember);
  const [memberError, setMemberError] = useState('');
  const generation = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const patch = (changes: Partial<QuotePayload>) => setForm(f => ({ ...f, ...changes }));
  const updateCabin = (id: string, update: (c: Cabin) => Cabin) => setForm(f => ({ ...f, cabinRequirements: f.cabinRequirements.map(c => c.id === id ? update(c) : c) }));
  useEffect(() => {
    const request = ++generation.current;
    const abort = new AbortController();
    setFeed(null); setFeedError('');
    if (!form.ship) { setLoading(false); return () => abort.abort(); }
    setLoading(true);
    fetch(`/api/quote/cruises?ship=${encodeURIComponent(form.ship)}`, { signal: abort.signal })
      .then(async r => { if (!r.ok) throw new Error('Sailings could not be loaded. Please try again.'); return r.json() as Promise<Feed>; })
      .then(data => { if (!abort.signal.aborted && request === generation.current) { if (data.ship !== form.ship) throw new Error('Unexpected ship response. Please retry.'); setFeed(data); } })
      .catch(e => { if (!abort.signal.aborted && request === generation.current) setFeedError(e instanceof Error ? e.message : 'Sailings unavailable.'); })
      .finally(() => { if (!abort.signal.aborted && request === generation.current) setLoading(false); });
    return () => abort.abort();
  }, [form.ship]);
  const sailing = form.dateSelectionMode === 'specific' ? feed?.sailings.find(s => s.id === form.sailingId && s.departurePort === form.departurePort) : undefined;
  function resetSailing(changes: Partial<QuotePayload>) {
    setRangeText({ dateFrom: '', dateTo: '' });
    setForm(f => ({ ...f, ...changes, sailingId: '', departureDate: '', dateFrom: '', dateTo: '', cabinRequirements: f.cabinRequirements.map(c => ({ ...c, cabinType: '', cabinGrades: [] })) }));
    setErrors([]);
  }
  function chooseSailing(id: string) {
    const selected = feed?.sailings.find(s => s.id === id && s.departurePort === form.departurePort);
    setForm(f => ({ ...f, sailingId: selected?.id || '', departureDate: selected?.date || '', cabinRequirements: f.cabinRequirements.map(c => reconcileAvailability(c, selected?.availability, selected?.gradeAvailability)) }));
  }
  async function advance() {
    const problems = validateStep(form, step);
    if (step === 1 && form.dateSelectionMode === 'range' && (!parseUKDate(rangeText.dateFrom) || !parseUKDate(rangeText.dateTo))) problems.push('Enter valid departure dates in DD/MM/YYYY format.');
    if (step === 1 && form.dateSelectionMode === 'specific' && !sailing) problems.push('Select a sailing from the current ship and port.');
    setErrors(problems);
    if (problems.length) return;
    if (step < 3) { setStep(s => s + 1); setTimeout(() => heading.current?.focus(), 0); return; }
    const all = [1, 2, 3].flatMap(s => validateStep(form, s));
    if (all.length) { setErrors(all); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/quote/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok || result.preview !== true) throw new Error('Preview could not be confirmed. No enquiry has been sent.');
      setReceipt('Preview checked. Nothing was sent or stored. No enquiry has been sent.');
    } catch (error) { setErrors([error instanceof Error ? error.message : 'Preview unavailable. No enquiry has been sent.']); }
    finally { setBusy(false); }
  }
  const steps = ['Cruise details', 'Cabins & drinks', 'Contact & consent'];
  return <section className="mx-auto w-full max-w-3xl px-4 py-10 text-foreground sm:py-14">
    <h1 className="mb-3 text-3xl font-semibold sm:text-4xl">Your cruise quote</h1>
    <p className="mb-8 rounded-md border border-primary/30 bg-accent p-4 text-sm"><strong>Development preview.</strong> Nothing will be sent or stored. Please use test details only.</p>
    <ol aria-label="Quote progress" className="mb-8 grid grid-cols-3 gap-2 border-b pb-5 text-sm">{steps.map((title, i) => <li key={title} aria-current={step === i + 1 ? 'step' : undefined} className={step === i + 1 ? 'font-semibold text-primary' : 'text-muted-foreground'}><span className="block text-lg">{i + 1}</span>{title}</li>)}</ol>
    {receipt ? <div role="status" className="space-y-3 rounded-lg border bg-card p-6"><h2 className="text-xl font-semibold">Preview complete</h2><p>{receipt}</p><Button type="button" onClick={() => { setReceipt(''); setForm(initialQuote()); setRangeText({ dateFrom: '', dateTo: '' }); setStep(1); }}>Start a new preview</Button></div> : <form noValidate onSubmit={e => { e.preventDefault(); void advance(); }} className="space-y-6" aria-busy={busy}>
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{steps[step - 1]}</h2>
      {errors.length > 0 && <div role="alert" className="rounded-md border border-destructive p-4"><p className="font-semibold">Please check these details</p><ul className="list-disc pl-5">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
      {step === 1 && <div className="space-y-5">
        <Field id="quote-ship" label="Ship"><select id="quote-ship" className={control} value={form.ship} onChange={e => resetSailing({ ship: e.target.value, departurePort: '' })}><option value="">Select a ship</option>{SHIPS.map(s => <option key={s}>{s}</option>)}<option disabled value="MSC World Atlantic">MSC World Atlantic — Cabin preferences need Charlie’s advice</option></select></Field>
        <p className="text-sm text-muted-foreground">MSC World Atlantic cabin preferences need Charlie’s advice. Please contact Cruise Aboard directly for this ship; no grades are assumed.</p>
        <Field id="quote-port" label="Departure port"><select id="quote-port" className={control} value={form.departurePort} disabled={!feed || loading} onChange={e => resetSailing({ departurePort: e.target.value })}><option value="">Select a departure port</option>{feed?.ports.map(p => <option key={p}>{p}</option>)}</select></Field>
        {loading && <p role="status">Loading sailings…</p>}
        {feedError && <p role="alert">{feedError} <Button type="button" variant="outline" onClick={() => { const ship = form.ship; patch({ ship: '' }); setTimeout(() => patch({ ship }), 0); }}>Retry</Button></p>}
        {feed && !feed.complete && <p role="status" className="rounded-md border p-3">Only part of the sailing calendar is available. This is not a complete list; please try again later.</p>}
        {feed && feed.sailings.length === 0 && <p>No sailings were returned for this ship. Try another ship or use flexible dates once a departure port is available.</p>}
        <p id="quote-date-format" className="text-sm text-muted-foreground">Dates use DD/MM/YYYY.</p>
        <fieldset className="space-y-3"><legend className="mb-2 font-medium">Travel dates</legend><div className="flex flex-wrap gap-5">{(['specific', 'range'] as const).map(mode => <label key={mode} className="flex items-center gap-2"><input type="radio" name="date-mode" className="focus-visible:ring-2 focus-visible:ring-primary" checked={form.dateSelectionMode === mode} onChange={() => { setForm(f => ({ ...f, dateSelectionMode: mode, cabinRequirements: f.cabinRequirements.map(c => ({ ...c, cabinType: '', cabinGrades: [] })) })); setErrors([]); }} />{mode === 'specific' ? 'Specific sailing' : 'Flexible dates'}</label>)}</div></fieldset>
        {form.dateSelectionMode === 'specific' ? <Field id="quote-sailing" label="Available sailing"><select id="quote-sailing" className={control} disabled={!form.departurePort || loading} value={form.sailingId} onChange={e => chooseSailing(e.target.value)}><option value="">Select a sailing</option>{feed?.sailings.filter(s => s.departurePort === form.departurePort).map(s => <option key={s.id} value={s.id}>{formatUKDate(s.date)}{s.nights ? ` — ${s.nights} nights` : ''}{s.itinerary ? ` — ${s.itinerary}` : ''}</option>)}</select></Field> : <div className="grid gap-4 sm:grid-cols-2"><Field id="quote-from" label="Earliest departure"><Input id="quote-from" type="text" inputMode="numeric" maxLength={10} placeholder="DD/MM/YYYY" aria-describedby="quote-date-format" value={rangeText.dateFrom} onChange={e => { const text = e.target.value; setRangeText(r => ({ ...r, dateFrom: text })); patch({ dateFrom: parseUKDate(text) || '' }); }} /></Field><Field id="quote-to" label="Latest departure"><Input id="quote-to" type="text" inputMode="numeric" maxLength={10} placeholder="DD/MM/YYYY" aria-describedby="quote-date-format" value={rangeText.dateTo} onChange={e => { const text = e.target.value; setRangeText(r => ({ ...r, dateTo: text })); patch({ dateTo: parseUKDate(text) || '' }); }} /></Field></div>}
      </div>}
      {step === 2 && <div className="space-y-6">
        <p className="text-sm text-muted-foreground">{feed?.availabilityNotice || 'Cabin availability needs a trade check. Unknown availability does not mean sold out.'}</p>
        {form.cabinRequirements.map((c, index) => <fieldset key={c.id} className="min-w-0 space-y-5 rounded-lg border p-4 sm:p-6"><legend className="px-2 text-lg font-semibold">Cabin {index + 1}</legend>
          {form.cabinRequirements.length > 1 && <Button type="button" variant="outline" onClick={() => setForm(f => ({ ...f, cabinRequirements: f.cabinRequirements.filter(x => x.id !== c.id) }))}>Remove cabin {index + 1}</Button>}
          <div className="grid gap-4 sm:grid-cols-2">{(['Adults', 'Children'] as const).map(label => { const adult = label === 'Adults'; return <Field key={label} id={`${c.id}-${label}`} label={`Number of ${label.toLowerCase()}`}><select id={`${c.id}-${label}`} className={control} value={adult ? c.numberOfAdults : c.numberOfChildren} onChange={e => updateCabin(c.id, current => resizeGuests(current, adult ? +e.target.value : current.numberOfAdults, adult ? current.numberOfChildren : +e.target.value))}>{Array.from({ length: 6 }, (_, i) => adult ? i + 1 : i).map(n => <option key={n}>{n}</option>)}</select></Field>; })}</div>
          <Field id={`${c.id}-type`} label="Cabin type"><select id={`${c.id}-type`} className={control} value={c.cabinType} onChange={e => updateCabin(c.id, current => ({ ...current, cabinType: e.target.value, cabinGrades: [] }))}><option value="">Select a cabin type</option>{Object.keys(CABIN_CONFIG[form.ship] || {}).map(type => <option key={type} disabled={sailing?.availability?.[type] === 'sold_out'} value={type}>{type}{sailing?.availability?.[type] === 'sold_out' ? ' — Sold out' : sailing?.availability?.[type] !== 'available' ? ' — Availability to be checked' : ''}</option>)}</select></Field>
          {c.cabinType && <fieldset className="space-y-3"><legend className="mb-2 font-medium">Cabin grades (choose up to two)</legend>{CABIN_CONFIG[form.ship]?.[c.cabinType]?.map(grade => { const sold = sailing?.gradeAvailability?.[grade] === 'sold_out'; return <label key={grade} className="flex items-start gap-3"><input type="checkbox" className="mt-1 focus-visible:ring-2 focus-visible:ring-primary" checked={c.cabinGrades.includes(grade)} disabled={sold || (!c.cabinGrades.includes(grade) && c.cabinGrades.length >= 2)} onChange={() => updateCabin(c.id, current => ({ ...current, cabinGrades: current.cabinGrades.includes(grade) ? current.cabinGrades.filter(g => g !== grade) : [...current.cabinGrades, grade].slice(0, 2) }))} /><span>{grade}{sold ? ' — Sold out' : sailing?.gradeAvailability?.[grade] !== 'available' ? ' — Availability to be checked' : ''}</span></label>; })}</fieldset>}
          <p className="text-sm font-medium">Sailed with MSC before and a Voyagers Club member? Add your details below so I can check the best pricing available for you.</p>
          <div className="flex flex-wrap gap-2"><Button type="button" className="bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => { setMemberCabin(c.id); setMember(c.voyagerClubDetails ? { ...c.voyagerClubDetails } : emptyMember()); setMemberError(''); }}>{c.voyagerClubDetails ? 'Edit Voyager Club details' : 'Add Voyager Club details'}</Button>{c.voyagerClubDetails && <Button type="button" variant="ghost" onClick={() => updateCabin(c.id, current => ({ ...current, voyagerClubDetails: null }))}>Remove Voyager details</Button>}</div>
          <p className="text-sm text-muted-foreground">{c.voyagerClubDetails ? 'Voyager details added. Membership and any discount still need to be checked.' : 'You can request a quote without Voyager Club details. No membership or discount is assumed.'}</p>
          <div className="grid gap-4 sm:grid-cols-2">{c.guestDOBs.map((dob, guest) => <Field key={guest} id={`${c.id}-dob-${guest}`} label={`${guest < c.numberOfAdults ? `Adult ${guest + 1}` : `Child ${guest - c.numberOfAdults + 1}`} date of birth (DD/MM/YYYY)`}><Input id={`${c.id}-dob-${guest}`} autoComplete="off" inputMode="numeric" maxLength={10} placeholder="DD/MM/YYYY" value={dob} onChange={e => updateCabin(c.id, current => ({ ...current, guestDOBs: current.guestDOBs.map((d, i) => i === guest ? e.target.value : d) }))} /></Field>)}</div>
        </fieldset>)}
        <Button type="button" variant="outline" disabled={form.cabinRequirements.length >= 10} onClick={() => setForm(f => ({ ...f, cabinRequirements: [...f.cabinRequirements, newCabin(crypto.randomUUID())] }))}>Add another cabin</Button>
        <label className="flex items-start gap-3 border-t pt-5"><input type="checkbox" role="switch" aria-checked={form.addDrinks} className="mt-1 focus-visible:ring-2 focus-visible:ring-primary" checked={form.addDrinks} onChange={e => patch({ addDrinks: e.target.checked })} /><span><strong>Add drinks to my quote</strong><span className="block text-sm text-muted-foreground">{drinksPackageFor(form)}. Package eligibility and cost will be checked.</span></span></label>
      </div>}
      {step === 3 && <div className="space-y-5">
        <Field id="quote-name" label="Full name"><Input id="quote-name" autoComplete="name" value={form.fullName} maxLength={200} onChange={e => patch({ fullName: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field id="quote-phone" label="Phone number"><Input id="quote-phone" type="tel" autoComplete="tel" maxLength={50} value={form.phoneNumber} onChange={e => patch({ phoneNumber: e.target.value })} /></Field><Field id="quote-email" label="Email address"><Input id="quote-email" type="email" autoComplete="email" maxLength={254} value={form.emailAddress} onChange={e => patch({ emailAddress: e.target.value })} /></Field></div>
        <Field id="quote-notes" label="Additional comments (optional)"><Textarea id="quote-notes" maxLength={5000} value={form.additionalComments} onChange={e => patch({ additionalComments: e.target.value })} /></Field>
        <fieldset><legend className="mb-3 font-medium">Preferred contact method</legend><div className="flex gap-6">{(['Email', 'Phone'] as const).map(method => <label key={method} className="flex items-center gap-2"><input type="radio" name="contact-method" className="focus-visible:ring-2 focus-visible:ring-primary" checked={form.contactMethod === method} onChange={() => patch({ contactMethod: method })} />{method}</label>)}</div></fieldset>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 focus-visible:ring-2 focus-visible:ring-primary" checked={form.consentToContact} onChange={e => patch({ consentToContact: e.target.checked })} /><span>I agree to be contacted about this cruise quote. This does not sign me up to marketing emails.</span></label>
        <p className="text-sm text-muted-foreground">Preview only: this checks your entries, not cruise availability. No enquiry will be sent.</p>
      </div>}
      <div className="flex flex-wrap justify-between gap-3 border-t pt-6"><Button type="button" variant="outline" disabled={step === 1 || busy} onClick={() => { setStep(s => s - 1); setErrors([]); }}>Back</Button><Button type="submit" disabled={busy || (step === 1 && loading)}>{busy ? 'Checking preview…' : step === 3 ? 'Check preview — do not send' : 'Continue'}</Button></div>
    </form>}
    <Dialog open={memberCabin !== null} onOpenChange={open => { if (!open) setMemberCabin(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>MSC Voyagers Club</DialogTitle><DialogDescription>Enter your Voyager Club details below so membership and any available discounts can be checked.</DialogDescription></DialogHeader>
      <p className="text-sm"><strong>Important:</strong> Add one member’s details for each cabin where you would like Charlie to check membership benefits. No discount is assumed or guaranteed; eligibility and current terms must be checked.</p>
      <p className="text-sm">Not a member yet? <a className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" href="https://www.msccruises.co.uk/en-gb/Manage-Booking/Voyagers-Club.aspx" target="_blank" rel="noopener noreferrer">Sign up for MSC Voyager Club (opens a new tab)</a></p>
      <p className="text-sm">If you’re unsure if you’re a member, enter your details below and we can check for you. Nothing is checked or sent in this preview.</p>
      {memberError && <p role="alert">{memberError}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{(['firstName', 'lastName'] as const).map(key => <Field key={key} id={`voyager-${key}`} label={key === 'firstName' ? 'First name *' : 'Last name *'}><Input id={`voyager-${key}`} maxLength={100} value={member[key]} autoComplete="off" onChange={e => setMember(m => ({ ...m, [key]: e.target.value }))} /></Field>)}</div>
      <Field id="voyager-dob" label="Date of birth (DD/MM/YYYY) *"><Input id="voyager-dob" autoComplete="off" inputMode="numeric" maxLength={10} placeholder="DD/MM/YYYY" value={member.dob} onChange={e => setMember(m => ({ ...m, dob: e.target.value }))} /></Field><p className="text-sm text-muted-foreground">This will auto-populate Adult 1’s date of birth.</p>
      <Field id="voyager-number" label="Voyager Club number (optional)"><Input id="voyager-number" maxLength={100} autoComplete="off" value={member.clubNumber} onChange={e => setMember(m => ({ ...m, clubNumber: e.target.value }))} /></Field>
      <Button type="button" onClick={() => { const problems = membershipErrors(member); if (problems.length) { setMemberError(problems.join(' ')); return; } if (memberCabin) updateCabin(memberCabin, current => saveMembership(current, member)); setMemberCabin(null); }}>Save details</Button>
    </DialogContent></Dialog>
  </section>;
}
export default QuoteForm;
