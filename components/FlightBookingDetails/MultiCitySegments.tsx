'use client';

import type { SegmentDetail } from '@/lib/flights-api';
import { elapsedMinutes } from '@/lib/local-time';
import { LocalTimesNote } from './LocalTime';
import { SegmentItinerary } from './SegmentItinerary';

interface MultiCitySegmentsProps {
  segments: SegmentDetail[];
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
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

const Arrow = ({ className = '' }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 20 20">
    <path
      fillRule="evenodd"
      d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
      clipRule="evenodd"
    />
  </svg>
);

/**
 * Groups pricing segments by their `legIndex` (falling back to contiguous
 * order) and renders each hop of a multi-city itinerary as its own card, with
 * connection banners between segments *within* a leg.
 */
function groupByLeg(segments: SegmentDetail[]): SegmentDetail[][] {
  const groups = new Map<number, SegmentDetail[]>();
  segments.forEach((seg, i) => {
    const key = seg.legIndex ?? i;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(seg);
  });
  return [...groups.keys()].sort((a, b) => a - b).map((k) => groups.get(k)!);
}

const LegCard = ({ segments, index }: { segments: SegmentDetail[]; index: number }) => {
  if (segments.length === 0) return null;
  const first = segments[0];
  const last = segments[segments.length - 1];
  const stops = segments.length - 1;
  const stopText = stops === 0 ? 'Non Stop' : `${stops} Stop${stops > 1 ? 's' : ''}`;

  return (
    <div className="bg-white rounded-2xl border border-(--color-tertiary-button) shadow-sm overflow-hidden w-full max-w-full min-w-0">
      {/* Leg header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4 flex-wrap min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <span className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mr-1">
              Flight {index + 1}
            </span>
            <span>{first.from}</span>
            <Arrow className="w-4 h-4 text-sky-600" />
            <span>{last.to}</span>
          </div>
          <div className="mt-1 text-[12px] text-gray-500 flex items-center gap-2 flex-wrap">
            <span>{formatDate(first.departureTime)}</span>
            <span>· Duration {legDuration(first, last)}</span>
            <span>· {stopText}</span>
          </div>
        </div>
      </div>

      <SegmentItinerary segments={segments} />
    </div>
  );
};

export const MultiCitySegments = ({ segments }: MultiCitySegmentsProps) => {
  const legs = groupByLeg(segments);

  return (
    <div className="space-y-4">
      {legs.map((legSegs, i) => (
        <LegCard key={i} segments={legSegs} index={i} />
      ))}
      <LocalTimesNote segments={segments} />
    </div>
  );
};
