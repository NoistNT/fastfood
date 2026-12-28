'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Copy } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { cn } from '@/lib/utils';

interface OrderDetailsCopyButtonProps {
  value: string;
  label: string;
  className?: string;
}

/** Clipboard copy icon button for order details. */
export function OrderDetailsCopyButton({ value, label, className }: OrderDetailsCopyButtonProps) {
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
      variant="ghost"
      size="icon-compact"
      onClick={() => void handleCopy()}
      aria-label={copied ? copiedText : label}
      className={cn('text-muted-foreground hover:text-foreground', className)}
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
    </Button>
  );
}
