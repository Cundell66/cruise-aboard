import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approvedGuestReviews, guestReviewSummary } from '../src/lib/cabin-reviews.ts';

test('summary counts approved guests while preserving independent entries and input', () => {
  const first = Object.freeze({ id: 'first', kind: 'guest-review', approved: true, demonstration: false, text: 'Synthetic test fixture A' });
  const second = Object.freeze({ ...first, id: 'second', text: 'Synthetic test fixture B' });
  const entries = Object.freeze([first, { ...first, id: 'note', kind: 'admin-note' }, second]);
  const summary = guestReviewSummary(entries);
  assert.equal(summary.count, 2);
  assert.deepEqual(summary.reviews, [first, second]);
  assert.equal(summary.reviews[0], first);
  assert.equal(summary.reviews[1], second);
  assert.equal(entries.length, 3);
  assert.deepEqual(guestReviewSummary([]), { count: 0, reviews: [] });
});

test('admin notes never become guest reviews', () => {
  assert.deepEqual(approvedGuestReviews([{ id: 'note', kind: 'admin-note', approved: true, demonstration: false, text: 'Supplied sleeping notes' }]), []);
});

test('demonstration entries are excluded even if approved', () => {
  assert.deepEqual(approvedGuestReviews([{ id: 'demo', kind: 'guest-review', approved: true, demonstration: true, text: 'Layout demonstration' }]), []);
});

test('unapproved guest entries are excluded', () => {
  assert.deepEqual(approvedGuestReviews([{ id: 'pending', kind: 'guest-review', approved: false, demonstration: false, text: 'Pending moderation' }]), []);
});
