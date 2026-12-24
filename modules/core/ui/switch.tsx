'use client';

import type * as React from 'react';

import * as SwitchPrimitive from '@radix-ui/react-switch';

import { cn } from '@/lib/utils';

function Switch({
  className,
  size = 'default',
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: 'sm' | 'default';
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        'peer group/switch inline-flex shrink-0 items-center rounded-full p-0.5 shadow-xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed data-[size=default]:h-5 data-[size=default]:w-9 data-[size=sm]:h-4 data-[size=sm]:w-7 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input disabled:data-[state=checked]:bg-disabled disabled:data-[state=unchecked]:bg-disabled',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          'pointer-events-none block rounded-full bg-card ring-0 transition-transform group-data-[state=checked]/switch:bg-primary-foreground group-disabled/switch:bg-disabled-foreground group-data-[state=unchecked]/switch:translate-x-0',
          size === 'sm'
            ? 'size-3 group-data-[state=checked]/switch:translate-x-3'
            : 'size-4 group-data-[state=checked]/switch:translate-x-4'
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
