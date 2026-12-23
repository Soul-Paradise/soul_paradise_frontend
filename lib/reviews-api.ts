import { authFetch } from './api';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

export type ReviewBookingType = 'FLIGHT' | 'HOTEL' | 'INSURANCE';

/** The customer's own review of one booking (backend MyBookingReview). */
export interface BookingReview {
  bookingType: ReviewBookingType;
  /** Our booking id (as My Bookings lists it). */
  bookingId: string;
  /** The transaction id confirmation pages use, when the booking has one. */
  transactionId: string | null;
  name: string;
  email: string;
  rating: number;
  review: string;
  /** PENDING until our team approves it for the site. */
  status: 'PENDING' | 'PUBLISHED';
  createdAt: string;
  updatedAt: string;
}

export interface BookingReviewInput {
  bookingType: ReviewBookingType;
  /** Our booking id or the booking's transaction id. */
  bookingId: string;
  name: string;
  email: string;
  rating: number;
  review: string;
}

export const REVIEW_MIN = 10;
export const REVIEW_MAX = 1000;

/** Lookup key for a booking's review. */
export const reviewKey = (type: ReviewBookingType, bookingId: string) => `${type}:${bookingId}`;

async function readError(res: Response, fallback: string): Promise<Error> {
  const body = await res.json().catch(() => null);
  const msg = body?.message;
  if (Array.isArray(msg) && msg.length) return new Error(String(msg[0]));
  if (typeof msg === 'string' && msg) return new Error(msg);
  const issue = body?.errors?.[0]?.message;
  return new Error(typeof issue === 'string' && issue ? issue : fallback);
}

export async function listMyReviews(): Promise<BookingReview[]> {
  const res = await authFetch(`${API_BASE}/testimonials/mine`);
  if (!res.ok) throw await readError(res, 'Could not load your reviews');
  const body = await res.json();
  return body.data ?? [];
}

/** Saves the review; sending it again for the same booking edits it. */
export async function submitBookingReview(input: BookingReviewInput): Promise<BookingReview> {
  const res = await authFetch(`${API_BASE}/testimonials/booking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (res.status === 429) throw new Error('Too many attempts. Please wait a minute and try again.');
  if (!res.ok) throw await readError(res, 'Could not save your review. Please try again.');
  const body = await res.json();
  return body.data;
}
