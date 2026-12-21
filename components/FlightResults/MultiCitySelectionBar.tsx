'use client';

import { moneyDigits } from '@/lib/money';
import type { FlightResult } from '@/lib/flights-api';
import { BookButton, GrossNetPrice } from '@/components/Results/ui';

interface MultiCitySelectionBarProps {
  legs: Array<{ from: string; to: string }>;
  selected: Array<FlightResult | null>;
  currency: string;
  onBook: () => void;
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    ...moneyDigits(amount),
  }).format(amount);
}

export const MultiCitySelectionBar = ({
  legs,
  selected,
  currency,
  onBook,
}: MultiCitySelectionBarProps) => {
  const selectedCount = selected.filter(Boolean).length;
  const canBook = selectedCount === legs.length && legs.length > 0;
  const grossTotal = selected.reduce((sum, f) => sum + (f?.grossFare || 0), 0);
  const netTotal = selected.reduce((sum, f) => sum + (f?.netPrice ?? f?.grossFare ?? 0), 0);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-(--color-tertiary-button) shadow-[0_-8px_24px_rgba(14,34,56,0.08)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 overflow-x-auto min-w-0">
          {legs.map((leg, i) => (
            <div
              key={i}
              className={`flex-shrink-0 flex items-center gap-2 border rounded-xl px-3 py-1.5 ${
                selected[i] ? 'border-(--color-links)/40 bg-(--color-primary-tint)' : 'border-dashed border-slate-300 bg-white'
              }`}
            >
              <span className="text-[11px] font-bold text-gray-500">{i + 1}</span>
              <div className="min-w-0">
                <div className="text-[12px] font-semibold text-(--color-foreground) leading-tight whitespace-nowrap">
                  {leg.from} → {leg.to}
                </div>
                <div className="text-[11px] text-gray-500 leading-tight whitespace-nowrap">
                  {selected[i]
                    ? `${selected[i]!.airlineName.split('|')[0]} · ${formatCurrency(selected[i]!.grossFare, currency)}`
                    : 'Not selected'}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 flex-shrink-0">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wide text-gray-400 leading-tight">
              Total ({selectedCount}/{legs.length})
            </div>
            {canBook ? (
              <GrossNetPrice
                className="text-xl"
                gross={formatCurrency(grossTotal, currency)}
                net={formatCurrency(netTotal, currency)}
              />
            ) : (
              <div className="text-xl font-bold text-(--color-foreground) leading-tight">-</div>
            )}
          </div>
          <BookButton onClick={onBook} disabled={!canBook}>
            Book Now
          </BookButton>
        </div>
      </div>
    </div>
  );
};
