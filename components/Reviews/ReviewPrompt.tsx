'use client';

import { useState } from 'react';
import { MessageSquareHeart, Pencil } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { RATING_LABELS, StarRatingDisplay, StarRatingInput } from './StarRating';
import { ReviewDialog, type ReviewSubject } from './ReviewDialog';
import { ReviewStatusPill } from './ReviewStatus';
import { useMyReviews } from './useMyReviews';

/**
 * "Rate your experience" card for a confirmation page. Tapping a star opens
 * the review form with that rating; once reviewed it shows the review.
 * Renders nothing for signed-out visitors.
 */
export function ReviewPrompt({ subject }: { subject: ReviewSubject }) {
  const { isAuthenticated } = useAuth();
  const { get, remember, ready } = useMyReviews(isAuthenticated);
  const [open, setOpen] = useState<{ rating: number } | null>(null);

  if (!isAuthenticated || !ready) return null;
  const review = get(subject.bookingType, subject.bookingId);

  return (
    <section className="overflow-hidden rounded-2xl bg-(--color-peace) shadow-sm ring-1 ring-(--color-tertiary-button)">
      <div className="flex flex-col items-center gap-5 px-6 py-7 text-center sm:flex-row sm:text-left">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <MessageSquareHeart className="h-7 w-7" />
        </span>
        {review ? (
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h2 className="text-lg font-extrabold text-(--color-foreground)">Thanks for your review</h2>
              <ReviewStatusPill status={review.status} />
            </div>
            <div className="mt-1.5 flex items-center justify-center gap-2 sm:justify-start">
              <StarRatingDisplay rating={review.rating} className="h-5 w-5" />
              <span className="text-sm font-semibold text-(--color-inactive)">{RATING_LABELS[review.rating]}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm italic text-(--color-inactive)">“{review.review}”</p>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold text-(--color-foreground)">How was your booking experience?</h2>
            <p className="mt-1 text-sm text-(--color-inactive)">
              Your rating helps other travellers, and helps us get better.
            </p>
          </div>
        )}
        {review ? (
          <button
            type="button"
            onClick={() => setOpen({ rating: 0 })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-(--color-tertiary-button) px-4 py-2.5 text-sm font-semibold text-(--color-foreground) transition hover:bg-(--color-background)"
          >
            <Pencil className="h-4 w-4" /> Edit review
          </button>
        ) : (
          <div className="shrink-0">
            <StarRatingInput value={0} onChange={(n) => setOpen({ rating: n })} size="md" label="Rate your booking" />
          </div>
        )}
      </div>
      {open && (
        <ReviewDialog
          subject={subject}
          existing={review}
          initialRating={open.rating}
          onClose={() => setOpen(null)}
          onSaved={remember}
        />
      )}
    </section>
  );
}
