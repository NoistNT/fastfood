'use client';

import { X } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';

interface ActiveFilterChipProps {
  label: string;
  removeLabel: string;
  onRemove: () => void;
  disabled?: boolean;
}

/** Shared removable chip used by the orders board and order history filters. */
export function ActiveFilterChip({
  label,
  removeLabel,
  onRemove,
  disabled = false,
}: ActiveFilterChipProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      aria-label={removeLabel}
      onClick={onRemove}
      disabled={disabled}
    >
      {label}
      <X
        className="ml-1 size-3.5"
        aria-hidden="true"
      />
    </Button>
  );
}
