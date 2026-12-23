'use client';

import { Pencil, Sparkles } from 'lucide-react';
import type { BookingReview } from '@/lib/reviews-api';
import { StarRatingDisplay, StarRatingInput } from './StarRating';
import { ReviewStatusPill } from './ReviewStatus';

/**
 * Bottom strip of a confirmed booking in My Bookings: tap a star to review it,
 * or see (and edit) the review already left.
 */
export function BookingReviewStrip({
  review,
  prompt,
  onOpen,
}: {
  review: BookingReview | null;
  /** e.g. "How was your flight to Mumbai?" */
  prompt: string;
  onOpen: (rating?: number) => void;
}) {
  if (review) {
    return (
      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-(--color-background) px-4 py-3 ring-1 ring-(--color-tertiary-button) sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-(--color-inactive)">Your review</span>
            <StarRatingDisplay rating={review.rating} />
            <ReviewStatusPill status={review.status} />
          </div>
          <p className="mt-1.5 line-clamp-2 text-sm italic text-(--color-foreground)">“{review.review}”</p>
        </div>
        <button
          type="button"
          onClick={() => onOpen()}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg px-3 py-1.5 text-sm font-semibold text-(--color-links) transition hover:bg-(--color-primary-tint) sm:self-center"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 flex flex-col gap-2 rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Sparkles className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-(--color-foreground)">{prompt}</p>
          <p className="text-xs text-(--color-inactive)">Tap a star to leave a quick review.</p>
        </div>
      </div>
      <div className="self-center sm:self-auto">
        <StarRatingInput value={0} onChange={(n) => onOpen(n)} size="md" showLabel={false} label={prompt} />
      </div>
    </div>
  );
}
