'use client';

import { moneyDigits } from '@/lib/money';
import { AirlineLogo } from '@/components/AirlineLogo';
import { useAccordion } from '@/lib/accordion';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { splitBaggage, type FlightResult } from '@/lib/flights-api';
import { FlightDetails } from './FlightDetails';
import { formatHoldLength } from '@/lib/hold';
import { BookButton, GrossNetPrice, RESULT_CARD, SecondaryButton } from '@/components/Results/ui';

interface FlightCardProps {
  flight: FlightResult;
  currency: string;
  tui: string;
  tripType: string;
  selectionMode?: boolean;
  selected?: boolean;
  onSelect?: (flight: FlightResult) => void;
}

// Airline brand colors
const AIRLINE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  SG: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  '6E': { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  AI: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  IX: { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
  I5: { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
  UK: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  QP: { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-200' },
  G8: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
};

const DEFAULT_COLOR = { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200' };

function formatTime(isoString: string) {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDuration(duration: string) {
  if (duration.startsWith('PT')) {
    const hours = duration.match(/(\d+)H/)?.[1] || '0';
    const mins = duration.match(/(\d+)M/)?.[1] || '0';
    return `${hours} Hr  ${mins} Min`;
  }
  // Handle "2h 30m" format
  const h = duration.match(/(\d+)\s*h/)?.[1] || '0';
  const m = duration.match(/(\d+)\s*m/)?.[1] || '0';
  return `${h} Hr  ${m} Min`;
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    ...moneyDigits(amount),
  }).format(amount);
}

function formatDay(isoString: string) {
  return new Date(isoString).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** "1" -> "T1", "1D" -> "T1D"; empty when the airline published none. */
function terminalLabel(t?: string | null) {
  const v = (t || '').trim();
  if (!v) return '';
  return /^t/i.test(v) ? v.toUpperCase() : `T${v}`;
}

function isNextDay(departure: string, arrival: string): boolean {
  const dep = new Date(departure);
  const arr = new Date(arrival);
  return dep.toDateString() !== arr.toDateString();
}

export const FlightCard = ({
  flight,
  currency,
  tui,
  tripType,
  selectionMode = false,
  selected = false,
  onSelect,
}: FlightCardProps) => {
  const router = useRouter();
  // One open card at a time across the results list.
  const [showDetails, setShowDetails] = useAccordion('flight-results');

  const handleBook = (hold = false) => {
    if (selectionMode) {
      onSelect?.(flight);
      return;
    }
    const params = new URLSearchParams({
      tui,
      index: flight.index,
      tripType,
      ...(hold ? { mode: 'hold' } : {}),
    });
    router.push(`/booking/flights/details?${params.toString()}`);
  };

  const colors = AIRLINE_COLORS[flight.airlineCode] || DEFAULT_COLOR;

  const stopsText =
    flight.stops === 0
      ? 'Non stop'
      : `${flight.stops}stop${flight.stops > 1 ? 's' : ''}`;

  const connectionInfo =
    flight.connections?.length > 0
      ? `, Via ${flight.connections.map((c) => c.airportName || c.airport).join(', ')}`
      : '';

  const nextDay = isNextDay(flight.departureTime, flight.arrivalTime);

  // Benzy names read "Airport |City" (e.g. "Chhatrapati Shivaji |Mumbai");
  // show the city, as Akbar does - the airport name is in the details panel.
  const cityOf = (name: string) => {
    const parts = name.split('|').map((p) => p.trim()).filter(Boolean);
    return parts[parts.length - 1] || name;
  };
  const fromCity = cityOf(flight.fromName || flight.from);
  const toCity = cityOf(flight.toName || flight.to);
  const flightCode = `${flight.airlineCode} - ${flight.flightNo.replace(flight.airlineCode, '').trim()}`;
  const depTerminal = terminalLabel(flight.departureTerminal);
  const arrTerminal = terminalLabel(flight.arrivalTerminal);
  const bag = splitBaggage(flight.baggage);

  return (
    <div
      onClick={selectionMode ? () => onSelect?.(flight) : undefined}
      className={`relative ${selectionMode ? 'cursor-pointer' : ''} ${
        selected
          ? 'rounded-2xl border border-(--color-links) bg-white shadow-md ring-2 ring-(--color-links)/25'
          : RESULT_CARD
      }`}
    >
      {/* Return Special ribbon */}
      {flight.fareType === 'RS' && (
        <div className="absolute top-0 right-0 bg-(--color-accent) text-white text-[10px] font-bold px-3 py-1 rounded-bl-lg rounded-tr-2xl tracking-wide z-10">
          RETURN SPECIAL
        </div>
      )}

      <div className={selectionMode ? 'px-3 py-2.5' : 'px-4 py-3'}>
        {/* One row from sm up; on phones it wraps into airline+seats /
            times / price+action so nothing is pushed off-screen. */}
        <div
          className={`flex flex-wrap sm:flex-nowrap items-center min-w-0 gap-y-2 ${
            selectionMode ? 'gap-x-2' : 'gap-x-3 sm:gap-x-4'
          }`}
        >
          {/* Radio (selection mode only) */}
          {selectionMode && (
            <div
              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                selected ? 'border-(--color-links)' : 'border-gray-300'
              }`}
            >
              {selected && <div className="w-2 h-2 rounded-full bg-(--color-links)" />}
            </div>
          )}

          {/* Airline */}
          <div
            className={`order-1 flex items-center gap-2 min-w-0 flex-1 sm:flex-none sm:flex-shrink ${
              selectionMode ? 'sm:basis-[110px]' : 'sm:basis-[160px]'
            }`}
          >
            <AirlineLogo
              code={flight.airlineCode}
              name={flight.airlineName.split('|')[0]}
              size={selectionMode ? 32 : 36}
              maxAspect={selectionMode ? 1.6 : 2.25}
              fallback={
                <div
                  className={`${selectionMode ? 'w-8 h-8' : 'w-9 h-9'} rounded ${colors.bg} ${colors.border} border flex items-center justify-center flex-shrink-0`}
                >
                  <span className={`text-[10px] font-bold ${colors.text}`}>
                    {flight.airlineCode}
                  </span>
                </div>
              }
            />
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-gray-900 truncate leading-tight">
                {flight.airlineName.split('|')[0]}
              </div>
              <div className="text-[11px] text-gray-500 leading-tight truncate">
                {flightCode}
              </div>
              {flight.operatingAirlineCode && (
                <div className="text-[10px] text-gray-500 leading-tight truncate">
                  Operated by {flight.operatingAirlineCode}
                </div>
              )}
            </div>
          </div>

          {/* Times: full-width row on phones, inline from sm up */}
          <div className="order-3 sm:order-2 w-full sm:w-auto sm:flex-1 flex items-center gap-3 sm:gap-4 min-w-0">
          {/* Departure */}
          <div className="text-center flex-shrink-0 min-w-0">
            <div
              className={`${selectionMode ? 'text-base' : 'text-lg'} font-bold text-gray-900 leading-tight`}
            >
              {formatTime(flight.departureTime)}
            </div>
            <div
              className={`text-[11px] text-gray-500 leading-tight truncate ${
                selectionMode ? 'max-w-[70px]' : 'max-w-[90px]'
              }`}
            >
              {fromCity}
            </div>
            <div className="text-[10px] text-gray-500 leading-tight whitespace-nowrap">
              {formatDay(flight.departureTime)}
              {depTerminal && ` · ${depTerminal}`}
            </div>
          </div>

          {/* Duration + plane */}
          <div
            className={`flex-1 flex flex-col items-center px-1 min-w-0 ${
              selectionMode ? 'basis-[60px]' : 'basis-[90px]'
            }`}
          >
            <div className="text-[11px] text-gray-500 font-medium leading-tight whitespace-nowrap">
              {formatDuration(flight.duration)}
            </div>
            <div className="w-full flex items-center my-0.5">
              <div className="h-[1px] flex-1 border-t border-dashed border-gray-300" />
              <svg
                className="w-3.5 h-3.5 text-gray-500 flex-shrink-0 mx-0.5"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
              <div className="h-[1px] flex-1 border-t border-dashed border-gray-300" />
            </div>
            <div className="text-[11px] text-gray-500 leading-tight text-center truncate w-full">
              {stopsText}
              {connectionInfo}
            </div>
          </div>

          {/* Arrival */}
          <div className="text-center flex-shrink-0 min-w-0">
            <div
              className={`${selectionMode ? 'text-base' : 'text-lg'} font-bold text-gray-900 leading-tight whitespace-nowrap`}
            >
              {formatTime(flight.arrivalTime)}
              {nextDay && (
                <span className="text-[9px] text-red-600 ml-0.5 align-top">
                  +1
                </span>
              )}
            </div>
            <div
              className={`text-[11px] text-gray-500 leading-tight truncate ${
                selectionMode ? 'max-w-[70px]' : 'max-w-[90px]'
              }`}
            >
              {toCity}
            </div>
            <div className="text-[10px] text-gray-500 leading-tight whitespace-nowrap">
              {formatDay(flight.arrivalTime)}
              {arrTerminal && ` · ${arrTerminal}`}
            </div>
          </div>
          </div>

          {/* Seats: top-right on phones */}
          {flight.seats > 0 && (
            <div className="order-2 sm:order-3 flex flex-col items-center flex-shrink-0">
              <Image
                src="/seat.png"
                alt="Seat"
                width={selectionMode ? 16 : 20}
                height={selectionMode ? 16 : 20}
                className="opacity-80"
              />
              <span
                className={`text-[10px] font-semibold whitespace-nowrap ${
                  flight.seats <= 9 ? 'text-red-600' : 'text-gray-600'
                }`}
              >
                {flight.seats} Left
              </span>
            </div>
          )}

          {/* Price: bottom-left on phones */}
          <div className="order-4 mr-auto sm:mr-0 text-left sm:text-right flex-shrink-0">
            <GrossNetPrice
              stacked={selectionMode}
              className={selectionMode ? 'text-base' : 'text-lg'}
              gross={formatCurrency(flight.grossFare, currency)}
              net={flight.netPrice === undefined ? undefined : formatCurrency(flight.netPrice, currency)}
            />
          </div>

          {/* Action button */}
          {!selectionMode && (
            <div className="order-5 flex flex-col items-stretch gap-1.5 flex-shrink-0">
              <span className="flex flex-col" onClick={(e) => e.stopPropagation()}>
                <BookButton onClick={() => handleBook()}>View Fare</BookButton>
              </span>
              {!!flight.holdMinutes && (
                <span className="flex flex-col" onClick={(e) => e.stopPropagation()}>
                  <SecondaryButton onClick={() => handleBook(true)}>Hold Fare</SecondaryButton>
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDetails(!showDetails);
                }}
                className="self-end text-[11px] text-(--color-links) hover:underline font-medium"
              >
                + Details
              </button>
            </div>
          )}
        </div>

        {/* Included baggage, straight from the API. No refundability label:
            Benzy's yes/no flag can contradict the fare rules, which the
            details panel shows in full. */}
        {(bag.checkIn || bag.cabin || !!flight.holdMinutes) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-gray-600">
            {bag.checkIn && (
              <span className="inline-flex items-center gap-1 rounded border border-gray-200 px-1.5 py-0.5">
                Check-in {bag.checkIn}
              </span>
            )}
            {bag.cabin && (
              <span className="inline-flex items-center gap-1 rounded border border-gray-200 px-1.5 py-0.5">
                Cabin {bag.cabin}
              </span>
            )}
            {!!flight.holdMinutes && (
              <span className="inline-flex items-center gap-1 rounded border border-(--color-links)/30 bg-(--color-primary-tint) px-1.5 py-0.5 text-(--color-links)">
                Hold for {formatHoldLength(flight.holdMinutes)}, pay later
              </span>
            )}
          </div>
        )}

        {/* Footer: API inclusions only (no assumed "chargeable" text) + details */}
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-1 text-[11px] text-gray-500 min-w-0">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="truncate">
              {flight.mealsIncluded && 'Meal included'}
              {flight.pieceDescription && (
                <span className="text-gray-500">{flight.mealsIncluded ? ' · ' : ''}{flight.pieceDescription}</span>
              )}{' '}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDetails(!showDetails);
                }}
                className="text-(--color-links) hover:underline font-medium"
              >
                {flight.mealsIncluded || flight.pieceDescription ? '(More)' : 'Fare rules & baggage'}
              </button>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
            {flight.isBusStation && (
              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                Bus
              </span>
            )}
            {selectionMode && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDetails(!showDetails);
                }}
                className="text-[11px] text-(--color-links) hover:underline font-semibold"
              >
                {showDetails ? '− Details' : '+ Details'}
              </button>
            )}
          </div>
        </div>

        {/* Per-flight advisory notice */}
        {flight.notice && (
          <div className="mt-1.5 flex items-start gap-1 text-[11px] text-amber-700">
            <svg className="w-3 h-3 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
            <span>{flight.notice}</span>
          </div>
        )}
      </div>
      {showDetails && (
        <FlightDetails flight={flight} currency={currency} tui={tui} />
      )}
    </div>
  );
};
