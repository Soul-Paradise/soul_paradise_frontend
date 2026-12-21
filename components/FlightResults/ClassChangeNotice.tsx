'use client';

import { useEffect, useRef, useState } from 'react';
import { Armchair, ArrowRight } from 'lucide-react';
import { cabinName, classChangeText, type ClassChange } from '@/lib/cabin';

const seenKey = (resultId: string) => `sp:class-change:${resultId}`;

function alreadySeen(resultId: string): boolean {
  try {
    return sessionStorage.getItem(seenKey(resultId)) === '1';
  } catch {
    return false;
  }
}

interface ClassChangeNoticeProps {
  /** The search it belongs to: the popup opens once per search. */
  resultId: string;
  change: ClassChange;
  /** Every flight of the trip, in order. */
  legs: TripLeg[];
  /** Where Cancel goes: back to the search form. */
  modifyHref: string;
}

interface TripLeg {
  from: string;
  to: string;
  fromName: string;
  toName: string;
}

const legLabel = (l: TripLeg) => `${l.fromName || l.from} → ${l.toName || l.to}`;

/**
 * Tells the customer the class they searched is not available and which one is
 * shown instead: a popup to confirm first, then a line that stays above the
 * results.
 */
export function ClassChangeNotice({ resultId, change, legs, modifyHref }: ClassChangeNoticeProps) {
  const [open, setOpen] = useState(() => !alreadySeen(resultId));
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLAnchorElement>(null);
  const { title, message } = classChangeText(change, legs.map(legLabel));
  const wanted = cabinName(change.requested);
  const shown = change.shown.map(cabinName).join(' / ');
  // The flights whose class changes: all of them when the whole trip moved.
  const changed = change.wholeTrip ? legs : change.missingLegs.map((i) => legs[i]);

  const confirm = () => {
    try {
      sessionStorage.setItem(seenKey(resultId), '1');
    } catch {
      // Private mode: it may simply open again.
    }
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelRef.current?.click();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-(--color-links)/20 bg-(--color-primary-tint) px-4 py-3">
        <Armchair className="mt-0.5 h-5 w-5 flex-shrink-0 text-(--color-links)" aria-hidden="true" />
        <p className="text-sm text-(--color-ink-soft)">
          <span className="font-semibold">{title}.</span> {message}
        </p>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="class-change-title"
          aria-describedby="class-change-text"
        >
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white px-5 py-8 text-center shadow-xl sm:px-10">
            <h2 id="class-change-title" className="text-xl font-bold text-(--color-foreground)">
              {changed.map((l, i) => (
                <span key={i} className="block">{legLabel(l)}</span>
              ))}
            </h2>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-lg">
              <span className="text-(--color-danger)">{wanted}</span>
              <ArrowRight className="h-5 w-5 text-(--color-inactive)" aria-label="changed to" />
              <span className="text-(--color-success)">{shown}</span>
            </div>
            <p id="class-change-text" className="mt-5 text-base leading-relaxed text-(--color-foreground)">
              You have searched for the travel class <strong className="text-(--color-danger)">{wanted}</strong>. There is a
              travel class change in the sector{' '}
              <strong>{changed.map((l) => `${l.from} - ${l.to}`).join(', ')}</strong> and the new travel class is{' '}
              <strong className="text-(--color-success)">{shown}</strong>. Do you wish to continue?
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4 sm:gap-8">
              <a
                ref={cancelRef}
                href={modifyHref}
                className="inline-flex min-w-32 items-center justify-center rounded-full bg-gray-200 px-6 py-3 text-base font-semibold text-(--color-foreground) hover:bg-gray-300"
              >
                Cancel
              </a>
              <button
                ref={okRef}
                type="button"
                onClick={confirm}
                className="inline-flex min-w-32 items-center justify-center rounded-full bg-(--color-links) px-6 py-3 text-base font-semibold text-white hover:opacity-90"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
