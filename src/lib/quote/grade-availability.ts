import {CABIN_CONFIG} from './cabin-config';

/** Sanitized diagnostic shape, not a provider response or production stock cache. */
export interface DiagnosticGradeRow {
  readonly fareSetIndex: number;
  readonly fareSetName?: string | null;
  readonly gradeCode: string;
  readonly gradeName?: string | null;
  readonly availabilityRaw?: string | null;
}
export interface DiagnosticTarget {
  readonly ship: string;
  readonly port: string;
  readonly date: string;
  readonly nights: number;
}
export interface DiagnosticSailing {
  readonly ref: string;
  readonly vendorId?: string;
  readonly ship: string;
  readonly startDate: string;
  readonly startPort: string;
  readonly endPort?: string;
  readonly nights: number;
  readonly gradeData?: string;
  readonly gradeRows: readonly DiagnosticGradeRow[];
}
export interface GradeAvailabilityDiagnostic {
  readonly observedAt: string;
  readonly target: DiagnosticTarget;
  readonly referenceOccupancy: Readonly<{adults: number; children: number}>;
  readonly providerOccupancyBasis: string;
  readonly complete: boolean;
  readonly sailings: readonly DiagnosticSailing[];
}
export interface GradePreferenceObservation {
  readonly category: string;
  readonly preference: string;
  readonly gradeCodes: readonly string[];
  readonly rows: readonly DiagnosticGradeRow[];
  readonly mappingBasis: 'uploaded-grade-name' | 'unknown';
  readonly observedAvailability: 'available' | 'unknown';
  /** Always unknown: even a recent diagnostic is not authoritative live stock. */
  readonly availability: 'unknown';
  readonly selectable: true;
}
export interface MappedDiagnosticSailing extends DiagnosticSailing {
  readonly matchesTarget: boolean;
  readonly rows: readonly DiagnosticGradeRow[];
  readonly groups: readonly GradePreferenceObservation[];
  readonly unmappedRows: readonly DiagnosticGradeRow[];
}
export interface MeravigliaGradeAvailability {
  readonly complete: boolean;
  readonly observedAt: string;
  readonly target: DiagnosticTarget;
  readonly referenceOccupancy: Readonly<{adults: number; children: number}>;
  readonly providerOccupancyBasis: string;
  readonly occupancySuitability: 'unknown';
  readonly currentStockVerified: false;
  readonly freshness: 'recent' | 'stale' | 'unknown';
  readonly sailings: readonly MappedDiagnosticSailing[];
}

/** Exact codes and labels evidenced by the uploaded 2026-11-30 diagnostic.
 * Deck/view variants retain every original row; labels are preference groupings,
 * not claims of equivalent cabins. No studio, executive-family or Jacuzzi→Duplex
 * inference. A code absent from this table stays unmapped, regardless of its name.
 */
const PREFERENCES: Readonly<Record<string, string>> = {
  IB: 'Bella Interior', IR1: 'Deluxe Interior', IR2: 'Deluxe Interior',
  OB: 'Bella Ocean View', OO: 'Junior Ocean View', OM2: 'Junior Ocean View',
  OR1: 'Deluxe Ocean View', OL2: 'Premium Ocean View', BB: 'Bella Balcony',
  BP: 'Deluxe Balcony', BR1: 'Deluxe Balcony', BR2: 'Deluxe Balcony', BR3: 'Deluxe Balcony',
  BL1: 'Premium Balcony', BL2: 'Premium Balcony', BL3: 'Premium Balcony', BA: 'Aurea Balcony',
  SLJ: 'Premium Suite with Terrace and Whirlpool', SXJ: 'Grand Suite with Terrace and Whirlpool',
  YIN: 'Interior Suite', YC1: 'Deluxe Suite', YC3: 'Royal Suite',
};

/** Pure diagnostic projection. Never connect this result to stock disabling. */
export function mapMeravigliaGradeAvailability(
  diagnostic: GradeAvailabilityDiagnostic,
  options: Readonly<{now: string; maxAgeMs: number}>,
): MeravigliaGradeAvailability {
  const age = Date.parse(options.now) - Date.parse(diagnostic.observedAt);
  const freshness = !Number.isFinite(age) || age < 0 || !Number.isFinite(options.maxAgeMs) || options.maxAgeMs < 0
    ? 'unknown' : age > options.maxAgeMs ? 'stale' : 'recent';
  function freeze<T>(value: T): T {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  }
  return freeze({
    complete: diagnostic.complete,
    freshness,
    observedAt: diagnostic.observedAt,
    target: {...diagnostic.target},
    referenceOccupancy: {...diagnostic.referenceOccupancy},
    providerOccupancyBasis: diagnostic.providerOccupancyBasis,
    occupancySuitability: 'unknown',
    currentStockVerified: false,
    sailings: diagnostic.sailings.map(sailing => {
      const rows = sailing.gradeRows.map(row => ({...row}));
      const supported = sailing.ship === 'MSC Meraviglia';
      const matchesTarget = supported && sailing.ship === diagnostic.target.ship
        && sailing.startDate === diagnostic.target.date && sailing.startPort === diagnostic.target.port
        && sailing.nights === diagnostic.target.nights;
      const groups = Object.entries(supported ? CABIN_CONFIG['MSC Meraviglia'] : {}).flatMap(([category, preferences]) =>
        preferences.map(preference => {
          const matching = rows.filter(row => PREFERENCES[row.gradeCode] === preference);
          return {
            category, preference, gradeCodes: [...new Set(matching.map(row => row.gradeCode))], rows: matching,
            mappingBasis: matching.length ? 'uploaded-grade-name' as const : 'unknown' as const,
            observedAvailability: matching.some(row => row.availabilityRaw === 'available') ? 'available' as const : 'unknown' as const,
            availability: 'unknown' as const, selectable: true as const,
          };
        }));
      return {
        ref: sailing.ref, vendorId: sailing.vendorId, ship: sailing.ship,
        startDate: sailing.startDate, startPort: sailing.startPort, endPort: sailing.endPort,
        nights: sailing.nights, gradeData: sailing.gradeData,
        matchesTarget, gradeRows: rows, rows, groups,
        unmappedRows: rows.filter(row => !supported || !Object.hasOwn(PREFERENCES, row.gradeCode)),
      };
    }),
  });
}
