import sample from '../data/cabin-directory.json';
import preview from '../data/cabin-preview.json';
export type SampleCabin = Readonly<(typeof sample)[number]>;
type CheckedCabin = { key: string; number: string; deck: number; occupancy: number; type: string; categoryCode: string; categoryName: string; balcony: string; obstructed: boolean | null; connecting: boolean | null; accessible: boolean | null; whirlpool: boolean | null; bathroom: string; bedSetup: string };
export const demoCabin: SampleCabin = {number:'10064',type:'Balcony',deck:'10',capacity:'4',code:'Unknown',category:'Demo — fictional details',balcony:'Glass-fronted',obstructed:'No',connecting:'No',accessible:'No',bathroom:'Shower',whirlpool:'Unknown',beds:'Double/twin bed + double sofa bed'};
export const cabins: readonly SampleCabin[] = sample;
export function applyCabinPreview(records: readonly SampleCabin[], checked?: CheckedCabin | null): readonly SampleCabin[] {
  if (!checked) return records;
  if (checked.key !== 'msc-meraviglia:10062' || checked.number !== '10062') throw new Error('Invalid checked cabin preview');
  const tri = (value: boolean | null) => value === true ? 'Yes' : value === false ? 'No' : 'Unknown';
  return records.map(cabin => cabin.number !== checked.number ? cabin : {
    ...cabin, type: checked.type, deck: String(checked.deck), capacity: String(checked.occupancy),
    code: checked.categoryCode, category: checked.categoryName, balcony: checked.balcony || 'Unknown',
    obstructed: tri(checked.obstructed), connecting: tri(checked.connecting), accessible: tri(checked.accessible),
    bathroom: checked.bathroom, whirlpool: tri(checked.whirlpool), beds: checked.bedSetup,
  });
}
const checkedPreview = preview as { cabin: CheckedCabin } | null;
export const previewCabins: readonly SampleCabin[] = [...applyCabinPreview(cabins, checkedPreview?.cabin), demoCabin];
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
