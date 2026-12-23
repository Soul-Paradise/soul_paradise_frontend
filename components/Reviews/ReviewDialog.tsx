'use client';

import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Lock, Mail, Pencil, User, X, type LucideIcon } from 'lucide-react';
import { IconTile, type Accent } from '@/components/Page';
import { useAuth } from '@/contexts/AuthContext';
import {
  REVIEW_MAX,
  REVIEW_MIN,
  submitBookingReview,
  type BookingReview,
  type ReviewBookingType,
} from '@/lib/reviews-api';
import { RATING_LABELS, StarRatingDisplay, StarRatingInput } from './StarRating';

/** The booking being reviewed, as the dialog shows it. */
export interface ReviewSubject {
  bookingType: ReviewBookingType;
  bookingId: string;
  /** e.g. "DEL → BOM" or the hotel name. */
  title: string;
  /** e.g. "SpiceJet · 12 Jan 2027". */
  subtitle?: string;
  icon: LucideIcon;
  accent: Accent;
}

/** One-tap starters for the review text, per service. */
const IDEAS: Record<ReviewBookingType, string[]> = {
  FLIGHT: ['Easy booking', 'Great fare', 'Quick e-ticket', 'Helpful support'],
  HOTEL: ['Lovely stay', 'Great value', 'Smooth check-in', 'Helpful support'],
  INSURANCE: ['Quick policy', 'Clear cover', 'Great value', 'Helpful support'],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT =
  'w-full rounded-xl border border-(--color-tertiary-button) bg-(--color-background) py-3 pl-10 pr-4 text-sm text-(--color-foreground) outline-none transition-all placeholder:text-(--color-inactive)/70 focus:border-(--color-links) focus:bg-white focus:ring-4 focus:ring-(--color-links)/15';

export function ReviewDialog({
  subject,
  existing,
  initialRating = 0,
  onClose,
  onSaved,
}: {
  subject: ReviewSubject;
  existing?: BookingReview | null;
  initialRating?: number;
  onClose: () => void;
  onSaved: (review: BookingReview) => void;
}) {
  const { user } = useAuth();
  const ids = useId();
  const [rating, setRating] = useState(initialRating || existing?.rating || 0);
  const [text, setText] = useState(existing?.review ?? '');
  const [name, setName] = useState(existing?.name || user?.name || '');
  const [email, setEmail] = useState(existing?.email || user?.email || '');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<BookingReview | null>(null);
  // Fixed when the dialog opens: once saved, the parent passes the new
  // review back in as `existing`, which must not turn a first review into an edit.
  const [editing] = useState(!!existing);

  // Lock the page behind the dialog; Escape closes it (not mid-save).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, saving]);

  const trimmed = text.trim();
  const problems = {
    rating: rating < 1 ? 'Please choose a star rating.' : '',
    review:
      trimmed.length < REVIEW_MIN
        ? `Please write at least ${REVIEW_MIN} characters.`
        : trimmed.length > REVIEW_MAX
          ? `Please keep it under ${REVIEW_MAX} characters.`
          : '',
    name: name.trim().length < 2 ? 'Please enter your name.' : '',
    email: !EMAIL_RE.test(email.trim()) ? 'Please enter a valid email address.' : '',
  };
  const invalid = Object.values(problems).some(Boolean);
  const show = (k: keyof typeof problems) => (touched ? problems[k] : '');

  const addIdea = (idea: string) => {
    if (text.toLowerCase().includes(idea.toLowerCase())) return;
    const base = text.trimEnd();
    const joiner = base && !/[.!?]$/.test(base) ? '. ' : base ? ' ' : '';
    setText(`${base}${joiner}${idea}.`.slice(0, REVIEW_MAX));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError('');
    if (invalid) return;
    setSaving(true);
    try {
      const review = await submitBookingReview({
        bookingType: subject.bookingType,
        bookingId: subject.bookingId,
        name: name.trim(),
        email: email.trim(),
        rating,
        review: trimmed,
      });
      setSaved(review);
      onSaved(review);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your review. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const count = trimmed.length;

  // Portal to <body>: a transformed ancestor (cards lift on hover) would
  // otherwise trap this fixed overlay inside the card.
  return createPortal(
    <div
      className="animate-backdrop-in fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ids}-title`}
        className="animate-dialog-in relative flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl bg-(--color-peace) shadow-2xl ring-1 ring-black/5 sm:max-w-xl sm:rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full text-(--color-inactive) transition hover:bg-black/5 hover:text-(--color-foreground) disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>

        {saved ? (
          <ThankYou review={saved} onDone={onClose} edited={editing} />
        ) : (
          <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
            {/* What is being reviewed */}
            <div className="border-b border-amber-100 bg-amber-50/70 px-6 pb-5 pt-6 sm:px-8">
              <div className="flex items-center gap-4 pr-8">
                <IconTile icon={subject.icon} accent={subject.accent} />
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
                    {editing ? 'Edit your review' : 'Rate your experience'}
                  </p>
                  <h2 id={`${ids}-title`} className="mt-0.5 truncate text-lg font-extrabold text-(--color-foreground)">
                    {subject.title}
                  </h2>
                  {subject.subtitle && (
                    <p className="truncate text-sm text-(--color-inactive)">{subject.subtitle}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6 sm:px-8">
              <div className="text-center">
                <p className="mb-3 text-sm font-semibold text-(--color-foreground)">
                  How was your booking with Soul Paradise?
                </p>
                <StarRatingInput value={rating} onChange={setRating} autoFocus />
                {show('rating') && <p className="mt-1 text-xs font-medium text-(--color-danger)">{show('rating')}</p>}
              </div>

              <div>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <label htmlFor={`${ids}-text`} className="text-sm font-semibold text-(--color-foreground)">
                    Your review
                  </label>
                  <span
                    className={`text-xs tabular-nums ${
                      count > REVIEW_MAX
                        ? 'text-(--color-danger)'
                        : count >= REVIEW_MIN
                          ? 'text-(--color-success)'
                          : 'text-(--color-inactive)'
                    }`}
                  >
                    {count}/{REVIEW_MAX}
                  </span>
                </div>
                <textarea
                  id={`${ids}-text`}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  maxLength={REVIEW_MAX + 50}
                  aria-invalid={!!show('review')}
                  placeholder={
                    rating >= 4
                      ? 'What did you like most? Other travellers will love to know.'
                      : rating > 0
                        ? 'What could we have done better?'
                        : 'Tell other travellers about your booking…'
                  }
                  className="w-full resize-none rounded-2xl border border-(--color-tertiary-button) bg-(--color-background) px-4 py-3 text-sm leading-relaxed text-(--color-foreground) outline-none transition-all placeholder:text-(--color-inactive)/70 focus:border-(--color-links) focus:bg-white focus:ring-4 focus:ring-(--color-links)/15"
                />
                {show('review') ? (
                  <p className="mt-1 text-xs font-medium text-(--color-danger)">{show('review')}</p>
                ) : (
                  count < REVIEW_MIN && (
                    <p className="mt-1 text-xs text-(--color-inactive)">At least {REVIEW_MIN} characters.</p>
                  )
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {IDEAS[subject.bookingType].map((idea) => {
                    const used = text.toLowerCase().includes(idea.toLowerCase());
                    return (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => addIdea(idea)}
                        aria-pressed={used}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          used
                            ? 'border-amber-300 bg-amber-100 text-amber-800'
                            : 'border-(--color-tertiary-button) bg-white text-(--color-inactive) hover:border-amber-300 hover:text-amber-800'
                        }`}
                      >
                        {used ? '✓ ' : '+ '}
                        {idea}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field id={`${ids}-name`} label="Name" icon={User} error={show('name')}>
                  <input
                    id={`${ids}-name`}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    autoComplete="name"
                    aria-invalid={!!show('name')}
                    placeholder="Your name"
                    className={INPUT}
                  />
                </Field>
                <Field id={`${ids}-email`} label="Email" icon={Mail} error={show('email')}>
                  <input
                    id={`${ids}-email`}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    maxLength={254}
                    autoComplete="email"
                    aria-invalid={!!show('email')}
                    placeholder="you@example.com"
                    className={INPUT}
                  />
                </Field>
              </div>

              <p className="flex items-start gap-2 rounded-xl bg-(--color-background) px-3.5 py-3 text-xs leading-relaxed text-(--color-inactive)">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--color-links)" />
                Only your name, rating and review may appear on our site, after our team checks them. Your email
                stays private.
              </p>

              {error && (
                <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-3 text-sm font-medium text-(--color-danger)">
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-(--color-tertiary-button) px-6 py-4 sm:flex-row sm:justify-end sm:px-8">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-(--color-tertiary-button) px-5 py-3 text-sm font-semibold text-(--color-foreground) transition hover:bg-(--color-background) disabled:opacity-50"
              >
                Maybe later
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-xl bg-(--color-primary-button) px-6 py-3 text-sm font-bold text-(--color-peace) shadow-lg transition hover:bg-(--color-secondary-button) disabled:opacity-70"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? 'Saving…' : editing ? 'Update review' : 'Submit review'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Field({
  id,
  label,
  icon: Icon,
  error,
  children,
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-(--color-foreground)">
        {label}
      </label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-(--color-inactive)" />
        {children}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-(--color-danger)">{error}</p>}
    </div>
  );
}

function ThankYou({ review, onDone, edited }: { review: BookingReview; onDone: () => void; edited: boolean }) {
  const first = review.name.split(/\s+/)[0];
  return (
    <div className="flex flex-col items-center px-6 pb-8 pt-10 text-center sm:px-10">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-green-50 ring-8 ring-green-50/60">
        <svg viewBox="0 0 24 24" className="h-10 w-10 text-(--color-success)" fill="none" aria-hidden="true">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-check-draw"
          />
        </svg>
      </span>
      <h2 className="mt-6 text-2xl font-extrabold text-(--color-foreground)">Thank you, {first}!</h2>
      <div className="mt-3 flex items-center gap-2">
        <StarRatingDisplay rating={review.rating} className="h-5 w-5" />
        <span className="text-sm font-semibold text-(--color-inactive)">{RATING_LABELS[review.rating]}</span>
      </div>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-(--color-inactive)">
        {edited ? 'Your review is updated. ' : 'Your review helps other travellers choose with confidence. '}
        It will appear on our site once our team has checked it.
      </p>
      <blockquote className="mt-5 w-full rounded-2xl bg-(--color-background) px-5 py-4 text-left text-sm italic leading-relaxed text-(--color-foreground) line-clamp-4">
        “{review.review}”
      </blockquote>
      <button
        type="button"
        onClick={onDone}
        autoFocus
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-(--color-primary-button) px-8 py-3 text-sm font-bold text-(--color-peace) shadow-lg transition hover:bg-(--color-secondary-button)"
      >
        Done
      </button>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-(--color-inactive)">
        <Pencil className="h-3 w-3" /> You can edit it anytime from My Bookings.
      </p>
    </div>
  );
}
