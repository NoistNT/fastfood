import { cn } from '@/lib/utils';
import { Skeleton } from '@/modules/core/ui/skeleton';

// Order card skeleton matching the real order card anatomy
export function CardSkeleton() {
  return (
    <div className="flex flex-col rounded-xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <Skeleton className="size-9 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-16 rounded-md" />
          </div>
          <Skeleton className="mt-1.5 h-3 w-32" />
        </div>
      </div>
      <Skeleton className="mt-3 h-3 w-44" />
      <div className="mt-3 min-h-10 flex-1 space-y-1.5">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <Skeleton className="mt-2 h-3 w-24" />
      <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
        <div className="space-y-1">
          <Skeleton className="h-2.5 w-10" />
          <Skeleton className="h-5 w-16" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="size-8 rounded-md" />
        </div>
      </div>
    </div>
  );
}

// Orders board skeleton (header + day nav + filters/view toggle + cards)
export function OrdersBoardSkeleton() {
  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="mt-1.5 h-4 w-48" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-40 rounded-md" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
        <Skeleton className="h-9 min-w-52 flex-1 rounded-md" />
        <Skeleton className="h-9 w-32 rounded-md" />
        <Skeleton className="h-9 w-28 rounded-md" />
        <Skeleton className="ml-auto h-9 w-[4.5rem] rounded-md" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

// New order intake skeleton (header + form card with fieldset sections)
export function OrderIntakeSkeleton() {
  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="mb-5 flex items-center justify-between">
        <Skeleton className="h-7 w-28" />
      </div>
      <div className="rounded-xl border bg-card p-4 sm:p-6">
        <div className="space-y-6">
          <div className="space-y-3 rounded-md border p-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-40 rounded-md" />
          </div>
          <div className="space-y-3 rounded-md border p-4">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-9 w-full rounded-md" />
            <div className="flex items-center justify-between">
              <Skeleton className="h-8 w-24 rounded-md" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <div className="space-y-3 rounded-md border p-4">
            <Skeleton className="h-4 w-20" />
            <div className="grid gap-3 sm:grid-cols-3">
              <Skeleton className="h-9 rounded-md" />
              <Skeleton className="h-9 rounded-md" />
              <Skeleton className="h-9 rounded-md" />
            </div>
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-9 w-32 rounded-md" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Order history page skeleton (header + filter card + payout cards + table + pagination)
export function OrderHistoryPageSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-7 w-44" />
        <Skeleton className="mt-1.5 h-4 w-80" />
      </div>
      <div className="space-y-3 rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 min-w-56 flex-1 rounded-md" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton
              key={`filter-${i}`}
              className="h-9 w-28 rounded-md"
            />
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Skeleton className="h-14 w-32 rounded-md" />
          <Skeleton className="h-14 w-32 rounded-md" />
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      </div>
      <div className="rounded-xl border bg-card p-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-1.5 h-3 w-56" />
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={`payout-${i}`}
              className="space-y-2 rounded-lg border bg-muted/20 p-3"
            >
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-36" />
            </div>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-3 border-b px-3 py-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton
              key={`header-${i}`}
              className={cn('h-4 flex-1', i === 7 && 'max-w-8')}
            />
          ))}
        </div>
        {Array.from({ length: 8 }).map((_, rowIndex) => (
          <div
            key={`row-${rowIndex}`}
            className="flex items-center gap-3 border-b px-3 py-3 last:border-b-0"
          >
            {Array.from({ length: 8 }).map((_, colIndex) => (
              <Skeleton
                key={`cell-${rowIndex}-${colIndex}`}
                className={cn('h-4 flex-1', colIndex === 7 && 'max-w-8')}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-8 w-40 rounded-md" />
      </div>
    </div>
  );
}
