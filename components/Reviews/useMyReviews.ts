'use client';

import { useCallback, useEffect, useState } from 'react';
import { listMyReviews, reviewKey, type BookingReview, type ReviewBookingType } from '@/lib/reviews-api';

/** The signed-in customer's booking reviews, keyed by booking. */
export function useMyReviews(enabled: boolean) {
  const [reviews, setReviews] = useState<Map<string, BookingReview>>(new Map());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    listMyReviews()
      .then((list) => {
        if (live) setReviews(new Map(list.map((r) => [reviewKey(r.bookingType, r.bookingId), r])));
      })
      // No reviews shown is better than a broken page; the form still works.
      .catch(() => {})
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [enabled]);

  /** By our booking id, or by transaction id (confirmation pages). */
  const get = useCallback(
    (type: ReviewBookingType, id: string) => {
      const direct = reviews.get(reviewKey(type, id));
      if (direct) return direct;
      for (const r of reviews.values()) {
        if (r.bookingType === type && r.transactionId && r.transactionId === id) return r;
      }
      return null;
    },
    [reviews],
  );

  const remember = useCallback((review: BookingReview) => {
    setReviews((prev) => new Map(prev).set(reviewKey(review.bookingType, review.bookingId), review));
  }, []);

  return { get, remember, ready };
}
