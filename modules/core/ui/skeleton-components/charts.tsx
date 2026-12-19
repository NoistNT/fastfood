import { Skeleton } from '@/modules/core/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/modules/core/ui/card';

// Chart skeleton (matches the 350px chart area)
export function ChartSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-4 w-[120px]" />
      <Skeleton className="h-[350px] w-full rounded-lg" />
    </div>
  );
}

export function ForecastContentSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-3 w-full max-w-md" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2"
          >
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
      <Skeleton className="h-4 w-40" />
    </div>
  );
}

export function ForecastCardSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-36" />
        <Skeleton className="mt-2 h-4 w-64" />
      </CardHeader>
      <CardContent>
        <ForecastContentSkeleton />
      </CardContent>
    </Card>
  );
}
