'use client';

import { useCallback, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';

export interface PasswordRevealState {
  visible: boolean;
  inputType: 'text' | 'password';
  toggle: () => void;
}

/** Shared visibility state and input contract for password fields. */
export function usePasswordReveal(): PasswordRevealState {
  const [visible, setVisible] = useState(false);
  const toggle = useCallback(() => setVisible((current) => !current), []);

  return { visible, inputType: visible ? 'text' : 'password', toggle };
}

export interface PasswordRevealButtonProps {
  visible: boolean;
  onToggle: () => void;
  showLabel: string;
  hideLabel: string;
  disabled?: boolean;
  className?: string;
}

/** Shared eye/eye-off toggle with pressed-state and localized labels. */
export function PasswordRevealButton({
  visible,
  onToggle,
  showLabel,
  hideLabel,
  disabled = false,
  className,
}: PasswordRevealButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className={className}
      onClick={onToggle}
      aria-label={visible ? hideLabel : showLabel}
      aria-pressed={visible}
      disabled={disabled}
    >
      {visible ? (
        <EyeOff
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
      ) : (
        <Eye
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
      )}
    </Button>
  );
}
