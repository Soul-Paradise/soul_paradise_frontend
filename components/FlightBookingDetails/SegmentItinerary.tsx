'use client';

import { Fragment } from 'react';
import { ArrowRightLeft, Briefcase, Clock, Luggage, Utensils } from 'lucide-react';
import { AirlineLogo } from '@/components/AirlineLogo';
import type { PaxFreeBaggage, SegmentDetail } from '@/lib/flights-api';
import { elapsedMinutes } from '@/lib/local-time';
import { ViewerTimeInfo } from './LocalTime';

/**
 * One leg's flights, segment by segment: airline facts on the left, a
 * departure → arrival timeline in the middle and the free baggage for every
 * passenger type on the right, with a "change planes" divider between
 * connecting flights. Shared by the one-way/round-trip and multi-city cards.
 */

const PAX_LABEL: Record<PaxFreeBaggage['paxType'], string> = {
  ADT: 'Adult',
  CHD: 'Child',
  INF: 'Infant',
};

const CABIN_LABEL: Record<string, string> = {
  E: 'Economy',
  PE: 'Premium Economy',
  B: 'Business',
  F: 'First',
};

function cabinLabel(cabin: string) {
  return CABIN_LABEL[cabin] || cabin || 'Economy';
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function hm(totalMin: number | null) {
  if (totalMin === null || totalMin < 0) return '';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

/** Benzy sends "PT13H15M", "13h 15m" or similar; fall back to the real elapsed time. */
function segmentDuration(seg: SegmentDetail) {
  const d = (seg.duration || '').trim();
  const h = d.match(/(\d+)\s*H/i)?.[1];
  const m = d.match(/(\d+)\s*m/i)?.[1];
  if (h || m) return hm(Number(h || 0) * 60 + Number(m || 0));
  return hm(elapsedMinutes(seg.departureTime, seg.departureTimezone, seg.arrivalTime, seg.arrivalTimezone));
}

/** Calendar days between two airport-local times ("2027-02-16T10:20:00"). */
function dayShift(fromIso: string, toIso: string) {
  const day = (iso: string) => {
    const [y, mo, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(y, (mo || 1) - 1, d || 1);
  };
  return Math.round((day(toIso) - day(fromIso)) / 86_400_000);
}

// Benzy airport names are "Airport|City" ("Indira Gandhi International|New Delhi").
function cityOf(name: string, code: string) {
  const [airport, city] = (name || '').split('|').map((p) => p.trim());
  return city || airport || code;
}

function airportOf(name: string) {
  const [airport, city] = (name || '').split('|').map((p) => p.trim());
  return city ? airport || '' : '';
}

/** Terminals arrive as "3", "T3" or "Terminal 3". */
function terminalLabel(t: string) {
  const v = (t || '').trim().replace(/^(terminal|t)\s*/i, '');
  return v ? `Terminal ${v}` : '';
}

function flightCode(seg: SegmentDetail) {
  const no = (seg.flightNo || '').trim();
  const code = (seg.airlineCode || '').toUpperCase();
  return code && !no.toUpperCase().startsWith(code) ? `${code} ${no}` : no;
}

/** "0 Kg" means none is included; null means the airline didn't publish it. */
function allowance(v: string | null | undefined) {
  if (!v) return { text: 'As per airline', muted: true };
  if (/^0+(\.0+)?\s*(kg|kgs|lb|lbs|pc|pcs|pieces?)?$/i.test(v.trim())) return { text: 'Nil', muted: true };
  return { text: v, muted: false };
}

function freeBaggageRows(seg: SegmentDetail): PaxFreeBaggage[] {
  if (seg.freeBaggage?.length) return seg.freeBaggage;
  return [{ paxType: 'ADT', checkIn: seg.baggage ?? null, cabin: seg.cabinBaggage ?? null }];
}

const Fact = ({ label, value }: { label: string; value: string }) => (
  <div className="py-1.5 border-b border-(--color-tertiary-button) last:border-b-0">
    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-(--color-inactive)">{label}</dt>
    <dd className="text-[13px] font-semibold text-(--color-foreground)">{value}</dd>
  </div>
);

const AirlineColumn = ({ seg }: { seg: SegmentDetail }) => (
  <div className="min-w-0">
    <div className="flex items-center gap-2.5">
      <AirlineLogo
        code={seg.airlineCode}
        name={seg.airline}
        size={36}
        fallback={
          <div className="w-9 h-9 rounded-lg bg-(--color-primary-tint) flex items-center justify-center text-[10px] font-bold text-(--color-links) flex-shrink-0">
            {seg.airlineCode}
          </div>
        }
      />
      <div className="min-w-0">
        <div className="text-sm font-bold text-(--color-foreground) leading-tight">{seg.airline}</div>
        <div className="text-[12px] font-semibold text-(--color-inactive)">{flightCode(seg)}</div>
      </div>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-x-4 sm:grid-cols-3 lg:grid-cols-1">
      {(seg.aircraft || seg.equipmentType) && <Fact label="Aircraft" value={seg.aircraft || seg.equipmentType || ''} />}
      <Fact label="Travel class" value={cabinLabel(seg.cabin)} />
      {seg.operatingAirlineCode && <Fact label="Operated by" value={seg.operatingAirlineCode} />}
    </dl>
    {seg.mealsIncluded && (
      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
        <Utensils className="w-3 h-3" /> Meal included
      </span>
    )}
  </div>
);

const Stop = ({
  time,
  timezone,
  date,
  shift,
  code,
  name,
  terminal,
}: {
  time: string;
  timezone?: string;
  date: string;
  shift?: number;
  code: string;
  name: string;
  terminal: string;
}) => {
  const airport = airportOf(name);
  return (
    <>
      <div className="text-right">
        <div className="text-xl sm:text-2xl font-extrabold text-(--color-foreground) leading-none tabular-nums">
          {formatTime(time)}
          <ViewerTimeInfo time={time} timezone={timezone} align="right" />
        </div>
        <div className="mt-1 text-[11px] text-(--color-inactive) whitespace-nowrap">{date}</div>
        {!!shift && shift > 0 && (
          <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
            {shift === 1 ? 'Next day' : `+${shift} days`}
          </span>
        )}
      </div>
      <div className="flex justify-center pt-1">
        <span className="relative z-10 block h-3.5 w-3.5 rounded-full border-[3px] border-(--color-links) bg-white" />
      </div>
      <div className="min-w-0 pb-1">
        <div className="text-[15px] font-bold text-(--color-foreground) leading-tight">
          {cityOf(name, code)} <span className="text-(--color-links)">[{code}]</span>
        </div>
        <div className="mt-0.5 text-[12px] text-(--color-inactive) leading-snug">
          {[airport, terminalLabel(terminal)].filter(Boolean).join(' · ') || '\u00a0'}
        </div>
      </div>
    </>
  );
};

const Timeline = ({ seg }: { seg: SegmentDetail }) => {
  const shift = dayShift(seg.departureTime, seg.arrivalTime);
  return (
    <div className="relative grid grid-cols-[76px_20px_minmax(0,1fr)] sm:grid-cols-[92px_24px_minmax(0,1fr)] gap-x-2 min-w-0">
      {/* Dashed rail from the departure dot to the arrival dot */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-3 bottom-8 left-[calc(76px+0.5rem+10px)] sm:left-[calc(92px+0.5rem+12px)] -translate-x-1/2 border-l-2 border-dashed border-(--color-links)/40"
      />
      <Stop
        time={seg.departureTime}
        timezone={seg.departureTimezone}
        date={formatDate(seg.departureTime)}
        code={seg.from}
        name={seg.fromName}
        terminal={seg.departureTerminal}
      />

      {/* Flying time (and any technical stop) between the two dots */}
      <div />
      <div />
      <div className="py-4 space-y-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-(--color-primary-tint) px-2.5 py-1 text-[12px] font-bold text-(--color-links)">
          <Clock className="w-3.5 h-3.5" /> {segmentDuration(seg)}
        </span>
        {seg.hops?.map((hop, i) => (
          <div key={i} className="text-[11px] text-amber-800">
            Technical stop at <span className="font-semibold">{cityOf(hop.arrivalName, hop.arrivalCode)} [{hop.arrivalCode}]</span>
            {hop.arrivalTime && <> · {formatTime(hop.arrivalTime)}</>}
            {hop.departureTime && <>–{formatTime(hop.departureTime)}</>}
          </div>
        ))}
      </div>

      <Stop
        time={seg.arrivalTime}
        timezone={seg.arrivalTimezone}
        date={formatDate(seg.arrivalTime)}
        shift={shift}
        code={seg.to}
        name={seg.toName}
        terminal={seg.arrivalTerminal}
      />
    </div>
  );
};

const BaggageList = ({
  title,
  icon: Icon,
  rows,
  pick,
}: {
  title: string;
  icon: typeof Luggage;
  rows: PaxFreeBaggage[];
  pick: (r: PaxFreeBaggage) => string | null;
}) => (
  <div>
    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-(--color-inactive)">
      <Icon className="w-3.5 h-3.5" /> {title}
    </div>
    <ul className="mt-1.5 space-y-1">
      {rows.map((r) => {
        const a = allowance(pick(r));
        return (
          <li key={r.paxType} className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="text-(--color-foreground)">{PAX_LABEL[r.paxType]}</span>
            <span className={a.muted ? 'text-(--color-inactive)' : 'font-bold text-(--color-foreground)'}>{a.text}</span>
          </li>
        );
      })}
    </ul>
  </div>
);

const BaggageBox = ({ seg }: { seg: SegmentDetail }) => {
  const rows = freeBaggageRows(seg);
  return (
    <div className="rounded-xl border border-(--color-tertiary-button) bg-(--color-background) p-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-(--color-tertiary-button)">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
          <Luggage className="w-4 h-4" />
        </span>
        <div className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-(--color-foreground) leading-tight">
          Free baggage
        </div>
      </div>
      <div className="mt-3 space-y-3.5">
        <BaggageList title="Check-in" icon={Luggage} rows={rows} pick={(r) => r.checkIn} />
        {seg.pieceDescription && <p className="-mt-2 text-[11px] text-(--color-inactive)">{seg.pieceDescription}</p>}
        <div className="border-t border-dashed border-(--color-tertiary-button)" />
        <BaggageList title="Cabin" icon={Briefcase} rows={rows} pick={(r) => r.cabin} />
      </div>
    </div>
  );
};

const ChangePlanes = ({ prev, next }: { prev: SegmentDetail; next: SegmentDetail }) => {
  const gap = hm(elapsedMinutes(prev.arrivalTime, prev.arrivalTimezone, next.departureTime, next.departureTimezone));
  const airportChange = prev.to && next.from && prev.to.toUpperCase() !== next.from.toUpperCase();
  const terminalChange =
    !airportChange &&
    terminalLabel(prev.arrivalTerminal) &&
    terminalLabel(next.departureTerminal) &&
    terminalLabel(prev.arrivalTerminal) !== terminalLabel(next.departureTerminal);
  return (
    <div className="relative py-3">
      <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-amber-300" />
      <div className="relative mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-[12px] text-amber-900 shadow-sm">
        <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-[0.08em] text-amber-700">
          <ArrowRightLeft className="w-3.5 h-3.5" /> Change planes
        </span>
        <span>
          at <span className="font-semibold">{cityOf(prev.toName, prev.to)} ({prev.to})</span>
        </span>
        {gap && (
          <span>
            · Connecting time <span className="font-semibold">{gap}</span>
          </span>
        )}
      </div>
      {(airportChange || terminalChange) && (
        <p className="relative mt-2 text-center text-[11px] font-semibold text-(--color-danger)">
          {airportChange
            ? `Airport change: you arrive at ${prev.to} and depart from ${next.from}.`
            : `Terminal change: arrive ${terminalLabel(prev.arrivalTerminal)}, depart ${terminalLabel(next.departureTerminal)}.`}
        </p>
      )}
    </div>
  );
};

export const SegmentItinerary = ({ segments }: { segments: SegmentDetail[] }) => (
  <div className="px-4 sm:px-5 py-4">
    {segments.map((seg, i) => (
      <Fragment key={`${seg.fuid}-${i}`}>
        {i > 0 && <ChangePlanes prev={segments[i - 1]} next={seg} />}
        <div className="grid gap-5 py-2 lg:grid-cols-[170px_minmax(0,1fr)_230px] lg:items-start">
          <AirlineColumn seg={seg} />
          <Timeline seg={seg} />
          <BaggageBox seg={seg} />
        </div>
      </Fragment>
    ))}
  </div>
);
