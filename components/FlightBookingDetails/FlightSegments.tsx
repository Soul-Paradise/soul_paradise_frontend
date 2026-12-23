'use client';

import { useAccordion } from '@/lib/accordion';
import type { SegmentDetail } from '@/lib/flights-api';
import { elapsedMinutes } from '@/lib/local-time';
import { LocalTimesNote } from './LocalTime';
import { SegmentItinerary } from './SegmentItinerary';

interface FlightSegmentsProps {
  segments: SegmentDetail[];
}

function formatDateShort(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  });
}

// Each time is local to its own airport, so durations are worked out on the
// real instants (airport timezones from the backend), not by subtracting
// clock times across zones.
function legDuration(first: SegmentDetail, last: SegmentDetail) {
  const totalMin = elapsedMinutes(
    first.departureTime,
    first.departureTimezone,
    last.arrivalTime,
    last.arrivalTimezone,
  );
  if (totalMin === null) return '';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function cabinLabel(cabin: string) {
  const map: Record<string, string> = {
    E: 'Economy',
    PE: 'Premium Economy',
    B: 'Business',
    F: 'First',
  };
  return map[cabin] || cabin || 'Economy';
}

const Arrow = ({ className = '' }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 20 20">
    <path
      fillRule="evenodd"
      d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
      clipRule="evenodd"
    />
  </svg>
);

interface LegSummaryProps {
  segments: SegmentDetail[];
  label: 'Onward' | 'Return';
}

// No refundability label here: Benzy's yes/no Refundable flag can contradict
// the airline's fare rules, which the sidebar shows in full.

const LegSummary = ({ segments, label }: LegSummaryProps) => {
  if (segments.length === 0) return null;
  const first = segments[0];
  const last = segments[segments.length - 1];
  const stops = segments.length - 1;
  const stopText = stops === 0 ? 'Non Stop' : `${stops} Stop${stops > 1 ? 's' : ''}`;
  const cabin = cabinLabel(first.cabin);
  const accent = label === 'Onward' ? 'text-sky-600' : 'text-violet-600';

  return (
    <div className="flex-1 min-w-0 max-w-full bg-sky-50/50 border border-sky-100 rounded-xl p-4 overflow-hidden">
      <div className="flex items-center gap-2 text-base font-bold text-(--color-foreground) min-w-0">
        <span className="flex-shrink-0">{first.from}</span>
        <Arrow className={`w-4 h-4 ${accent} flex-shrink-0`} />
        <span className="flex-shrink-0">{last.to}</span>
      </div>
      <div className="mt-2 text-[12px] text-gray-600 flex items-center gap-1.5 flex-wrap">
        <span>{stopText}</span>
        <span className="text-gray-300">|</span>
        <span>{cabin}</span>
      </div>
      <div className="mt-1 text-[12px] text-gray-600 flex items-center gap-1.5 flex-wrap">
        <span>{formatDateShort(first.departureTime)}</span>
        <span className="text-gray-300">|</span>
        <span>Duration {legDuration(first, last)}</span>
      </div>
    </div>
  );
};

interface LegDetailedProps {
  segments: SegmentDetail[];
  label: 'Onward' | 'Return';
}

const LegDetailed = ({ segments, label }: LegDetailedProps) => {
  if (segments.length === 0) return null;
  const first = segments[0];
  const last = segments[segments.length - 1];
  const stops = segments.length - 1;
  const stopText = stops === 0 ? 'Non Stop' : `${stops} Stop${stops > 1 ? 's' : ''}`;
  const accent = label === 'Onward' ? 'text-sky-600' : 'text-violet-600';

  return (
    <div className="bg-white rounded-2xl border border-(--color-tertiary-button) shadow-sm overflow-hidden w-full max-w-full min-w-0">
      {/* Leg header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4 flex-wrap min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <span>{first.from}</span>
            <Arrow className={`w-4 h-4 ${accent}`} />
            <span>{last.to}</span>
          </div>
          <div className="mt-1 text-[12px] text-gray-500 flex items-center gap-2 flex-wrap">
            <span>· {formatDateShort(first.departureTime)}</span>
            <span>· Duration {legDuration(first, last)}</span>
            <span>· {stopText}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              // The rules accordion renders in both the mobile and desktop
              // sidebars; scroll to whichever one is laid out.
              const target = Array.from(
                document.querySelectorAll<HTMLElement>('[data-fare-rules]'),
              ).find((el) => el.offsetParent !== null);
              target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="text-[12px] font-medium text-sky-700 hover:underline"
          >
            <span className="inline-flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Fare Rules
            </span>
          </button>
        </div>
      </div>

      <SegmentItinerary segments={segments} />
    </div>
  );
};

export const FlightSegments = ({ segments }: FlightSegmentsProps) => {
  const [expanded, setExpanded] = useAccordion('flight-segments');

  // Prefer the backend-provided direction tag; otherwise infer the split.
  // Heuristic: a round-trip has first.from === last.to. The boundary between
  // onward and return is the segment pair with the largest ground gap (the
  // stay at the destination, typically hours/days vs. minutes for layovers).
  const tagged = segments.some((s) => s.direction);
  let onward: SegmentDetail[] = segments;
  let ret: SegmentDetail[] = [];

  if (tagged) {
    onward = segments.filter((s) => (s.direction ?? 'ONWARD') === 'ONWARD');
    ret = segments.filter((s) => s.direction === 'RETURN');
  } else if (
    segments.length > 1 &&
    segments[0].from?.toUpperCase() === segments[segments.length - 1].to?.toUpperCase()
  ) {
    let splitAt = -1;
    let maxGap = 0;
    for (let i = 0; i < segments.length - 1; i++) {
      const gap =
        new Date(segments[i + 1].departureTime).getTime() -
        new Date(segments[i].arrivalTime).getTime();
      if (gap > maxGap) {
        maxGap = gap;
        splitAt = i;
      }
    }
    if (splitAt >= 0) {
      onward = segments.slice(0, splitAt + 1);
      ret = segments.slice(splitAt + 1);
    }
  }

  const isRoundTrip = ret.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-(--color-tertiary-button) shadow-sm p-4 sm:p-5 w-full max-w-full min-w-0 overflow-hidden">
      {/* Collapsed two-pane summary */}
      <div className="relative">
        <div
          className={`flex flex-col ${isRoundTrip ? 'md:flex-row' : ''} items-stretch gap-3`}
        >
          <LegSummary segments={onward} label="Onward" />
          {isRoundTrip && <LegSummary segments={ret} label="Return" />}
        </div>

      </div>

      {/* Local-times note + View all details toggle */}
      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        <LocalTimesNote segments={segments} />
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-sky-700 hover:underline"
        >
          <svg
            className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
          {expanded ? 'Hide details' : 'View all details'}
        </button>
      </div>

      {/* Expanded per-leg details */}
      {expanded && (
        <div className="mt-3 space-y-4">
          <LegDetailed segments={onward} label="Onward" />
          {isRoundTrip && <LegDetailed segments={ret} label="Return" />}
        </div>
      )}
    </div>
  );
};
