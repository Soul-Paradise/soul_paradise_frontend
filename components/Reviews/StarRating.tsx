'use client';

import { useRef, useState } from 'react';
import { Star } from 'lucide-react';

export const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'] as const;

/** Colour of the word under the stars, cool to warm as the rating rises. */
const LABEL_TONE = [
  'text-(--color-inactive)',
  'text-(--color-danger)',
  'text-orange-600',
  'text-amber-600',
  'text-lime-700',
  'text-(--color-success)',
];

const SIZES = {
  sm: { star: 'h-5 w-5', gap: 'gap-1', pad: 'p-0.5' },
  md: { star: 'h-7 w-7', gap: 'gap-1.5', pad: 'p-1' },
  lg: { star: 'h-10 w-10 sm:h-11 sm:w-11', gap: 'gap-2 sm:gap-3', pad: 'p-1' },
};

/**
 * Five tappable stars. Hover (or focus) previews a rating; arrow keys move it.
 * Works as a radio group for screen readers.
 */
export function StarRatingInput({
  value,
  onChange,
  size = 'lg',
  showLabel = true,
  autoFocus = false,
  label = 'Your rating',
}: {
  value: number;
  onChange: (rating: number) => void;
  size?: keyof typeof SIZES;
  showLabel?: boolean;
  autoFocus?: boolean;
  label?: string;
}) {
  const [hover, setHover] = useState(0);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const shown = hover || value;
  const s = SIZES[size];

  const move = (to: number) => {
    const next = Math.min(5, Math.max(1, to));
    onChange(next);
    refs.current[next - 1]?.focus();
  };

  return (
    <div className="flex flex-col items-center">
      <div
        role="radiogroup"
        aria-label={label}
        className={`flex ${s.gap}`}
        onMouseLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => {
          const on = n <= shown;
          const checked = value === n;
          return (
            <button
              key={n}
              ref={(el) => {
                refs.current[n - 1] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`${n} star${n === 1 ? '' : 's'}, ${RATING_LABELS[n]}`}
              // Roving tab stop: only the chosen star (or the first) is tabbable.
              tabIndex={checked || (value === 0 && n === 1) ? 0 : -1}
              autoFocus={autoFocus && (checked || (value === 0 && n === 1))}
              onClick={() => onChange(n)}
              onMouseEnter={() => setHover(n)}
              onFocus={() => setHover(0)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  move((value || 0) + 1);
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  move((value || 2) - 1);
                }
              }}
              className={`group/star rounded-full ${s.pad} outline-none transition-transform duration-150 hover:scale-115 focus-visible:ring-4 focus-visible:ring-amber-300/60 active:scale-95`}
            >
              <Star
                strokeWidth={1.75}
                className={`${s.star} transition-all duration-200 ${
                  on
                    ? 'fill-amber-400 text-amber-500 drop-shadow-[0_2px_6px_rgba(245,158,11,0.45)]'
                    : 'fill-transparent text-(--color-tertiary-button) group-hover/star:text-amber-300'
                } ${checked && !hover ? 'animate-[star-pop_.35s_ease-out]' : ''}`}
              />
            </button>
          );
        })}
      </div>
      {showLabel && (
        <p
          aria-live="polite"
          className={`mt-2 h-5 text-sm font-semibold transition-colors ${LABEL_TONE[shown]}`}
        >
          {shown ? RATING_LABELS[shown] : 'Tap a star to rate'}
        </p>
      )}
    </div>
  );
}

/** Read-only stars, e.g. on a saved review. */
export function StarRatingDisplay({
  rating,
  className = 'h-4 w-4',
}: {
  rating: number;
  className?: string;
}) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          strokeWidth={1.75}
          className={`${className} ${
            n <= rating ? 'fill-amber-400 text-amber-500' : 'fill-transparent text-(--color-tertiary-button)'
          }`}
        />
      ))}
    </span>
  );
}
