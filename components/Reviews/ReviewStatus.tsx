import { CheckCircle2, Clock } from 'lucide-react';
import type { BookingReview } from '@/lib/reviews-api';

/** "Awaiting approval" until our team publishes the review, then "Live on our site". */
export function ReviewStatusPill({ status }: { status: BookingReview['status'] }) {
  return status === 'PUBLISHED' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-semibold text-(--color-success)">
      <CheckCircle2 className="h-3 w-3" /> Live on our site
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
      <Clock className="h-3 w-3" /> Awaiting approval
    </span>
  );
}
