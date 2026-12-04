/** N/A is an explicit display omission, never a synonym for missing or No. */
export function isNotApplicable(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toUpperCase() === 'N/A';
}

export function cabinCategoryLabel(code: string, name: string): string {
  const applicable = [code, name].filter(value => !isNotApplicable(value));
  return applicable.length ? applicable.join(' / ') : 'N/A';
}
