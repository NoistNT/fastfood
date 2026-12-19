import { Skeleton } from '@/modules/core/ui/skeleton';

// Staff page skeleton (header + toolbar card + directory card / mobile rows + pagination)
export function StaffPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 min-w-0 flex-1 basis-full rounded-md sm:min-w-56 sm:basis-auto" />
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-20 rounded-md" />
            <Skeleton className="h-8 w-28 rounded-md" />
          </div>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="hidden xl:block">
          <div className="flex items-center gap-4 border-b px-2 py-2.5">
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
              className="flex items-center gap-4 border-b px-2 py-3 last:border-b-0"
            >
              {Array.from({ length: 6 }).map((_, colIndex) => (
                <Skeleton
                  key={colIndex}
                  className="h-4 flex-1"
                />
              ))}
            </div>
          ))}
        </div>
        <ul className="divide-y xl:hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <li
              key={i}
              className="space-y-3 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
                <Skeleton className="size-8 rounded-md" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-5 w-14 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-md" />
              </div>
              <Skeleton className="h-3 w-36" />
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
