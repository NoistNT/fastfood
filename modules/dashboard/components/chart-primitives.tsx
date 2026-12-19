'use client';

import { Button } from '@/modules/core/ui/button';

export const CHART_PLOT_HEIGHT = 350;

export const CHART_TOOLTIP_CONTENT_STYLE = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 'var(--radius)',
  color: 'hsl(var(--card-foreground))',
};
export const CHART_TOOLTIP_LABEL_STYLE = { color: 'hsl(var(--card-foreground))' };
export const CHART_TOOLTIP_ITEM_STYLE = { color: 'hsl(var(--card-foreground))' };

export function ChartError({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex h-[350px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-sm text-muted-foreground"
    >
      <p>{message}</p>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
      >
        {retryLabel}
      </Button>
    </div>
  );
}

export function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="flex h-[350px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
      {message}
    </div>
  );
}
