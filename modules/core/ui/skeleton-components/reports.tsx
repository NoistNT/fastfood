import { Skeleton } from '@/modules/core/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/modules/core/ui/card';
import { ChartSkeleton, ForecastCardSkeleton } from '@/modules/core/ui/skeleton-components/charts';

// Reports page skeleton (header + chart cards + forecast card)
export function ReportsPageSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="h-7 w-32" />
        <Skeleton className="mt-1.5 h-4 w-64" />
      </div>
      <Card>
        <CardHeader className="p-4 pb-3 sm:p-5 sm:pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-64" />
            </div>
            <Skeleton className="h-9 w-28 rounded-md" />
          </div>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          <div className="space-y-4 border-t pt-4">
            <Skeleton className="h-3 w-52" />
            <div className="grid gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={`summary-${index}`}
                  className="space-y-2"
                >
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-8 w-28" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mt-2 h-4 w-56" />
          </CardHeader>
          <CardContent className="px-4 sm:pl-2 sm:pr-6">
            <ChartSkeleton />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-2 h-4 w-48" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <ChartSkeleton />
          </CardContent>
        </Card>
      </div>
      <ForecastCardSkeleton />
    </div>
  );
}
