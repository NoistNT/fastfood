import { Skeleton } from '@/modules/core/ui/skeleton';
import { DataTableSkeleton } from '@/modules/core/ui/skeleton-components/table';

// Products page skeleton (header + desktop DataTable + mobile cards)
export function ProductsPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-7 w-28" />
        <Skeleton className="h-9 w-32 rounded-md" />
      </div>
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card px-2 py-0 md:block">
        <DataTableSkeleton
          rows={5}
          columns={6}
        />
      </div>
      <ul className="space-y-3 md:hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <li
            key={i}
            className="rounded-xl border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-5 w-20 rounded-md" />
            </div>
            <div className="mt-3 border-t pt-3">
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
