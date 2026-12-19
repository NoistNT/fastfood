import { cn } from '@/lib/utils';
import { Skeleton } from '@/modules/core/ui/skeleton';

// Customers page skeleton (header + toolbar card + directory card + pagination)
export function CustomersPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 min-w-0 flex-1 basis-full rounded-md sm:min-w-56 sm:basis-auto" />
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-20 rounded-md" />
            <Skeleton className="h-8 w-32 rounded-md" />
          </div>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="hidden md:block">
          <div className="flex items-center gap-4 border-b px-2 py-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton
                key={i}
                className={cn('h-4 flex-1', i === 4 && 'max-w-10')}
              />
            ))}
          </div>
          {Array.from({ length: 6 }).map((_, rowIndex) => (
            <div
              key={rowIndex}
              className="flex items-center gap-4 border-b px-2 py-3 last:border-b-0"
            >
              {Array.from({ length: 5 }).map((_, colIndex) => (
                <Skeleton
                  key={colIndex}
                  className={cn('h-4 flex-1', colIndex === 4 && 'max-w-10')}
                />
              ))}
            </div>
          ))}
        </div>
        <ul className="divide-y md:hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <li
              key={i}
              className="space-y-3 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="size-8 rounded-md" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-44" />
                <Skeleton className="h-3 w-36" />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3 w-40" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20 rounded-md" />
          <Skeleton className="h-8 w-16 rounded-md" />
        </div>
      </div>
    </div>
  );
}

// Customer detail skeleton (header + contact card + recent-orders card)
export function CustomerDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            key={index}
            className="space-y-4 rounded-lg border bg-card p-6"
          >
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
