'use client';

import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  rating: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onRate?: (stars: number) => void;
}

export function StarRating({ rating, max = 5, size = 'sm', interactive = false, onRate }: StarRatingProps) {
  const sizeClass = { sm: 'w-3.5 h-3.5', md: 'w-5 h-5', lg: 'w-6 h-6' }[size];
  const gapClass = { sm: 'gap-0.5', md: 'gap-0.5', lg: 'gap-1' }[size];

  return (
    <div className={cn('flex items-center', gapClass)}>
      {Array.from({ length: max }, (_, i) => {
        const starNum = i + 1;
        const filled = rating >= starNum;
        const halfFilled = !filled && rating >= starNum - 0.5;

        return (
          <button
            key={i}
            type="button"
            disabled={!interactive}
            onClick={() => interactive && onRate?.(starNum)}
            className={cn(
              'shrink-0 transition-transform',
              interactive && 'cursor-pointer hover:scale-110 active:scale-95',
              !interactive && 'cursor-default'
            )}
          >
            <Star
              className={cn(
                sizeClass,
                'transition-colors',
                filled
                  ? 'text-amber-400 fill-amber-400'
                  : halfFilled
                    ? 'text-amber-400 fill-amber-400/50'
                    : 'text-muted-foreground/40'
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function StarDisplay({ rating, count, size = 'sm' }: { rating: number; count?: number; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div className="flex items-center gap-1.5">
      <StarRating rating={rating} size={size} />
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">
          {rating > 0 ? `${rating}` : 'No ratings'}
          {count > 0 && ` (${count})`}
        </span>
      )}
    </div>
  );
}