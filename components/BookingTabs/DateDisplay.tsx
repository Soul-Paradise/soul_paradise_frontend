'use client';

import { CalendarDays, Plus } from 'lucide-react';
import { DateValue, FieldLabel, fieldCell } from './ui';

interface DateDisplayProps {
  label: string;
  value: string; // YYYY-MM-DD
  disabled?: boolean;
  /** Small line under the field when disabled. */
  emptyText?: string;
  /** Main line when disabled, e.g. "Add return". */
  addText?: string;
  active?: boolean;
  onClick?: () => void;
  onClickWhenEmpty?: () => void;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const DAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday', 'Saturday',
];

function formatDateDisplay(dateStr: string) {
  const date = new Date(dateStr + 'T00:00:00');
  const day = date.getDate();
  const month = MONTHS[date.getMonth()];
  const year = date.getFullYear().toString().slice(-2);
  const dayOfWeek = DAYS[date.getDay()];
  return { day, month, year, dayOfWeek };
}

export const DateDisplay = ({
  label,
  value,
  disabled = false,
  emptyText = 'Select date',
  addText = 'Add date',
  active = false,
  onClick,
  onClickWhenEmpty,
}: DateDisplayProps) => {
  const handleClick = () => {
    if (disabled) {
      onClickWhenEmpty?.();
      return;
    }
    onClick?.();
  };

  // A disabled field (e.g. Return on a one-way search) never shows the date it
  // still holds in state - that read as a real return date. It offers to add
  // one instead; clicking it switches the search (onClickWhenEmpty).
  const parsed = value && !disabled ? formatDateDisplay(value) : null;

  if (disabled) {
    return (
      <div className="relative flex-1 min-w-0">
        <button
          type="button"
          onClick={handleClick}
          aria-label={`${label}: not needed for this trip. ${addText}`}
          className={`group w-full h-full cursor-pointer ${fieldCell(false)}`}
        >
          <div className="opacity-60 group-hover:opacity-90 transition-opacity">
            <FieldLabel icon={CalendarDays}>{label}</FieldLabel>
          </div>
          <div className="flex items-center gap-1 text-xl font-bold leading-tight text-gray-400 transition-colors group-hover:text-(--color-links)">
            <Plus className="h-4 w-4 shrink-0" strokeWidth={3} aria-hidden="true" />
            {addText}
          </div>
          <div className="mt-1 text-xs text-gray-400 leading-snug">{emptyText}</div>
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex-1 min-w-0">
      <button
        type="button"
        onClick={handleClick}
        className={`w-full h-full cursor-pointer ${fieldCell(active)}`}
      >
        <FieldLabel icon={CalendarDays} active={active}>
          {label}
        </FieldLabel>
        {parsed ? (
          <DateValue day={parsed.day} monthYear={`${parsed.month}'${parsed.year}`} weekday={parsed.dayOfWeek} />
        ) : (
          <div className="text-xs text-gray-400 leading-relaxed">Select date</div>
        )}
      </button>
    </div>
  );
};
