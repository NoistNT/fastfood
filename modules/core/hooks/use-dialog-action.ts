'use client';

import { useCallback, useRef, useState } from 'react';

/**
 * Dialog actions resolve `false` (or throw) to stay open; resolving `true`
 * or `void` closes through `onOpenChange(false)`.
 */
export type DialogActionResult = boolean | void;

export interface UseDialogActionOptions {
  /** Extra in-flight state that must also block dismissal (e.g. preview loading). */
  isBusy?: boolean;
  /** Set false when a success callback hands closing to the parent. */
  closeOnSuccess?: boolean;
}

export interface UseDialogActionResult {
  isPending: boolean;
  run: (action: () => DialogActionResult | Promise<DialogActionResult>) => Promise<boolean>;
  handleOpenChange: (next: boolean) => boolean;
}

/**
 * Shared async lifecycle for dialog-owned confirmations and submissions:
 * single-flight protection, pending state for disabled/busy controls, the
 * failure convention, close-on-success, and a dismissal guard that blocks
 * Cancel/Escape/X/overlay while a dialog is busy.
 */
export function useDialogAction(
  onOpenChange: (open: boolean) => void,
  { isBusy = false, closeOnSuccess = true }: UseDialogActionOptions = {}
): UseDialogActionResult {
  const [isPending, setIsPending] = useState(false);
  const pendingRef = useRef(false);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next && (pendingRef.current || isBusy)) return false;
      onOpenChange(next);
      return true;
    },
    [isBusy, onOpenChange]
  );

  const run = useCallback(
    async (action: () => DialogActionResult | Promise<DialogActionResult>): Promise<boolean> => {
      if (pendingRef.current) return false;
      pendingRef.current = true;
      setIsPending(true);
      try {
        const outcome = await action();
        if (outcome === false) return false;
        if (closeOnSuccess) onOpenChange(false);
        return true;
      } catch {
        return false;
      } finally {
        pendingRef.current = false;
        setIsPending(false);
      }
    },
    [closeOnSuccess, onOpenChange]
  );

  return { isPending, run, handleOpenChange };
}
