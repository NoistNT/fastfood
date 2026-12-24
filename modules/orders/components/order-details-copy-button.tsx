'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Copy } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/modules/core/ui/button';

interface OrderDetailsCopyButtonProps {
  value: string;
  label: string;
  /** Render the label beside the icon (content-width outline button). */
  showLabel?: boolean;
  className?: string;
}

/** Clipboard copy control for order details: icon-only or content-width labeled. */
export function OrderDetailsCopyButton({
  value,
  label,
  showLabel = false,
  className,
}: OrderDetailsCopyButtonProps) {
  const t = useTranslations('Features.dashboard.details');
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    []
  );

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const copiedText = t('copied');

  return (
    <Button
      type="button"
      variant={showLabel ? 'outline' : 'ghost'}
      size={showLabel ? 'sm' : 'icon-compact'}
      onClick={() => void handleCopy()}
      aria-label={copied ? copiedText : label}
      className={cn(
        showLabel
          ? 'w-fit shrink-0 bg-card px-2.5 text-xs [&_svg]:size-3.5'
          : 'text-muted-foreground hover:text-foreground',
        className
      )}
    >
      {copied ? (
        <Check
          className="size-3.5"
          aria-hidden="true"
        />
      ) : (
        <Copy
          className="size-3.5"
          aria-hidden="true"
        />
      )}
      {showLabel && <span>{copied ? copiedText : label}</span>}
    </Button>
  );
}
