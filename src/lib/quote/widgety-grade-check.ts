import {getWidgetySample} from './widgety-sample';
import {mapMeravigliaGradeAvailability, type GradeAvailabilityDiagnostic} from './grade-availability';

/** Fixed-target diagnostic only. This does not supply the quote form's stock flags. */
export async function getWidgetyGradeCheck(options: Parameters<typeof getWidgetySample>[0]): Promise<Response> {
  const sample = await getWidgetySample(options);
  if (sample.status !== 200) return sample;
  // Only the locally allowlisted diagnostic response reaches this mapper;
  // never accept caller JSON, an upstream URL, or a customer payload here.
  const data = await sample.json();
  const mapping = data.connection === 'connected' && data.outcome === 'matched'
    ? mapMeravigliaGradeAvailability(data as GradeAvailabilityDiagnostic, {now: new Date().toISOString(), maxAgeMs: 60 * 60 * 1000})
    : null;
  return Response.json({...data, mapping, occupancyNotes: {
    gradeCode: 'IS',
    description: 'Studio Interior is single-use accommodation.',
    referenceSuitability: 'not_suitable',
    referenceOccupancy: {adults: 2, children: 0},
    source: 'https://www.msccruises.ca/plan-a-cruise/ships/msc-meraviglia',
    codeSource: 'https://www.msccruises.co.uk/content/dam/msc-cruises/b2c-assets/fleet/msc-meraviglia/MSC_MERAVIGLIA_DECKPLAN.pdf',
    basis: 'MSC ship description and deck-plan code, not a Widgety occupancy field or a confirmed reason for the screenshot state.',
    bookingCheckRequired: true,
  }}, {headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff'}});
}
