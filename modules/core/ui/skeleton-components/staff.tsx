import { cn } from '@/lib/utils';
import { Skeleton } from '@/modules/core/ui/skeleton';

// Staff page skeleton (header + action + card table / mobile rows)
export function StaffPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="hidden md:block">
          <div className="flex items-center gap-4 border-b px-3 py-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-4 flex-1"
              />
            ))}
          </div>
          {Array.from({ length: 5 }).map((_, rowIndex) => (
            <div
              key={rowIndex}
              className="flex items-center gap-4 border-b px-3 py-3 last:border-b-0"
            >
              {Array.from({ length: 6 }).map((_, colIndex) => (
                <Skeleton
                  key={colIndex}
                  className={cn('h-4 flex-1', colIndex === 5 && 'max-w-8')}
                />
              ))}
            </div>
          ))}
        </div>
        <ul className="divide-y md:hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <li
              key={i}
              className="p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="size-8 rounded-md" />
              </div>
              <div className="mt-2 flex gap-2">
                <Skeleton className="h-5 w-14 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-md" />
              </div>
              <Skeleton className="mt-2 h-3 w-36" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
