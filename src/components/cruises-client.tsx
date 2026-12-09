"use client";

import { useState, useRef, useMemo, useEffect } from "react";
import type { SuggestAlternativeCruisesOutput } from "@/ai/flows/suggest-alternative-cruises";
import { EnquiryForm } from "@/components/enquiry-form";
import { CruiseSuggestions } from "@/components/cruise-suggestions";
import { submitEnquiry } from "@/app/actions";
import { Filter, XCircle, Search } from "lucide-react";
import type { EnquiryFormValues } from "@/components/enquiry-form";
import { OfferCard, type CruiseOffer } from "@/components/offer-card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "./ui/button";
import { useSearchParams, useRouter } from "next/navigation";

type TabKey = 'southampton' | 'fly' | 'barcelona';

interface CruisesClientProps {
  southampton: CruiseOffer[];
  flyCruises: CruiseOffer[];
  barcelonaCruises: CruiseOffer[];
  initialMonth?: string;
  initialShip?: string;
  initialDuration?: string;
  initialTab?: string;
}

const TABS: { key: TabKey; label: string; heading: string; blurb: string }[] = [
  {
    key: 'southampton',
    label: 'From Southampton',
    heading: 'MSC Cruises from Southampton',
    blurb: 'Cruise only, live prices straight from MSC. Find your sailing, then ask Charlie to sort the rest.',
  },
  {
    key: 'fly',
    label: 'Fly from the UK',
    heading: 'MSC Fly-Cruises from UK Airports',
    blurb: 'Flights, transfers and the cruise in one price, from Manchester, Edinburgh, Birmingham and more.',
  },
  {
    key: 'barcelona',
    label: 'From Barcelona',
    heading: 'MSC Cruises from Barcelona',
    blurb: 'Cruise only from Barcelona, for when you would rather arrange your own flights.',
  },
];

function toTabKey(value?: string): TabKey {
  return value === 'fly' || value === 'barcelona' ? value : 'southampton';
}

export function CruisesClient({
  southampton,
  flyCruises,
  barcelonaCruises,
  initialMonth,
  initialShip,
  initialDuration,
  initialTab,
}: CruisesClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [submissionState, setSubmissionState] = useState<SuggestAlternativeCruisesOutput | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<Partial<EnquiryFormValues> | undefined>(undefined);

  const [tab, setTab] = useState<TabKey>(toTabKey(initialTab));
  const [monthFilter, setMonthFilter] = useState(initialMonth && initialMonth !== 'all' ? initialMonth : 'all');
  const [shipFilter, setShipFilter] = useState(initialShip && initialShip !== 'all' ? initialShip : 'all');
  const [durationFilter, setDurationFilter] = useState(initialDuration && initialDuration !== 'all' ? initialDuration : 'all');
  const [airportFilter, setAirportFilter] = useState('all');

  const formRef = useRef<HTMLDivElement>(null);

  const activeCruises = tab === 'fly' ? flyCruises : tab === 'barcelona' ? barcelonaCruises : southampton;
  const activeTab = TABS.find((t) => t.key === tab) ?? TABS[0];

  useEffect(() => {
    setMonthFilter('all');
    setShipFilter('all');
    setDurationFilter('all');
    setAirportFilter('all');
  }, [tab]);

  const handleFormSubmit = async (data: EnquiryFormValues) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await submitEnquiry(data);
      if (result.success && result.suggestions) {
        setSubmissionState({ suggestions: result.suggestions });
      } else {
        setError(result.error || "An unexpected error occurred. Please try again.");
      }
    } catch (e) {
      setError("A server error occurred. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestQuote = (offer: CruiseOffer) => {
    setSelectedOffer({
      ship: offer.ship,
      destination: offer.destination,
      departureDates: offer.departureDates,
      vendorId: String(offer.id),
    });
    formRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const options = useMemo(() => {
    const months = new Set<string>();
    const ships = new Set<string>();
    const airports = new Set<string>();
    activeCruises.forEach((cruise) => {
      const date = new Date(cruise.date);
      months.add(`${date.toLocaleString('en-GB', { month: 'long' })} ${date.getFullYear()}`);
      if (cruise.ship) ships.add(cruise.ship);
      (cruise.airports ?? []).forEach((a) => airports.add(a));
    });
    return {
      months: Array.from(months).sort((a, b) => new Date(a).getTime() - new Date(b).getTime()),
      ships: Array.from(ships).sort(),
      airports: Array.from(airports).sort(),
    };
  }, [activeCruises]);

  const filteredCruises = useMemo(() => {
    return activeCruises.filter((cruise) => {
      const date = new Date(cruise.date);
      const cruiseMonthYear = `${date.toLocaleString('en-GB', { month: 'long' })} ${date.getFullYear()}`;

      const monthMatch = monthFilter === 'all' || cruiseMonthYear === monthFilter;
      const shipMatch = shipFilter === 'all' || cruise.ship === shipFilter;
      const airportMatch = airportFilter === 'all' || (cruise.airports ?? []).includes(airportFilter);
      const durationMatch = durationFilter === 'all'
        || (durationFilter === '3-5' && cruise.nights && cruise.nights >= 3 && cruise.nights <= 5)
        || (durationFilter === '6-9' && cruise.nights && cruise.nights >= 6 && cruise.nights <= 9)
        || (durationFilter === '10+' && cruise.nights && cruise.nights >= 10);

      return monthMatch && shipMatch && airportMatch && durationMatch;
    });
  }, [activeCruises, monthFilter, shipFilter, durationFilter, airportFilter]);

  const syncFiltersToUrl = (next: { tab?: TabKey; month?: string; ship?: string; duration?: string }) => {
    const params = new URLSearchParams(searchParams.toString());
    const set = (key: string, value?: string) => {
      if (value && value !== 'all') params.set(key, value);
      else params.delete(key);
    };
    set('tab', next.tab && next.tab !== 'southampton' ? next.tab : undefined);
    set('month', next.month ?? monthFilter);
    set('ship', next.ship ?? shipFilter);
    set('duration', next.duration ?? durationFilter);
    const query = params.toString();
    router.replace(query ? `/cruises?${query}` : '/cruises', { scroll: false });
  };

  const handleTabChange = (next: TabKey) => {
    setTab(next);
    syncFiltersToUrl({ tab: next, month: 'all', ship: 'all', duration: 'all' });
  };

  const handleMonthChange = (v: string) => { setMonthFilter(v); syncFiltersToUrl({ month: v }); };
  const handleShipChange = (v: string) => { setShipFilter(v); syncFiltersToUrl({ ship: v }); };
  const handleDurationChange = (v: string) => { setDurationFilter(v); syncFiltersToUrl({ duration: v }); };

  const handleClearFilters = () => {
    setMonthFilter('all');
    setShipFilter('all');
    setDurationFilter('all');
    setAirportFilter('all');
    syncFiltersToUrl({ month: 'all', ship: 'all', duration: 'all' });
  };

  const hasActiveFilters = monthFilter !== 'all' || shipFilter !== 'all' || durationFilter !== 'all' || airportFilter !== 'all';

  return (
    <main className="w-full max-w-7xl mx-auto p-4 md:p-8 flex-grow">
      <div className="text-center mb-6">
        <h1 className="font-headline text-3xl md:text-5xl font-bold text-primary/90 mb-3">
          {activeTab.heading}
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{activeTab.blurb}</p>
      </div>

      <div className="flex flex-wrap justify-center gap-2 mb-8">
        {TABS.map((item) => (
          <Button
            key={item.key}
            variant={tab === item.key ? 'default' : 'outline'}
            onClick={() => handleTabChange(item.key)}
            className="rounded-full"
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="bg-card p-4 rounded-lg border shadow-sm mb-8 flex flex-col md:flex-row items-center gap-4">
        <div className="flex items-center gap-2 font-semibold text-primary/90">
          <Filter className="w-5 h-5" />
          <span>Filter:</span>
        </div>
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${tab === 'fly' ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4 w-full flex-grow`}>
          <Select value={monthFilter} onValueChange={handleMonthChange}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Month..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Months</SelectItem>
              {options.months.map((month) => (
                <SelectItem key={month} value={month}>{month}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={shipFilter} onValueChange={handleShipChange}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Ship..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Ships</SelectItem>
              {options.ships.map((ship) => (
                <SelectItem key={ship} value={ship}>{ship}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {tab === 'fly' && (
            <Select value={airportFilter} onValueChange={setAirportFilter}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Airport..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Airports</SelectItem>
                {options.airports.map((airport) => (
                  <SelectItem key={airport} value={airport}>{airport}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={durationFilter} onValueChange={handleDurationChange}>
            <SelectTrigger className="w-full"><SelectValue placeholder="Duration..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any length</SelectItem>
              <SelectItem value="3-5">3-5 nights</SelectItem>
              <SelectItem value="6-9">6-9 nights</SelectItem>
              <SelectItem value="10+">10+ nights</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {hasActiveFilters && (
          <Button variant="ghost" onClick={handleClearFilters} className="text-muted-foreground hover:text-foreground shrink-0">
            <XCircle className="w-4 h-4 mr-2" />
            Clear
          </Button>
        )}
      </div>

      <p className="text-sm text-muted-foreground mb-4">
        {filteredCruises.length} {filteredCruises.length === 1 ? 'sailing' : 'sailings'}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredCruises.length > 0 ? (
          filteredCruises.map((offer) => (
            <OfferCard key={`${tab}-${offer.id}`} offer={offer} onRequestQuote={handleRequestQuote} />
          ))
        ) : (
          <div className="md:col-span-2 lg:col-span-3 text-center py-10">
            <Search className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-lg text-muted-foreground mb-4">No cruises match your selected filters.</p>
            <Button variant="outline" onClick={handleClearFilters}>Clear Filters</Button>
          </div>
        )}
      </div>

      <div ref={formRef} id="quote" className="w-full max-w-2xl mx-auto scroll-mt-20 mt-16">
        {submissionState ? (
          <CruiseSuggestions suggestions={submissionState.suggestions} />
        ) : (
          <EnquiryForm
            key={selectedOffer ? `${selectedOffer.ship}-${selectedOffer.destination}` : 'default'}
            onSubmit={handleFormSubmit}
            isLoading={isLoading}
            serverError={error}
            initialData={selectedOffer}
          />
        )}
      </div>
    </main>
  );
}
