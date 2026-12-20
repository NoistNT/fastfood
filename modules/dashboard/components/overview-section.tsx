'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';
import { Info } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { CardDescription, CardHeader, CardTitle } from '@/modules/core/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';

interface OverviewCardHeaderProps {
  title: string;
  description: string;
  titleAccessory?: ReactNode;
}

export function OverviewCardHeader({
  title,
  description,
  titleAccessory,
}: OverviewCardHeaderProps) {
  return (
    <CardHeader className="pb-3">
      <div className="space-y-1.5 border-b pb-3">
        <div className="flex items-center gap-1">
          <CardTitle>{title}</CardTitle>
          {titleAccessory}
        </div>
        <CardDescription>{description}</CardDescription>
      </div>
    </CardHeader>
  );
}

interface OverviewInfoPopoverProps {
  label: string;
  children: ReactNode;
}

export function OverviewInfoPopover({ label, children }: OverviewInfoPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
        >
          <Info
            className="size-4"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={12}
        aria-label={label}
        className="w-72 max-w-[calc(100vw-2rem)] text-sm leading-relaxed text-muted-foreground"
      >
        {children}
      </PopoverContent>
    </Popover>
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
