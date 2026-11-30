const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initialQuote, validateStep, validDOB, saveMembership, resizeGuests, reconcileAvailability } = require('../../../tests/quote-test-loader.cjs')('src/lib/quote/form-model.ts');

test('cabins require real dates, mapped grades, and valid optional membership; saving fills Adult 1', () => {
  const f = initialQuote(); f.ship = 'MSC Virtuosa';
  assert.ok(validateStep(f, 2).length);
  assert.equal(validDOB('31/02/2000'), false);
  assert.equal(validDOB('01/01/2999'), false);
  assert.equal(validDOB('29/02/2000'), true);
  let cabin = resizeGuests(f.cabinRequirements[0], 2, 1);
  assert.equal(cabin.guestDOBs.length, 3);
  cabin = { ...cabin, cabinType: 'Balcony', cabinGrades: ['Deluxe Balcony'], guestDOBs: ['01/01/1980', '01/01/1982', '01/01/2020'] };
  const member = { firstName: 'Synthetic', lastName: 'Guest', dob: '02/01/1980', clubNumber: '' };
  cabin = saveMembership(cabin, member);
  assert.equal(cabin.guestDOBs[0], member.dob);
  assert.deepEqual(validateStep({ ...f, cabinRequirements: [cabin] }, 2), []);
  assert.ok(validateStep({ ...f, cabinRequirements: [{ ...cabin, cabinGrades: ['invented'] }] }, 2).length);
  assert.equal(reconcileAvailability(cabin, { Balcony: 'unknown' }, {}).cabinType, 'Balcony');
  assert.equal(reconcileAvailability(cabin, { Balcony: 'sold_out' }, {}).cabinType, '');
  assert.deepEqual(reconcileAvailability(cabin, {}, { 'Deluxe Balcony': 'sold_out' }).cabinGrades, []);
});

test('contact requires consent, all contact details and a preference; full schema rejects missing/invalid data', () => {
  const { quoteRequestSchema } = require('../../../tests/quote-test-loader.cjs')('src/lib/quote/form-model.ts');
  const f = initialQuote();
  assert.ok(validateStep(f, 3).length);
  assert.equal(quoteRequestSchema.safeParse({}).success, false);
  Object.assign(f, { ship: 'MSC Virtuosa', departurePort: 'Southampton', sailingId: 's1', departureDate: '2027-06-01', fullName: 'Synthetic Guest', phoneNumber: '01234567890', emailAddress: 'synthetic@example.test', consentToContact: true, contactMethod: 'Email' });
  f.cabinRequirements[0] = { ...f.cabinRequirements[0], cabinType: 'Balcony', cabinGrades: ['Deluxe Balcony'], guestDOBs: ['01/01/1980', '01/01/1982'] };
  assert.deepEqual(validateStep(f, 3), []);
  assert.equal(quoteRequestSchema.safeParse(f).success, true);
  assert.equal(quoteRequestSchema.safeParse({ ...f, consentToContact: false }).success, false);
  assert.equal(quoteRequestSchema.safeParse({ ...f, emailAddress: 'invalid' }).success, false);
});

test('rejects impossible sailing dates and reversed or malformed ranges', () => {
 const f = { ...initialQuote(), ship: 'MSC Virtuosa', departurePort: 'Southampton', sailingId: 's1', departureDate: '2027-02-31' };
 assert.ok(validateStep(f, 1).length);
 assert.ok(validateStep({ ...f, dateSelectionMode: 'range', dateFrom: 'bad', dateTo: 'bad' }, 1).length);
});

test('drinks wording is quote-wide and recomputes when children change; unsupported ship is blocked explicitly', () => {
 const { drinksPackageFor } = require('../../../tests/quote-test-loader.cjs')('src/lib/quote/form-model.ts');
 const f = initialQuote();
 assert.equal(drinksPackageFor(f), 'No Drinks Package');
 f.addDrinks = true;
 assert.equal(drinksPackageFor(f), 'Premium Extra Drinks Package');
 f.cabinRequirements.push({ ...f.cabinRequirements[0], id: '2', numberOfChildren: 1 });
 assert.equal(drinksPackageFor(f), 'Premium Extra & Minors Drinks Packages');
 assert.ok(validateStep({ ...f, ship: 'MSC World Atlantic', departurePort: 'Miami', departureDate: '2027-06-01', sailingId: 'a' }, 1).length);
});

test('Voyager bounds block invalid saves and steps while keeping club number optional', () => {
  const { validMembership, membershipErrors, quoteRequestSchema } = require('../../../tests/quote-test-loader.cjs')('src/lib/quote/form-model.ts');
  const f = { ...initialQuote(), ship: 'MSC Virtuosa', departurePort: 'Southampton', sailingId: 's1', departureDate: '2027-06-01', fullName: 'Synthetic Guest', phoneNumber: '01234567890', emailAddress: 'synthetic@example.test', consentToContact: true, contactMethod: 'Email' };
  const cabin = { ...f.cabinRequirements[0], cabinType: 'Balcony', cabinGrades: ['Deluxe Balcony'], guestDOBs: ['01/01/1980', '01/01/1982'] };
  const member = { firstName: 'Synthetic', lastName: 'Guest', dob: '01/01/1980', clubNumber: '' };
  assert.equal(validMembership(member), true);
  assert.equal(saveMembership(cabin, { firstName: '', lastName: '', dob: '', clubNumber: '' }), cabin);
  for (const [key, label] of [['firstName', 'first name'], ['lastName', 'last name'], ['clubNumber', 'club number']]) {
    const boundary = { ...member, [key]: 'x'.repeat(100) };
    assert.equal(validMembership(boundary), true);
    assert.equal(quoteRequestSchema.safeParse({ ...f, cabinRequirements: [{ ...cabin, voyagerClubDetails: boundary }] }).success, true);
    const over = { ...boundary, [key]: 'x'.repeat(101) };
    assert.equal(validMembership(over), false, key);
    assert.equal(saveMembership(cabin, over), cabin);
    assert.ok(membershipErrors(over).some(error => error.toLowerCase().includes(label) && error.includes('100')));
    const invalid = { ...f, cabinRequirements: [{ ...cabin, voyagerClubDetails: over }] };
    assert.equal(quoteRequestSchema.safeParse(invalid).success, false);
    assert.ok(validateStep(invalid, 2).some(error => error.includes('Cabin 1') && error.includes('100')));
  }
});

test('contact bounds reject overlong values with actionable errors before submission', () => {
  const { quoteRequestSchema } = require('../../../tests/quote-test-loader.cjs')('src/lib/quote/form-model.ts');
  const f = { ...initialQuote(), ship: 'MSC Virtuosa', departurePort: 'Southampton', sailingId: 's1', departureDate: '2027-06-01', fullName: 'Synthetic Guest', phoneNumber: '01234567890', emailAddress: 'synthetic@example.test', consentToContact: true, contactMethod: 'Email' };
  f.cabinRequirements[0] = { ...f.cabinRequirements[0], cabinType: 'Balcony', cabinGrades: ['Deluxe Balcony'], guestDOBs: ['01/01/1980', '01/01/1982'] };
  for (const [key, limit, value, label] of [
    ['phoneNumber', 50, '1'.repeat(50), 'phone number'],
    ['fullName', 200, 'N'.repeat(200), 'full name'],
    ['emailAddress', 254, `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(61)}`, 'email address'],
    ['additionalComments', 5000, 'x'.repeat(5000), 'additional comments']
  ]) {
    assert.equal(value.length, limit);
    assert.deepEqual(validateStep({ ...f, [key]: value }, 3), []);
    assert.equal(quoteRequestSchema.safeParse({ ...f, [key]: value }).success, true);
    const over = { ...f, [key]: value + 'x' };
    assert.equal(quoteRequestSchema.safeParse(over).success, false);
    assert.ok(validateStep(over, 3).some(error => error.toLowerCase().includes(label) && error.includes(String(limit))), key);
  }
});

test('cruise details require a ship, port and selected sailing or ordered date range', () => {
  const form = initialQuote();
  assert.ok(validateStep(form, 1).length);
  const selected = { ...form, ship: 'MSC Virtuosa', departurePort: 'Southampton', sailingId: 's1', departureDate: '2027-06-01' };
  assert.deepEqual(validateStep(selected, 1), []);
  assert.ok(validateStep({ ...selected, dateSelectionMode: 'range', dateFrom: '2027-08-01', dateTo: '2027-07-01' }, 1).length);
  assert.deepEqual(validateStep({ ...selected, dateSelectionMode: 'range', dateFrom: '2027-06-01', dateTo: '2027-07-01' }, 1), []);
});
