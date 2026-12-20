import { Skeleton } from '@/modules/core/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/modules/core/ui/card';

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

function OverviewCardHeaderSkeleton({
  titleWidth,
  descriptionWidth,
  withAccessory = false,
}: {
  titleWidth: string;
  descriptionWidth: string;
  withAccessory?: boolean;
}) {
  return (
    <CardHeader className="pb-3">
      <div className="space-y-1.5 border-b pb-3">
        <div className="flex items-center gap-1">
          <Skeleton className={`h-5 ${titleWidth}`} />
          {withAccessory && <Skeleton className="size-8 rounded-md" />}
        </div>
        <Skeleton className={`h-4 ${descriptionWidth}`} />
      </div>
    </CardHeader>
  );
}

// Dashboard overview page skeleton (header + queue counters + active queue /
// needs attention / recent orders grid matching the real layout).
export function DashboardOverviewSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3">
        <Skeleton className="col-start-1 row-start-1 h-9 w-36" />
        <Skeleton className="col-start-2 row-start-1 row-span-2 h-9 w-28 self-start rounded-md sm:self-end" />
        <Skeleton className="col-span-2 col-start-1 row-start-2 h-4 w-full max-w-72 sm:col-span-1" />
      </div>

      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-20 rounded-md" />
      </div>

      <Card>
        <OverviewCardHeaderSkeleton
          titleWidth="w-32"
          descriptionWidth="w-72"
          withAccessory
        />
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
          <div className="mt-3 grid grid-cols-2 gap-1.5 border-t pt-3 sm:gap-2">
            <Skeleton className="h-9 rounded-md" />
            <Skeleton className="h-9 rounded-md" />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="order-1 lg:order-none lg:col-span-3 lg:col-start-1 lg:row-start-1">
          <Card>
            <OverviewCardHeaderSkeleton
              titleWidth="w-36"
              descriptionWidth="w-48"
            />
            <CardContent className="pt-0">
              <div className="space-y-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <QueueRowSkeleton key={`queue-${i}`} />
                ))}
              </div>
              <div className="mt-3 flex items-center justify-end border-t pt-3">
                <Skeleton className="h-4 w-20" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="order-2 lg:order-none lg:col-span-2 lg:col-start-4 lg:row-start-1">
          <Card>
            <OverviewCardHeaderSkeleton
              titleWidth="w-32"
              descriptionWidth="w-48"
              withAccessory
            />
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
            <OverviewCardHeaderSkeleton
              titleWidth="w-32"
              descriptionWidth="w-48"
            />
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
