import { Star } from 'lucide-react';
import type { OrderStatus } from '../../types/store';

export function RatingStars({
  rating,
  size = 'sm',
  showValue = false,
}: {
  rating: number;
  size?: 'sm' | 'md';
  showValue?: boolean;
}) {
  const dim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      <span className="inline-flex items-center gap-0.5 text-[#E5B653]">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`${dim} ${
              n <= Math.round(rating) ? 'fill-[#E5B653] text-[#E5B653]' : 'text-[#D6C3AC]'
            }`}
            strokeWidth={1.5}
          />
        ))}
      </span>
      {showValue && (
        <span className="text-xs text-[#565A54] tabular-nums ml-0.5">{rating.toFixed(1)}</span>
      )}
    </span>
  );
}

export function getOrderStatusStyle(status: OrderStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'Pending':
      return { label: 'Pending confirmation', colorClass: 'text-[#8F6510]' };
    case 'Processing':
      return { label: 'Preparing in studio', colorClass: 'text-[#B85636]' };
    case 'Packed':
      return { label: 'Wrapped & packed', colorClass: 'text-[#B85636]' };
    case 'Shipped':
      return { label: 'In transit', colorClass: 'text-[#245C45]' };
    case 'Delivered':
      return { label: 'Delivered', colorClass: 'text-[#245C45]' };
    case 'Cancelled':
      return { label: 'Cancelled', colorClass: 'text-[#962828]' };
  }
}

export function formatMoney(value: number): string {
  return `PKR ${Math.round(value).toLocaleString('en-US')}`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
