import sample from '../data/cabin-directory.json';
import preview from '../data/cabin-preview.json';
export type SampleCabin = Readonly<(typeof sample)[number]>;
export type CheckedCabin = { label?: string; configurationNotes?: string; obstructedDetails?: string; connectingDetails?: string; accessibleDetails?: string; whirlpoolDetails?: string; key: string; ship?: string; number: string; deck: number; occupancy: number; type: string; categoryCode: string; categoryName: string; balcony: string; obstructed: boolean | null; connecting: boolean | null; accessible: boolean | null; whirlpool: boolean | null; bathroom: string; bedSetup: string; mainBedPosition?: string; advice?: string };
export const demoCabin: SampleCabin = {number:'10064',type:'Balcony',deck:'10',capacity:'4',code:'Unknown',category:'Demo — fictional details',balcony:'Glass-fronted',obstructed:'No',connecting:'No',accessible:'No',bathroom:'Shower',whirlpool:'Unknown',beds:'Double/twin bed + double sofa bed'};
export const cabins: readonly SampleCabin[] = sample;
const tri = (value: boolean | null) => value === true ? 'Yes' : value === false ? 'No' : 'Unknown';
export function applyCabinPreviews(records: readonly SampleCabin[], checked?: readonly CheckedCabin[] | null): readonly SampleCabin[] {
  if (!checked || checked.length === 0) return records;
  for (const cabin of checked) if (cabin.key !== 'msc-meraviglia:' + cabin.number) throw new Error('Invalid checked cabin preview');
  const byNumber = new Map(checked.map(cabin => [cabin.number, cabin]));
  return records.map(cabin => {
    const match = byNumber.get(cabin.number);
    if (!match) return cabin;
    return {
      ...cabin, type: match.type, deck: String(match.deck), capacity: String(match.occupancy),
      code: match.categoryCode, category: match.categoryName, balcony: match.balcony || 'Unknown',
      obstructed: tri(match.obstructed), connecting: tri(match.connecting), accessible: tri(match.accessible),
      bathroom: match.bathroom, whirlpool: tri(match.whirlpool), beds: match.bedSetup,
    };
  });
}
export function applyCabinPreview(records: readonly SampleCabin[], checked?: CheckedCabin | null): readonly SampleCabin[] {
  return applyCabinPreviews(records, checked ? [checked] : null);
}
const snapshot = preview as unknown as { version?: number; cabins?: readonly CheckedCabin[] } | null;
export const checkedCabins: readonly CheckedCabin[] = [2,3].includes(snapshot?.version ?? 0) && Array.isArray(snapshot?.cabins) ? snapshot.cabins : [];
export function checkedCabin(number: string): CheckedCabin | null {
  return checkedCabins.find(cabin => cabin.number === number) ?? null;
}
export const previewCabins: readonly SampleCabin[] = [...applyCabinPreviews(cabins, checkedCabins), demoCabin];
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
