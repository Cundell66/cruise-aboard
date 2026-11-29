import sample from '../data/cabin-directory.json';
export type SampleCabin = Readonly<(typeof sample)[number]>;
export const cabins: readonly SampleCabin[] = sample;
export type CabinFilters = Partial<Record<'q' | 'type' | 'deck' | 'capacity' | 'connecting' | 'accessible' | 'bathroom' | 'obstructed' | 'whirlpool', string>>;
export function filterCabins(records: readonly SampleCabin[], filters: CabinFilters): readonly SampleCabin[] {
  return records.filter(cabin => Object.entries(filters).every(([key, value]) => {
    if (!value) return true;
    if (key === 'q') return cabin.number.includes(value.trim());
    const recorded = cabin[key as keyof SampleCabin];
    if (key === 'connecting' && value === 'Yes') return recorded.startsWith('Yes');
    return recorded === value;
  }));
}
