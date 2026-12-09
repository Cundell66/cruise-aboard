import { getCruiseData } from '@/lib/cruises';
import { CruisesClient } from '@/components/cruises-client';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'MSC Cruises from Southampton, UK Airports and Barcelona',
  description:
    "Browse live MSC cruises from Southampton, fly-cruises from UK airports and cruise-only sailings from Barcelona. Real prices, then ask Charlie to sort the rest.",
};

interface SearchParams {
  month?: string;
  ship?: string;
  duration?: string;
  tab?: string;
}

export default async function CruisesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { allCruises, flyCruises, barcelonaCruises } = await getCruiseData();
  const params = await searchParams;

  return (
    <CruisesClient
      southampton={allCruises}
      flyCruises={flyCruises}
      barcelonaCruises={barcelonaCruises}
      initialMonth={params.month}
      initialShip={params.ship}
      initialDuration={params.duration}
      initialTab={params.tab}
    />
  );
}
