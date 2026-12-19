'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    EDITABLE_TAGS.has(target.tagName) ||
    target.isContentEditable ||
    target.closest('[contenteditable=""], [contenteditable="true"]') !== null
  );
}

function isInsideDialog(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[role="dialog"]') !== null;
}

/**
 * Dashboard keyboard shortcuts. Mounted only in the operational dashboard
 * shell; Escape/Tab/focus management belongs to the Radix primitives.
 */
export function KeyboardShortcuts() {
  const router = useRouter();

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (isInsideDialog(event.target) || isInsideDialog(document.activeElement)) return;

      // Ctrl+K or Cmd+K for search/command palette
      if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
        event.preventDefault();

        // Focus the current search input if present, otherwise open orders.
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[type="search"], input[placeholder*="search" i]'
        );
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        } else {
          router.push('/dashboard/orders');
        }
        return;
      }

      if (event.altKey && (event.key === 'd' || event.key === 'o')) {
        if (isEditableTarget(event.target)) return;
        event.preventDefault();
        router.push(event.key === 'd' ? '/dashboard' : '/dashboard/orders');
      }
    },
    [router]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return null;
}
