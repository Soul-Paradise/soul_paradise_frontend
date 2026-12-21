'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { useRequireAuth } from '@/contexts/AuthContext';
import {
  BookButton,
  ConfirmationHero,
  ConfirmationPage,
  ConfirmationRow,
  ConfirmationSection,
  SecondaryButton,
  StatusCard,
} from '@/components/Results/ui';
import { formatTimeLeft, formatPayBy } from '@/lib/hold';
import { moneyDigits } from '@/lib/money';
import { redirectToPayment } from '@/lib/safe-redirect';
import { getHold, payHold, releaseHold, type HoldBooking } from '@/lib/flights-api';

const POLL_MS = 5000;

const ENDED: Record<string, { title: string; message: string }> = {
  HOLD_EXPIRED: {
    title: 'This hold has ended',
    message: 'It was not paid for in time, so the seats were given up. You were not charged.',
  },
  HOLD_RELEASED: {
    title: 'Hold cancelled',
    message: 'The seats have been given up. You were not charged.',
  },
  HOLD_FAILED: {
    title: "We couldn't hold this fare",
    message: 'The airline did not accept the hold. You were not charged.',
  },
};

export default function FlightHoldPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = use(params);
  const { isAuthenticated } = useRequireAuth();
  const [hold, setHold] = useState<HoldBooking | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState<'pay' | 'release' | null>(null);
  const [confirmingRelease, setConfirmingRelease] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setHold(await getHold(bookingId));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this booking.');
    }
  }, [bookingId]);

  useEffect(() => {
    if (isAuthenticated) void load();
  }, [isAuthenticated, load]);

  // Not confirmed by the airline yet: keep asking.
  const placing = hold?.status === 'HOLDING';
  useEffect(() => {
    if (!placing) return;
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [placing, load]);

  const onHold = hold?.status === 'ON_HOLD';
  useEffect(() => {
    if (!onHold) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [onHold]);

  const run = async (kind: 'pay' | 'release') => {
    setBusy(kind);
    setActionError('');
    try {
      if (kind === 'pay') {
        redirectToPayment((await payHold(bookingId)).redirectUrl);
        return; // leaving the page: keep the button busy
      }
      setHold(await releaseHold(bookingId));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      void load();
    }
    setConfirmingRelease(false);
    setBusy(null);
  };

  if (error && !hold) {
    return (
      <StatusCard
        tone="error"
        title="Booking not available"
        message={error}
        actions={<SecondaryButton href="/orders">My Bookings</SecondaryButton>}
      />
    );
  }
  if (!hold) return <StatusCard tone="loading" title="Loading your booking…" message="" />;
  if (placing) {
    return (
      <StatusCard
        tone="loading"
        title="Holding your seats…"
        message="We are waiting for the airline to confirm. You have not been charged. You can also find this under My Bookings."
      />
    );
  }

  const ended = ENDED[hold.status];
  if (ended) {
    return (
      <StatusCard
        tone={hold.status === 'HOLD_RELEASED' ? 'success' : 'error'}
        title={ended.title}
        message={ended.message}
        actions={
          <>
            <SecondaryButton href="/orders">My Bookings</SecondaryButton>
            <BookButton href="/booking/flights">Search flights</BookButton>
          </>
        }
      />
    );
  }
  if (!onHold) {
    // Paid: ticketing or ticketed. My Bookings shows where it stands.
    return (
      <StatusCard
        tone="success"
        title="Payment received"
        message="This booking is no longer on hold. See My Bookings for your ticket."
        actions={<BookButton href="/orders">My Bookings</BookButton>}
      />
    );
  }

  const amount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: hold.currency || 'INR',
    ...moneyDigits(hold.amount),
  }).format(hold.amount);
  const msLeft = new Date(hold.payBy).getTime() - now;
  const payable = hold.canPay && msLeft > 0;

  return (
    <ConfirmationPage
      actions={
        <>
          <SecondaryButton href="/orders">My Bookings</SecondaryButton>
          {hold.canRelease && !confirmingRelease && (
            <SecondaryButton onClick={() => setConfirmingRelease(true)} disabled={!!busy}>
              Cancel hold
            </SecondaryButton>
          )}
        </>
      }
    >
      <ConfirmationHero
        tone="pending"
        title={payable ? 'Your seats are on hold' : 'Time to pay has ended'}
        subtitle={
          payable ? (
            <>
              Pay by <strong className="text-(--color-foreground)">{formatPayBy(hold.payBy)}</strong> to get your
              ticket. You have not been charged.
            </>
          ) : (
            'This hold was not paid for in time. You were not charged. Please search again.'
          )
        }
        refs={[
          { label: 'Airline reference', value: hold.pnr || '-' },
          { label: 'Time left to pay', value: payable ? formatTimeLeft(msLeft) : '0m' },
        ]}
      >
        {payable ? (
          <BookButton onClick={() => void run('pay')} disabled={!!busy}>
            {busy === 'pay' ? 'Opening payment…' : `Pay ${amount}`}
          </BookButton>
        ) : (
          <BookButton href="/booking/flights">Search flights</BookButton>
        )}
      </ConfirmationHero>

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {confirmingRelease && (
        <ConfirmationSection title="Cancel this hold?">
          <p className="text-sm text-(--color-inactive)">
            The seats will be given up and this price may not be available again. This cannot be undone.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <SecondaryButton onClick={() => setConfirmingRelease(false)} disabled={!!busy}>
              Keep hold
            </SecondaryButton>
            <SecondaryButton onClick={() => void run('release')} disabled={!!busy}>
              {busy === 'release' ? 'Cancelling…' : 'Yes, cancel hold'}
            </SecondaryButton>
          </div>
        </ConfirmationSection>
      )}

      <ConfirmationSection title="Booking">
        <dl>
          <ConfirmationRow label="Route" value={`${hold.fromCode} → ${hold.toCode}`} />
          <ConfirmationRow
            label="Departure"
            value={
              hold.departureDate
                ? new Date(hold.departureDate).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : ''
            }
          />
          <ConfirmationRow label="Airline" value={hold.airline} />
          <ConfirmationRow
            label={hold.passengers.length > 1 ? 'Passengers' : 'Passenger'}
            value={hold.passengers.join(', ')}
          />
          <ConfirmationRow label="Total to pay" value={amount} strong />
        </dl>
      </ConfirmationSection>
    </ConfirmationPage>
  );
}
