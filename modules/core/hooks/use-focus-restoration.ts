'use client';

import type { FocusEvent as ReactFocusEvent } from 'react';

import { useCallback, useLayoutEffect, useRef } from 'react';

const FOCUS_HISTORY_LIMIT = 20;
const focusHistory: WeakRef<HTMLElement>[] = [];

function isUsableFocusTarget(element: HTMLElement | null | undefined): element is HTMLElement {
  if (!element) return false;
  if (!element.isConnected) return false;
  if (element === document.body || element === document.documentElement) return false;
  if (element.matches('[hidden], [inert]')) return false;
  if (element.closest('[hidden], [inert]')) return false;
  if (
    element.closest(
      '[role="menu"][data-state="closed"], [data-slot="popover-content"][data-state="closed"], [role="dialog"][data-state="closed"]'
    )
  ) {
    return false;
  }
  if ('disabled' in element && (element as HTMLButtonElement).disabled) return false;
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
    return false;
  }
  return true;
}

let focusHistoryInstalled = false;
const INTERACTIVE_TARGET_SELECTOR =
  'button, a[href], input, select, textarea, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [tabindex]';

function recordFocusTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const candidate = target.closest<Element>(INTERACTIVE_TARGET_SELECTOR);
  if (!(candidate instanceof HTMLElement)) return;
  if (candidate === document.body || candidate === document.documentElement) return;
  if (candidate.closest('[hidden], [inert]')) return;
  if (candidate.matches('[data-slot="dialog-overlay"], [data-slot="sheet-overlay"]')) {
    return;
  }
  for (let index = focusHistory.length - 1; index >= 0; index -= 1) {
    if (focusHistory[index].deref() === candidate) focusHistory.splice(index, 1);
  }
  focusHistory.push(new WeakRef(candidate));
  if (focusHistory.length > FOCUS_HISTORY_LIMIT) focusHistory.shift();
}

function installFocusHistory() {
  if (focusHistoryInstalled || typeof document === 'undefined') return;
  focusHistoryInstalled = true;
  document.addEventListener('focusin', (event) => recordFocusTarget(event.target), true);
  // Pointer/capture fallback for browsers that don't focus buttons on click
  // and for conditionally mounted overlays whose opener predates mount.
  document.addEventListener('pointerdown', (event) => recordFocusTarget(event.target), true);
}

// Installed at module load (module is imported with the page bundle) so the
// first opener click is captured even before any overlay component mounts.
installFocusHistory();

function captureOpener(): HTMLElement | null {
  // Prefer the most recent pointer/focus target: WebKit does not focus buttons
  // on click, so activeElement can still point at a previously focused control.
  for (let index = focusHistory.length - 1; index >= 0; index -= 1) {
    const candidate = focusHistory[index].deref();
    if (isUsableFocusTarget(candidate)) return candidate;
  }
  const active = document.activeElement;
  if (active instanceof HTMLElement && isUsableFocusTarget(active)) {
    return active;
  }
  return null;
}

function findFallbackTarget(): HTMLElement | null {
  for (let index = focusHistory.length - 1; index >= 0; index -= 1) {
    const candidate = focusHistory[index].deref();
    if (isUsableFocusTarget(candidate)) return candidate;
  }
  return null;
}

export interface FocusRestoration {
  /** Call when the overlay content actually mounts open. */
  captureOpener: () => void;
  /** Restores focus to the element that opened the surface; preventDefault when handled. */
  handleCloseAutoFocus: (event: Event) => void;
  /** Keeps focus inside the surface when a focused control becomes disabled or is removed. */
  handleFocusLoss: (event: ReactFocusEvent<HTMLElement>) => void;
}

/**
 * State-driven dialogs opened without a Radix Trigger have no triggerRef, so
 * Radix's close-auto-focus handler prevents its own restore and drops focus to
 * <body>. Capture the opener when the content mounts open and restore it on
 * close. Capture lives in a child of the content so closed overlays don't
 * capture the page body on mount.
 */
export function useFocusRestoration(): FocusRestoration {
  const openerRef = useRef<HTMLElement | null>(null);

  const capture = useCallback(() => {
    openerRef.current = captureOpener();
  }, []);

  const handleCloseAutoFocus = useCallback((event: Event) => {
    const opener = openerRef.current;
    openerRef.current = null;
    const target = isUsableFocusTarget(opener) ? opener : findFallbackTarget();
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    if (document.activeElement !== target) {
      const fallback = findFallbackTarget();
      if (fallback && fallback !== target) fallback.focus({ preventScroll: true });
    }
  }, []);

  const handleFocusLoss = useCallback((event: ReactFocusEvent<HTMLElement>) => {
    const surface = event.currentTarget;
    const next = event.relatedTarget;
    if (next instanceof Node && surface.contains(next)) return;
    if (
      next instanceof Element &&
      next.closest(
        '[role="menu"], [role="listbox"], [role="dialog"], [data-slot="dialog-content"], [data-slot="sheet-content"], [data-slot="popover-content"]'
      )
    ) {
      return;
    }
    if (!surface.isConnected) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && surface.contains(active)) return;
    if (active instanceof HTMLElement) {
      const activeDialog = active.closest(
        '[data-slot="dialog-content"], [data-slot="sheet-content"], [role="dialog"]'
      );
      if (activeDialog && activeDialog !== surface) return;
    }
    surface.focus({ preventScroll: true });
  }, []);

  return { captureOpener: capture, handleCloseAutoFocus, handleFocusLoss };
}

/** Mounted inside overlay content so capture runs only while the surface is open. */
export function FocusCapture({ onCapture }: { onCapture: () => void }) {
  useLayoutEffect(() => {
    onCapture();
  }, [onCapture]);
  return null;
}
