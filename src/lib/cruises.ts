import { type CruiseOffer } from "@/components/offer-card";
import cruiseSnapshotJson from "@/data/cruise-data.json";
import itineraryImages from "@/lib/itinerary-images.json";
import featuredCruisesJson from "../../content/featured-cruises.json";
import siteSettingsJson from "../../content/site-settings.json";
import portImagesJson from "@/lib/port-images.json";
import itineraryMapJson from "@/lib/itinerary-map.json";

interface FeaturedCruiseInfo {
  vendor_id: string;
  offerPrice: number;
  drinks?: 'included' | 'available';
  comments?: string;
  blurb?: string;
  insidePrice?: number;
  balconyPrice?: number;
}

interface ItineraryInfo {
  vendor_id: string;
  imageUrl: string;
  title: string;
}

interface SnapshotCruise {
  id: string;
  ref: string;
  ship: string;
  nights: number;
  startsOn: string;
  endsOn: string;
  fromPort: string;
  ports: string[];
  airports: string[];
  travelType: string;
  regions: string[];
  fromPrice: number;
  flyPrice: number | null;
  insidePrice: number | null;
  balconyPrice: number | null;
  suitePrice: number | null;
  available: boolean;
}

interface CruiseSnapshot {
  generatedAt: string;
  shipImages: Record<string, string>;
  southampton: SnapshotCruise[];
  flyCruises: SnapshotCruise[];
  barcelona: SnapshotCruise[];
}

export interface CruiseData {
  featuredCruises: CruiseOffer[];
  allCruises: CruiseOffer[];
  flyCruises: CruiseOffer[];
  barcelonaCruises: CruiseOffer[];
  generatedAt: string;
}

const PLACEHOLDER = 'https://placehold.co/600x400.jpg';

const AIRPORT_NAMES: Record<string, string> = {
  MAN: 'Manchester', LHR: 'Heathrow', LGW: 'Gatwick', STN: 'Stansted', LTN: 'Luton',
  BHX: 'Birmingham', EDI: 'Edinburgh', GLA: 'Glasgow', NCL: 'Newcastle', LPL: 'Liverpool',
  BRS: 'Bristol', BFS: 'Belfast', DUB: 'Dublin',
};

function airportNames(codes: string[]): string[] {
  return codes.map((code) => AIRPORT_NAMES[code] ?? code);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { month: 'long', day: 'numeric', year: 'numeric' });
}

function portList(ports: string[], exclude: string[]): string {
  return ports
    .filter((port) => !exclude.some((skip) => port.trim().toLowerCase() === skip))
    .join('<span class="text-blue-600 mx-1">● </span>');
}

export async function getCruiseData(): Promise<CruiseData> {
  // Imported statically, not read from disk: Vercel's serverless bundles only
  // trace static imports, so fs.readFileSync with a computed path failed there.
  const snapshot = cruiseSnapshotJson as CruiseSnapshot;
  const itineraryMap = new Map<string, { imageUrl: string; title: string }>(
    (itineraryImages as { itineraries: ItineraryInfo[] }).itineraries.map((item) => [
      item.vendor_id,
      { imageUrl: item.imageUrl, title: item.title },
    ]),
  );
  const featuredData = featuredCruisesJson as unknown as { featured: FeaturedCruiseInfo[] };
  const featuredMap = new Map(featuredData.featured.map((item) => [item.vendor_id, item]));
  const featuredIds = new Set(featuredData.featured.map((item) => item.vendor_id));

  // Charlie's agreed model: the fare carries an 18% supplier commission, and
  // 15% of that pool is given back to the customer. 15% of 18% = 2.7% off the
  // fare, shown as a struck-through full price and the lower price beside it.
  const settings = siteSettingsJson as {
    commissionBasePercent?: number;
    commissionSharePercent?: number;
    commissionShareLabel?: string;
  };
  const commissionBase = settings.commissionBasePercent ?? 18;
  const commissionShare = settings.commissionSharePercent ?? 15;
  const shareBackPercent = (commissionBase * commissionShare) / 100;
  const discountFactor = (100 - shareBackPercent) / 100;
  const shareLabel = settings.commissionShareLabel ?? `${commissionShare}% of our commission back`;

  const portImages = (portImagesJson as { ports: Record<string, { href: string }> }).ports;

  // Fly-cruise itineraries list countries rather than ports, so give each
  // country a representative destination photo rather than a ship exterior.
  const COUNTRY_TO_CITY: Record<string, string> = {
    Italy: 'Civitavecchia', Spain: 'Barcelona', France: 'Marseille', Malta: 'Valletta',
    Portugal: 'Lisbon', Greece: 'Corfu', Croatia: 'Dubrovnik', Netherlands: 'Rotterdam',
    Germany: 'Hamburg', Norway: 'Oslo', Belgium: 'Zeebrugge', Morocco: 'Casablanca',
    Tunisia: 'La Goulette', Montenegro: 'Kotor', Slovenia: 'Koper', Denmark: 'Copenhagen',
    Iceland: 'Reykjavik', Ireland: 'Cork', 'United Kingdom': 'Southampton',
  };

  const hashOf = (value: string): number => {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
    return hash;
  };

  // Image priority: the hand-curated MSC itinerary art, then a destination port
  // photo (rotated deterministically per sailing so the grid is not repetitive),
  // then a country photo, then the ship.
  const mscItineraryMaps = (itineraryMapJson as { maps: Record<string, string> }).maps;

  const imageFor = (cruise: SnapshotCruise): string => {
    // MSC's own route map for this exact sailing, downloaded and self-hosted.
    const mscMap = mscItineraryMaps[cruise.id];
    if (mscMap) return mscMap;
    const itinerary = itineraryMap.get(cruise.id);
    if (itinerary?.imageUrl) return itinerary.imageUrl;

    const home = (cruise.fromPort ?? '').toLowerCase();
    const withPhotos = cruise.ports.filter(
      (port) => port.trim().toLowerCase() !== home && portImages[port]?.href,
    );
    if (withPhotos.length) {
      return portImages[withPhotos[hashOf(cruise.ref) % withPhotos.length]].href;
    }

    for (const port of cruise.ports) {
      const city = COUNTRY_TO_CITY[port.trim()];
      if (city && portImages[city]?.href) return portImages[city].href;
    }

    return snapshot.shipImages[cruise.ship] ?? PLACEHOLDER;
  };

  const toOffer = (cruise: SnapshotCruise, mode: 'southampton' | 'fly' | 'barcelona'): CruiseOffer => {
    const itinerary = itineraryMap.get(cruise.id);
    const voyageOrigin =
      mode === 'fly'
        ? `Fly from ${airportNames(cruise.airports).join(', ')}`
        : mode === 'barcelona'
          ? 'From Barcelona to:'
          : 'From Southampton to:';
    const exclusions = mode === 'barcelona' ? ['barcelona', 'spain'] : ['southampton', 'united kingdom'];

    const details = [
      cruise.ship,
      `${cruise.nights} nights`,
      voyageOrigin,
      portList(cruise.ports, exclusions),
    ];
    if (mode === 'fly') details.push('<strong>Flights &amp; transfers included</strong>');
    details.push('<strong>Premium Drinks Available</strong>', 'Gratuities Included');
    if (mode !== 'fly') details.push(shareLabel);

    const basePrice = mode === 'fly' ? (cruise.flyPrice ?? cruise.fromPrice) : cruise.fromPrice;
    const discounted = mode === 'fly' ? basePrice : Math.round(basePrice * discountFactor);

    return {
      id: cruise.id,
      title: itinerary?.title || cruise.ship,
      date: formatDate(cruise.startsOn),
      imageUrl: imageFor(cruise),
      imageAlt: cruise.ports.join(', ') || cruise.ship,
      details,
      originalPrice: basePrice,
      discountedPrice: discounted,
      ship: cruise.ship,
      destination: cruise.ports.join(', ') || 'Various',
      departureDates: new Date(cruise.startsOn).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
      nights: cruise.nights,
      regions: cruise.regions,
      insidePrice: cruise.insidePrice ?? undefined,
      balconyPrice: cruise.balconyPrice ?? undefined,
      fromPort: cruise.fromPort,
      airports: airportNames(cruise.airports),
      travelType: cruise.travelType,
    };
  };

  const allCruises = snapshot.southampton.map((c) => toOffer(c, 'southampton'));
  const flyCruises = snapshot.flyCruises.map((c) => toOffer(c, 'fly'));
  const barcelonaCruises = snapshot.barcelona.map((c) => toOffer(c, 'barcelona'));

  const byDate = (a: CruiseOffer, b: CruiseOffer) => new Date(a.date).getTime() - new Date(b.date).getTime();
  allCruises.sort(byDate);
  flyCruises.sort(byDate);
  barcelonaCruises.sort(byDate);

  // Featured cruises keep the curated order from featured-cruises.json
  const featuredOrder = new Map(featuredData.featured.map((item, index) => [item.vendor_id, index]));
  const featuredCruises = allCruises
    .filter((cruise) => featuredIds.has(String(cruise.id)))
    .sort((a, b) => (featuredOrder.get(String(a.id)) ?? 99) - (featuredOrder.get(String(b.id)) ?? 99))
    .map((cruise) => {
      const info = featuredMap.get(String(cruise.id));
      if (!info) return cruise;
      const updated = { ...cruise, details: [...cruise.details] };
      updated.discountedPrice = info.offerPrice;
      if (info.insidePrice) updated.insidePrice = info.insidePrice;
      else if (info.offerPrice) updated.insidePrice = info.offerPrice;
      if (info.balconyPrice) updated.balconyPrice = info.balconyPrice;

      const drinksIncluded = info.drinks === 'included';
      updated.drinksIncluded = drinksIncluded;
      const drinksIndex = updated.details.findIndex((d) => d?.includes('Premium Drinks'));
      if (drinksIndex !== -1) {
        updated.details[drinksIndex] = `<strong>Premium Drinks ${drinksIncluded ? 'Included' : 'Available'}</strong>`;
      }
      const shareIndex = updated.details.findIndex((d) => d === shareLabel);
      if (shareIndex !== -1 && info.comments) updated.details[shareIndex] = info.comments;
      updated.blurb = info.blurb;
      return updated;
    });

  return { featuredCruises, allCruises, flyCruises, barcelonaCruises, generatedAt: snapshot.generatedAt };
}
