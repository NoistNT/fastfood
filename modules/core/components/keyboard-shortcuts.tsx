'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const SEARCH_INPUT_SELECTOR = [
  'input[type="search"]',
  'input[role="combobox"][aria-autocomplete="list"]',
  'input[placeholder*="search" i]',
  'input[placeholder*="buscar" i]',
  '[role="search"] input',
].join(', ');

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

function isVisibleSearchInput(input: HTMLInputElement): boolean {
  if (input.disabled || input.readOnly || input.hidden) return false;
  if (input.closest('[hidden], [inert], [aria-hidden="true"], [role="dialog"]')) return false;
  for (let node: HTMLElement | null = input; node; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
  }
  return true;
}

function findVisibleSearchInput(): HTMLInputElement | null {
  for (const input of Array.from(
    document.querySelectorAll<HTMLInputElement>(SEARCH_INPUT_SELECTOR)
  )) {
    if (isVisibleSearchInput(input)) return input;
  }
  return null;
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

      // Ctrl+K or Cmd+K focuses the visible page search input; never navigates.
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        const searchInput = findVisibleSearchInput();
        if (!searchInput) return;
        event.preventDefault();
        searchInput.focus();
        searchInput.select();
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
