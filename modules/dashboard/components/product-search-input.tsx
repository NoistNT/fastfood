'use client';

import { Search } from 'lucide-react';

import { Input } from '@/modules/core/ui/input';

interface ProductSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
}

export function ProductSearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: ProductSearchInputProps) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="min-h-11 pl-9"
      />
    </div>
  );
}
