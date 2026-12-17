/**
 * Flight times come from the supplier as zone-less local times
 * ("2026-12-21T05:25:00" = 05:25 at that airport). The backend adds each
 * airport's IANA timezone (departureTimezone / arrivalTimezone), falling back
 * to "UTC" when it does not know the airport.
 */

/** Wall-clock parts of a UTC instant in a timezone, as a UTC-epoch number. */
function wallClockMs(utcMs: number, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
}

/**
 * The real instant (UTC ms) of a local airport time, or null when the time or
 * timezone can't be read.
 */
export function localToUtcMs(localIso: string, tz?: string | null): number | null {
  const m = (localIso || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m || !tz) return null;
  const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  try {
    // Guess the offset at that moment, then correct once (handles DST edges).
    let utc = asUtc - (wallClockMs(asUtc, tz) - asUtc);
    utc = asUtc - (wallClockMs(utc, tz) - utc);
    return utc;
  } catch {
    return null; // unknown timezone name
  }
}

/** The visitor's own timezone from their device, e.g. "Asia/Kolkata". */
export function viewerTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * "07:40 IST, Mon 21 Dec" - a local airport time shown in the viewer's own
 * timezone - or null when there is nothing useful to show: the airport keeps
 * the same clock as the viewer at that moment, or its timezone is unknown
 * (the backend's "UTC" fallback can't be trusted).
 */
export function viewerTimeLabel(
  localIso: string,
  tz: string | undefined | null,
  viewerTz: string | null,
): string | null {
  if (!tz || tz === 'UTC' || !viewerTz) return null;
  const utc = localToUtcMs(localIso, tz);
  if (utc === null) return null;
  // Same wall clock for the viewer as at the airport: nothing to convert.
  if (wallClockMs(utc, tz) === wallClockMs(utc, viewerTz)) return null;
  const d = new Date(utc);
  const time = d.toLocaleTimeString('en-IN', { timeZone: viewerTz, hour: '2-digit', minute: '2-digit', hour12: false });
  const date = d.toLocaleDateString('en-IN', { timeZone: viewerTz, weekday: 'short', day: 'numeric', month: 'short' });
  const zone =
    new Intl.DateTimeFormat('en-IN', { timeZone: viewerTz, timeZoneName: 'short' })
      .formatToParts(d)
      .find((p) => p.type === 'timeZoneName')?.value || viewerTz;
  return `${time} ${zone}, ${date}`;
}

/**
 * Minutes between a departure and a later arrival, each in its own airport's
 * time. Falls back to plain subtraction when a timezone is unknown.
 */
export function elapsedMinutes(
  depIso: string,
  depTz: string | undefined | null,
  arrIso: string,
  arrTz: string | undefined | null,
): number | null {
  const known = (tz?: string | null) => !!tz && tz !== 'UTC';
  let ms: number;
  if (known(depTz) && known(arrTz)) {
    const a = localToUtcMs(depIso, depTz);
    const b = localToUtcMs(arrIso, arrTz);
    if (a === null || b === null) return null;
    ms = b - a;
  } else {
    ms = new Date(arrIso).getTime() - new Date(depIso).getTime();
  }
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.round(ms / 60000);
}
