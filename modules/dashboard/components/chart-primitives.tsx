'use client';

import { Button } from '@/modules/core/ui/button';

export const CHART_PLOT_HEIGHT = 350;
export const CHART_PLOT_HEIGHT_CLASS = 'h-[350px]';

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
  /** Omit when a shared error surface elsewhere owns the retry action. */
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className={`flex ${CHART_PLOT_HEIGHT_CLASS} flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground`}
    >
      <p>{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

export function ChartEmpty({ message }: { message: string }) {
  return (
    <div
      className={`flex ${CHART_PLOT_HEIGHT_CLASS} items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground`}
    >
      {message}
    </div>
  );
}
