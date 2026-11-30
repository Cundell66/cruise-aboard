import { CABIN_CONFIG } from './cabin-config';
import { z } from 'zod';
export type Membership = { firstName: string; lastName: string; dob: string; clubNumber: string };
export type Cabin = { id: string; numberOfAdults: number; numberOfChildren: number; guestDOBs: string[]; cabinType: string; cabinGrades: string[]; voyagerClubDetails: Membership | null };
export type QuotePayload = { ship: string; departurePort: string; dateSelectionMode: 'specific' | 'range'; sailingId: string; departureDate: string; dateFrom: string; dateTo: string; cabinRequirements: Cabin[]; addDrinks: boolean; fullName: string; phoneNumber: string; emailAddress: string; additionalComments: string; consentToContact: boolean; contactMethod: '' | 'Email' | 'Phone' };
export const newCabin = (id: string): Cabin => ({ id, numberOfAdults: 2, numberOfChildren: 0, guestDOBs: ['', ''], cabinType: '', cabinGrades: [], voyagerClubDetails: null });
export const initialQuote = (): QuotePayload => ({ ship: '', departurePort: '', dateSelectionMode: 'specific', sailingId: '', departureDate: '', dateFrom: '', dateTo: '', cabinRequirements: [newCabin('1')], addDrinks: false, fullName: '', phoneNumber: '', emailAddress: '', additionalComments: '', consentToContact: false, contactMethod: '' });
export const drinksPackageFor = (form: QuotePayload): string => !form.addDrinks ? 'No Drinks Package' : form.cabinRequirements.some(c => c.numberOfChildren > 0) ? 'Premium Extra & Minors Drinks Packages' : 'Premium Extra Drinks Package';
export function validateStep(form: QuotePayload, step: number): string[] {
  const errors: string[] = [];
  if (step === 1) {
    if (!form.ship) errors.push('Select a ship.');
    else if (!CABIN_CONFIG[form.ship]) errors.push('Cabin preferences for this ship need Charlie’s advice. Please contact Cruise Aboard for help; no cabin grades are assumed.');
    if (!form.departurePort) errors.push('Select a departure port.');
    const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
    if (form.dateSelectionMode === 'specific' && (!form.sailingId || !validDate(form.departureDate))) errors.push('Select an available sailing.');
    if (form.dateSelectionMode === 'range' && (!validDate(form.dateFrom) || !validDate(form.dateTo) || form.dateFrom > form.dateTo)) errors.push('Enter a valid date range in order.');
  }
  if (step === 2) {
    if (!form.cabinRequirements.length) errors.push('Add at least one cabin.');
    form.cabinRequirements.forEach((c, i) => {
      const grades = CABIN_CONFIG[form.ship]?.[c.cabinType];
      if (!grades || !c.cabinGrades.length || c.cabinGrades.length > 2 || c.cabinGrades.some(g => !grades.includes(g))) errors.push(`Cabin ${i + 1}: select a cabin type and up to two grades.`);
      if (!Number.isInteger(c.numberOfAdults) || c.numberOfAdults < 1 || c.numberOfAdults > 6 || !Number.isInteger(c.numberOfChildren) || c.numberOfChildren < 0 || c.numberOfChildren > 5 || c.guestDOBs.length !== c.numberOfAdults + c.numberOfChildren || c.guestDOBs.some(d => !validDOB(d))) errors.push(`Cabin ${i + 1}: enter guest counts and valid dates of birth for every guest.`);
      if (c.voyagerClubDetails) errors.push(...membershipErrors(c.voyagerClubDetails).map(message => `Cabin ${i + 1}: ${message}`));
    });
  }
  if (step === 3) {
    for (const [value, limit, label] of [[form.fullName, 200, 'Full name'], [form.phoneNumber, 50, 'Phone number'], [form.emailAddress, 254, 'Email address'], [form.additionalComments, 5000, 'Additional comments']] as const) {
      if (value.length > limit) errors.push(`${label}: use ${limit} characters or fewer.`);
    }
    if (!form.fullName.trim()) errors.push('Enter your full name.');
    if (form.phoneNumber.replace(/\D/g, '').length < 7) errors.push('Enter a valid phone number.');
    if (!z.string().email().safeParse(form.emailAddress).success) errors.push('Enter a valid email address.');
    if (!form.consentToContact) errors.push('Consent to contact about this quote is required.');
    if (!['Email', 'Phone'].includes(form.contactMethod)) errors.push('Select Email or Phone.');
  }
  return errors;
}
export function validDOB(value: string): boolean {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return +m[3] >= 1900 && d.getUTCFullYear() === +m[3] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[1] && d.getTime() <= Date.now();
}
export function membershipErrors(m: Membership): string[] {
  const errors: string[] = [];
  if (!m.firstName.trim() || !m.lastName.trim() || !validDOB(m.dob)) errors.push('Enter a first name, last name and valid date of birth (DD/MM/YYYY).');
  for (const [value, label] of [[m.firstName, 'Voyagers first name'], [m.lastName, 'Voyagers last name'], [m.clubNumber, 'Voyagers club number']]) {
    if (value.length > 100) errors.push(`${label}: use 100 characters or fewer.`);
  }
  return errors;
}
export const validMembership = (m: Membership) => membershipErrors(m).length === 0;
export function saveMembership(c: Cabin, m: Membership): Cabin {
  if (!validMembership(m)) return c;
  return { ...c, voyagerClubDetails: { ...m }, guestDOBs: [m.dob, ...c.guestDOBs.slice(1)] };
}
export function resizeGuests(c: Cabin, adults: number, children: number): Cabin {
  const oldAdults = c.guestDOBs.slice(0, c.numberOfAdults);
  const oldChildren = c.guestDOBs.slice(c.numberOfAdults);
  return { ...c, numberOfAdults: adults, numberOfChildren: children, guestDOBs: [...Array.from({ length: adults }, (_, i) => oldAdults[i] || ''), ...Array.from({ length: children }, (_, i) => oldChildren[i] || '')] };
}
export const quoteRequestSchema = z.object({
  ship: z.string().refine(s => !!CABIN_CONFIG[s], 'Select a supported ship.'), departurePort: z.string().min(1).max(200),
  dateSelectionMode: z.enum(['specific', 'range']), sailingId: z.string().max(500), departureDate: z.string(), dateFrom: z.string(), dateTo: z.string(),
  cabinRequirements: z.array(z.object({ id: z.string(), numberOfAdults: z.number().int().min(1).max(6), numberOfChildren: z.number().int().min(0).max(5), guestDOBs: z.array(z.string()), cabinType: z.string(), cabinGrades: z.array(z.string()).min(1).max(2), voyagerClubDetails: z.object({ firstName: z.string().max(100), lastName: z.string().max(100), dob: z.string(), clubNumber: z.string().max(100) }).nullable() })).min(1).max(10),
  addDrinks: z.boolean(), fullName: z.string().min(1).max(200), phoneNumber: z.string().max(50), emailAddress: z.string().email().max(254), additionalComments: z.string().max(5000), consentToContact: z.boolean(), contactMethod: z.enum(['Email', 'Phone'])
}).strict().superRefine((f, ctx) => { for (const step of [1, 2, 3]) for (const message of validateStep(f, step)) ctx.addIssue({ code: 'custom', message }); });

export type Availability = Record<string, 'available' | 'sold_out' | 'unknown'>;
export function reconcileAvailability(c: Cabin, types: Availability = {}, grades: Availability = {}): Cabin {
  if (types[c.cabinType] === 'sold_out') return { ...c, cabinType: '', cabinGrades: [] };
  return { ...c, cabinGrades: c.cabinGrades.filter(g => grades[g] !== 'sold_out') };
}
