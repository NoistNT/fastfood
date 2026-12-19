'use client';

import { Button } from '@/modules/core/ui/button';

export function ReportRetryAlert({
  message,
  retryLabel,
  onRetry,
  isFetching,
  className,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
  isFetching: boolean;
  className: string;
}) {
  return (
    <div
      role="alert"
      className={className}
    >
      <span className="text-muted-foreground">{message}</span>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        disabled={isFetching}
        aria-busy={isFetching}
      >
        {retryLabel}
      </Button>
    </div>
  );
}
