import { Skeleton } from '@/modules/core/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/modules/core/ui/card';

// Dashboard overview stat card skeleton
export function DashboardCardSkeleton() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-4" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-8 w-16" />
      </CardContent>
    </Card>
  );
}

function QueueRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 px-2 py-2">
      <div className="min-w-0 space-y-1.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-24" />
      </div>
      <Skeleton className="h-5 w-16 rounded-md" />
    </div>
  );
}

function AttentionRowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 px-2 py-2">
      <div className="flex items-start gap-2.5">
        <Skeleton className="mt-0.5 size-4 shrink-0" />
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-44" />
        </div>
      </div>
      <Skeleton className="size-4 shrink-0" />
    </div>
  );
}

// Dashboard overview page skeleton (header + queue counters + active queue /
// needs attention / recent orders grid matching the real layout).
export function DashboardOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Skeleton className="h-9 w-36" />
          <Skeleton className="mt-2 h-4 w-72" />
        </div>
        <Skeleton className="h-9 w-28 rounded-md" />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-2 h-4 w-72" />
        </CardHeader>
        <CardContent className="pt-0">
          <div className="grid grid-cols-2 gap-1 md:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={`counter-${i}`}
                className="space-y-2 rounded-lg p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="size-4" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-7 w-10" />
                  <Skeleton className="size-4" />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-4 border-t px-3 pt-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-24" />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="order-1 lg:order-none lg:col-span-3 lg:col-start-1 lg:row-start-1">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-4 w-48" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <QueueRowSkeleton key={`queue-${i}`} />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="order-2 lg:order-none lg:col-span-2 lg:col-start-4 lg:row-start-1">
          <Card>
            <CardHeader className="pb-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="mt-2 h-4 w-48" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-1">
                {Array.from({ length: 3 }).map((_, i) => (
                  <AttentionRowSkeleton key={`attention-${i}`} />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="order-3 lg:order-none lg:col-span-3 lg:col-start-1 lg:row-start-2">
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="mt-2 h-4 w-48" />
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={`recent-${i}`}
                    className="flex items-center justify-between gap-3 px-2 py-2"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-5 w-16 rounded-md" />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
