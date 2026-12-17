'use client';

import { useState, useSyncExternalStore } from 'react';
import { viewerTimeLabel, viewerTimeZone } from '@/lib/local-time';

const noSubscribe = () => () => {};

/**
 * The visitor's own timezone, read from their device (null during server
 * render and hydration, so the server's timezone never leaks into the page).
 */
function useViewerTimeZone(): string | null {
  return useSyncExternalStore(noSubscribe, viewerTimeZone, () => null);
}

/**
 * Small "i" next to a flight time: shows the same moment in the visitor's own
 * timezone. Hover or focus on desktop, tap on mobile. Renders nothing when the
 * airport keeps the visitor's clock, or its timezone is unknown.
 */
export const ViewerTimeInfo = ({
  time,
  timezone,
  align = 'left',
}: {
  time: string;
  timezone?: string | null;
  align?: 'left' | 'right';
}) => {
  const viewerTz = useViewerTimeZone();
  const [open, setOpen] = useState(false);
  const label = viewerTimeLabel(time, timezone, viewerTz);
  if (!label) return null;

  return (
    <span
      className="relative inline-flex align-middle ml-1.5"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`In your time: ${label}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="w-4 h-4 rounded-full border border-sky-300 text-sky-600 text-[10px] font-bold leading-none flex items-center justify-center hover:bg-sky-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        i
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute top-full mt-1 z-20 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] font-medium text-white shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          Your time: {label}
        </span>
      )}
    </span>
  );
};

type TimedSegment = {
  departureTime: string;
  arrivalTime: string;
  departureTimezone?: string;
  arrivalTimezone?: string;
};

/** One-line note under an itinerary: every time shown is the airport's own. */
export const LocalTimesNote = ({ segments }: { segments: TimedSegment[] }) => {
  const viewerTz = useViewerTimeZone();
  // Mention the "i" only when at least one time actually has one.
  const hasInfo = segments.some(
    (s) =>
      viewerTimeLabel(s.departureTime, s.departureTimezone, viewerTz) ||
      viewerTimeLabel(s.arrivalTime, s.arrivalTimezone, viewerTz),
  );
  return (
    <p className="text-[11px] text-gray-500 flex items-start gap-1.5">
      <svg className="w-3.5 h-3.5 mt-px text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span>
        All times are local to each airport.
        {hasInfo && (
          <>
            {' '}Tap <span className="font-semibold">i</span> next to a time to see it in your time zone.
          </>
        )}
      </span>
    </p>
  );
};
