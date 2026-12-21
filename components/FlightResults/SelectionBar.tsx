'use client';

import { moneyDigits } from '@/lib/money';
import type { FlightResult } from '@/lib/flights-api';
import { BookButton, GrossNetPrice, SecondaryButton } from '@/components/Results/ui';

interface SelectionBarProps {
  selectedOnward: FlightResult | null;
  selectedReturn: FlightResult | null;
  currency: string;
  onBook: () => void;
  /** Shown only when both chosen flights can be held. */
  onHold: () => void;
  onShowOnwardDetails?: () => void;
  onShowReturnDetails?: () => void;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDuration(d: string) {
  if (d.startsWith('PT')) {
    const h = d.match(/(\d+)H/)?.[1] || '0';
    const m = d.match(/(\d+)M/)?.[1] || '0';
    return `${h}h ${m}m`;
  }
  const h = d.match(/(\d+)\s*h/)?.[1] || '0';
  const m = d.match(/(\d+)\s*m/)?.[1] || '0';
  return `${h}h ${m}m`;
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    ...moneyDigits(amount),
  }).format(amount);
}

const PlaneIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24">
    <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
  </svg>
);

interface PaneProps {
  flight: FlightResult | null;
  label: 'Onward' | 'Return';
  currency: string;
}

const FlightPane = ({ flight, label, currency }: PaneProps) => {
  const pillColor =
    label === 'Onward'
      ? 'bg-(--color-primary-button) text-white'
      : 'bg-(--color-ink) text-white';

  if (!flight) {
    return (
      <div className="relative flex-1 min-w-0 border border-dashed border-slate-300 rounded-xl px-4 py-4 bg-white">
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10">
          <span
            className={`${pillColor} text-[10px] font-bold uppercase tracking-wide px-3 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm`}
          >
            <PlaneIcon className="w-2.5 h-2.5" />
            {label}
          </span>
        </div>
        <div className="text-sm text-gray-500 text-center mt-1">
          Select {label.toLowerCase()} flight
        </div>
      </div>
    );
  }

  const stopsText =
    flight.stops === 0
      ? 'Non stop'
      : `${flight.stops} stop${flight.stops > 1 ? 's' : ''}`;
  const fromCity = flight.from.split('|')[0].trim();
  const toCity = flight.to.split('|')[0].trim();
  const flightCode = `${flight.airlineCode}-${flight.flightNo.replace(flight.airlineCode, '').trim()}`;
  const airline = flight.airlineName.split('|')[0];

  return (
    <div className="relative flex-1 min-w-0 border border-(--color-tertiary-button) rounded-xl px-4 py-3 bg-white">
      {/* Pill */}
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10">
        <span
          className={`${pillColor} text-[10px] font-bold uppercase tracking-wide px-3 py-0.5 rounded-full inline-flex items-center gap-1 shadow-sm`}
        >
          <PlaneIcon className="w-2.5 h-2.5" />
          {label}
        </span>
      </div>

      <div className="flex items-center gap-3 min-w-0">
        {/* Airline */}
        <div className="flex flex-col min-w-0 flex-shrink-0 max-w-[140px]">
          <div className="text-sm font-semibold text-(--color-foreground) truncate leading-tight">
            {airline}
          </div>
          <div className="text-[11px] text-gray-500 leading-tight truncate">
            {flightCode}
          </div>
        </div>

        {/* Departure */}
        <div className="flex flex-col items-start flex-shrink-0">
          <div className="text-base font-bold text-(--color-foreground) leading-tight">
            {formatTime(flight.departureTime)}
          </div>
          <div className="text-[11px] text-gray-500 leading-tight truncate max-w-[110px]">
            {fromCity}
          </div>
        </div>

        {/* Duration line */}
        <div className="flex-1 flex flex-col items-center min-w-[80px] px-1">
          <div className="text-[11px] text-gray-500 font-medium whitespace-nowrap leading-tight">
            {formatDuration(flight.duration)}
          </div>
          <div className="w-full flex items-center my-0.5">
            <div className="h-[1px] flex-1 border-t border-dashed border-gray-300" />
            <PlaneIcon className="w-3.5 h-3.5 text-gray-500 mx-0.5" />
            <div className="h-[1px] flex-1 border-t border-dashed border-gray-300" />
          </div>
          <div className="text-[11px] text-gray-500 leading-tight whitespace-nowrap">
            {stopsText}
          </div>
        </div>

        {/* Arrival */}
        <div className="flex flex-col items-start flex-shrink-0">
          <div className="text-base font-bold text-(--color-foreground) leading-tight">
            {formatTime(flight.arrivalTime)}
          </div>
          <div className="text-[11px] text-gray-500 leading-tight truncate max-w-[110px]">
            {toCity}
          </div>
        </div>

        {/* Price */}
        <div className="text-right flex-shrink-0">
          <GrossNetPrice
            className="text-base"
            gross={formatCurrency(flight.grossFare, currency)}
            net={flight.netPrice === undefined ? undefined : formatCurrency(flight.netPrice, currency)}
          />
        </div>
      </div>
    </div>
  );
};

export const SelectionBar = ({
  selectedOnward,
  selectedReturn,
  currency,
  onBook,
  onHold,
}: SelectionBarProps) => {
  const grossTotal =
    (selectedOnward?.grossFare || 0) + (selectedReturn?.grossFare || 0);
  const netTotal =
    (selectedOnward?.netPrice ?? selectedOnward?.grossFare ?? 0) +
    (selectedReturn?.netPrice ?? selectedReturn?.grossFare ?? 0);
  const canBook = !!selectedOnward && !!selectedReturn;
  const canHold = !!selectedOnward?.holdMinutes && !!selectedReturn?.holdMinutes;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-(--color-tertiary-button) shadow-[0_-8px_24px_rgba(14,34,56,0.08)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
          <FlightPane flight={selectedOnward} label="Onward" currency={currency} />
          <FlightPane flight={selectedReturn} label="Return" currency={currency} />
        </div>
        <div className="flex items-center gap-4 flex-shrink-0">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wide text-gray-500 leading-tight">
              Total
            </div>
            {canBook ? (
              <GrossNetPrice
                className="text-xl"
                gross={formatCurrency(grossTotal, currency)}
                net={formatCurrency(netTotal, currency)}
              />
            ) : (
              <div className="text-xl font-bold text-(--color-foreground) leading-tight">-</div>
            )}
          </div>
          {canHold && <SecondaryButton onClick={onHold}>Hold Fare</SecondaryButton>}
          <div className="flex flex-col items-center gap-1">
            <BookButton onClick={onBook} disabled={!canBook}>
              Book Now
            </BookButton>
            <button
              type="button"
              disabled={!canBook}
              onClick={onBook}
              className="text-[11px] text-(--color-links) hover:underline font-medium disabled:text-gray-300 disabled:no-underline disabled:cursor-not-allowed"
            >
              Flight Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
