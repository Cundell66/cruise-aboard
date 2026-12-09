export function isCabinPrototypeEnabled(vercelEnv: string | undefined, localFlag: string | undefined): boolean {
  return vercelEnv !== 'production' && (vercelEnv === 'preview' || localFlag === '1');
}

export type CabinEntry = Readonly<{
  id: string;
  kind: 'admin-note' | 'guest-review';
  approved: boolean;
  demonstration: boolean;
  text: string;
}>;

export function approvedGuestReviews(entries: readonly CabinEntry[]): CabinEntry[] {
  return entries.filter(entry => entry.kind === 'guest-review' && entry.approved === true && entry.demonstration === false);
}

export function guestReviewSummary(entries: readonly CabinEntry[]) {
  const reviews = approvedGuestReviews(entries);
  return { count: reviews.length, reviews };
}
