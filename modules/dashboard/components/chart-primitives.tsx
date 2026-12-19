'use client';

import type { ReactNode } from 'react';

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

export function ChartError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className={`flex ${CHART_PLOT_HEIGHT_CLASS} flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground`}
    >
      <p>{message}</p>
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

export function ChartLoading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
