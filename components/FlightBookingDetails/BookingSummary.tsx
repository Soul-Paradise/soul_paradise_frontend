'use client';

import { moneyDigits } from '@/lib/money';
import type {
  PersonFare,
  SSROption,
  SSRSelection,
  PromoValidationResult,
} from '@/lib/flights-api';
import { BookButton } from '@/components/Results/ui';
import { PromoCodeSection } from './PromoCodeSection';

interface BookingSummaryProps {
  totalFare: { gross: number; net?: number; currency: string };
  personFares?: PersonFare[];
  passengerCounts: { adults: number; children: number; infants: number };
  selectedSSR: SSRSelection[];
  allSSROptions: SSROption[];
  appliedPromo: PromoValidationResult | null;
  onApplyPromo: (result: PromoValidationResult | null) => void;
  isSubmitting: boolean;
  onSubmit: () => void;
  currentStep: number;
  totalSteps: number;
  /** Holding the fare: same steps, but nothing is paid at the end. */
  holdMode?: boolean;
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    ...moneyDigits(amount),
  }).format(amount);
}

const PERSON_LABEL = { ADT: 'Adult', CHD: 'Child', INF: 'Infant' } as const;

/** The Net Fare split by passenger type: "Adult (2 × ₹5,500)   ₹11,000". */
function PersonLines({
  fares,
  currency,
}: {
  fares: PersonFare[];
  currency: string;
}) {
  if (!fares.length) return null;
  return (
    <ul className="space-y-1 pl-3">
      {fares.map((f) => {
        const each = Math.round((f.net / f.count) * 100) / 100;
        // "2 × each" only when it is exact to the paisa.
        const exact = Math.round(each * 100) * f.count === Math.round(f.net * 100);
        return (
          <li key={f.type} className="flex justify-between gap-3 text-xs text-gray-500">
            <span>
              {PERSON_LABEL[f.type]} (
              {exact ? `${f.count} × ${formatCurrency(each, currency)}` : f.count})
            </span>
            <span>{formatCurrency(f.net, currency)}</span>
          </li>
        );
      })}
    </ul>
  );
}

export const BookingSummary = ({
  totalFare,
  personFares = [],
  passengerCounts,
  selectedSSR,
  allSSROptions,
  appliedPromo,
  onApplyPromo,
  isSubmitting,
  onSubmit,
  currentStep,
  totalSteps,
  holdMode = false,
}: BookingSummaryProps) => {
  const totalTravellers =
    passengerCounts.adults + passengerCounts.children + passengerCounts.infants;

  // Only two fare figures are shown: Net (for reference) and Gross (what is
  // paid). Both are all-inclusive - taxes and charges are never itemised.

  // Resolve each selection to its option. Match on BOTH fuid and id: multi-city
  // (and round-trip) legs can share an ssrId across segments, so an id-only
  // match would pick the wrong leg's charge. This keys exactly like the
  // backend's ssrChargeMap (`${fuid}:${id}`), so the customer total reconciles
  // with what's sent to Benzy. Charges are already tax-inclusive.
  const selectedOptions = selectedSSR
    .map((sel) =>
      allSSROptions.find((o) => o.id === sel.ssrId && o.fuid === sel.fuid),
    )
    .filter((o): o is SSROption => !!o);

  // Break the extras out the way the customer chose them - seats, extra
  // baggage, meals - so each optional fare they picked is visible on its own
  // line rather than hidden inside one lump "Add-ons" figure.
  const ADD_ON_GROUPS: Array<{ label: string; types: SSROption['type'][] }> = [
    { label: 'Seat Selection', types: ['seat'] },
    { label: 'Extra Baggage', types: ['baggage', 'sports'] },
    { label: 'Meals', types: ['meal'] },
    { label: 'Other Add-ons', types: ['priority', 'fastForward', 'other'] },
  ];

  const addOnLines = ADD_ON_GROUPS.map((group) => {
    const items = selectedOptions.filter((o) => group.types.includes(o.type));
    return {
      label: group.label,
      count: items.length,
      amount: items.reduce((sum, o) => sum + (o.charge || 0), 0),
    };
  }).filter((line) => line.amount > 0);

  const ssrTotal = selectedOptions.reduce(
    (total, o) => total + (o.charge || 0),
    0,
  );

  // Promo discount
  const promoDiscount = appliedPromo?.valid ? appliedPromo.discountAmount : 0;

  // Gross fare + extras - coupon: the amount the customer pays.
  const grandTotal = Math.max(0, totalFare.gross + ssrTotal - promoDiscount);

  return (
    <div className="bg-white rounded-2xl border border-(--color-tertiary-button) shadow-sm overflow-hidden">
      {/* Fare Details Header */}
      <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-base font-bold text-(--color-foreground)">
          Fare Details
        </h2>
        <span className="text-xs text-(--color-links) font-medium">
          {totalTravellers} Traveller{totalTravellers > 1 ? 's' : ''}
        </span>
      </div>

      <div className="p-5 space-y-2.5">
        {totalFare.net !== undefined && (
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Net Fare</span>
            <span className="text-gray-500">
              {formatCurrency(totalFare.net, totalFare.currency)}
            </span>
          </div>
        )}
        {totalFare.net !== undefined && (
          <PersonLines fares={personFares} currency={totalFare.currency} />
        )}
        <div className="flex justify-between text-sm">
          <span className="text-gray-900 font-medium">Gross Fare</span>
          <span className="text-gray-900 font-medium">
            {formatCurrency(totalFare.gross, totalFare.currency)}
          </span>
        </div>

        {/* Optional extras the customer selected, one line per category */}
        {addOnLines.map((line) => (
          <div key={line.label} className="flex justify-between text-sm">
            <span className="text-gray-600">
              {line.label}
              {line.count > 1 ? ` (${line.count})` : ''}
            </span>
            <span className="text-gray-900 font-medium">
              {formatCurrency(line.amount, totalFare.currency)}
            </span>
          </div>
        ))}

        {/* Promo Discount */}
        {appliedPromo?.valid && promoDiscount > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-green-700">
              Promo Discount Applied
            </span>
            <span className="text-green-700 font-medium">
              - {formatCurrency(promoDiscount, totalFare.currency)}
            </span>
          </div>
        )}

        {/* Total */}
        <div className="pt-3 border-t border-gray-200 flex items-baseline justify-between">
          <span className="text-sm font-semibold text-gray-900">
            Total Amount
          </span>
          <span className="text-lg font-bold text-gray-900">
            {formatCurrency(grandTotal, totalFare.currency)}
          </span>
        </div>

        {/* Promo Code Section */}
        <PromoCodeSection
          totalAmount={totalFare.gross + ssrTotal}
          currency={totalFare.currency}
          serviceType="FLIGHT"
          appliedPromo={appliedPromo}
          onApplyPromo={onApplyPromo}
        />

        {/* Confirm & Pay button - only on last step */}
        {currentStep === totalSteps - 1 && (
          <>
            <div className="mt-3">
              <BookButton onClick={onSubmit} disabled={isSubmitting} block>
                {isSubmitting
                  ? holdMode ? 'Holding your seats…' : 'Processing...'
                  : holdMode ? 'Hold This Fare' : `Confirm & Pay ${formatCurrency(grandTotal, totalFare.currency)}`}
              </BookButton>
            </div>

            <p className="text-[10px] text-(--color-inactive) text-center">
              {holdMode
                ? 'You pay nothing now. By clicking Hold This Fare, you agree to the fare rules and terms of service.'
                : 'By clicking Confirm & Pay, you agree to the fare rules and terms of service.'}
            </p>
          </>
        )}
      </div>
    </div>
  );
};
