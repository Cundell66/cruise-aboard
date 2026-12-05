/** N/A is an explicit display omission, never a synonym for missing or No. */
export function isNotApplicable(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toUpperCase() === 'N/A';
}

export function cabinCategoryLabel(code: string, name: string): string {
  // Blank means unconfirmed, not applicable text; only N/A is an explicit omission.
  const usable = (value: string) => typeof value === 'string' && !isNotApplicable(value) && /[^\s/]/.test(value);
  const applicable = [code, name].filter(usable).map(value => value.trim());
  return applicable.length ? applicable.join(' / ') : 'N/A';
}
