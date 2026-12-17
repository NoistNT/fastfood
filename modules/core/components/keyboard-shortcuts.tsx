'use client';

import { useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

export function KeyboardShortcuts() {
  const router = useRouter();

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Ctrl+K or Cmd+K for search/command palette
      if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
        event.preventDefault();

        // Focus the current search input if present, otherwise open orders.
        const searchInput = document.querySelector(
          'input[type="search"], input[placeholder*="search" i]'
        ) as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        } else {
          router.push('/dashboard/orders');
        }
      }

      // Alt+D for dashboard
      if (event.altKey && event.key === 'd') {
        event.preventDefault();
        router.push('/dashboard');
      }

      // Alt+O for orders
      if (event.altKey && event.key === 'o') {
        event.preventDefault();
        router.push('/dashboard/orders');
      }

      // Escape key handling for modals and overlays
      if (event.key === 'Escape') {
        // Close any open dialogs
        const openDialog = document.querySelector(
          '[role="dialog"][aria-hidden="false"], [data-radix-dialog-content]'
        );
        if (openDialog) {
          const closeButton = openDialog.querySelector(
            '[data-radix-dialog-close], button[aria-label*="close" i]'
          ) as HTMLElement;
          if (closeButton) {
            closeButton.click();
          }
        }

        // Close dropdown menus
        const openDropdown = document.querySelector(
          '[data-radix-collection-item][data-state="open"]'
        );
        if (openDropdown) {
          const trigger = document.querySelector(
            '[data-radix-collection-item][aria-expanded="true"]'
          ) as HTMLElement;
          if (trigger) {
            trigger.click();
          }
        }
      }

      // Tab navigation improvements
      if (event.key === 'Tab') {
        // Ensure focus stays within modal when open
        const activeModal = document.querySelector('[role="dialog"][aria-hidden="false"]');
        if (activeModal) {
          const focusableElements = activeModal.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          const firstElement = focusableElements[0] as HTMLElement;
          const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement;

          if (event.shiftKey) {
            // Shift+Tab
            if (document.activeElement === firstElement) {
              event.preventDefault();
              lastElement.focus();
            }
          } else {
            // Tab
            if (document.activeElement === lastElement) {
              event.preventDefault();
              firstElement.focus();
            }
          }
        }
      }
    },
    [router]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return null; // This component doesn't render anything
}
