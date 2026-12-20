'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';

import { CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';

interface OverviewCardHeaderProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function OverviewCardHeader({ title, description, action }: OverviewCardHeaderProps) {
  return (
    <CardHeader className="pb-3">
      <div className="flex items-start justify-between gap-3 border-b pb-3">
        <div className="space-y-1.5">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {action}
      </div>
    </CardHeader>
  );
}

interface OverviewListProps {
  children: ReactNode;
}

export function OverviewList({ children }: OverviewListProps) {
  return <ul className="divide-y rounded-lg border">{children}</ul>;
}

interface OverviewListRowProps {
  href: string;
  children: ReactNode;
}

export function OverviewListRow({ href, children }: OverviewListRowProps) {
  return (
    <li className="first:rounded-t-lg last:rounded-b-lg transition-colors hover:bg-accent">
      <Link
        href={href}
        className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5"
      >
        {children}
      </Link>
    </li>
  );
}

interface OverviewEmptyStateProps {
  message: string;
  action: ReactNode;
  icon?: ReactNode;
}

export function OverviewEmptyState({ message, action, icon }: OverviewEmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      {icon ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {icon}
          <p>{message}</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{message}</p>
      )}
      {action}
    </div>
  );
}
