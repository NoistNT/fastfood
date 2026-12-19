import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pushMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

import { KeyboardShortcuts } from '@/modules/core/components/keyboard-shortcuts';

describe('KeyboardShortcuts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (document.activeElement as HTMLElement | null)?.blur?.();
  });

  it('focuses and selects the search input on Ctrl+K', () => {
    render(
      <>
        <KeyboardShortcuts />
        <input
          type="search"
          data-testid="search"
          defaultValue="pending"
        />
      </>
    );
    const input = screen.getByTestId<HTMLInputElement>('search');

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });

    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('pending'.length);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('is a no-op on Ctrl+K when there is no visible search input', () => {
    render(<KeyboardShortcuts />);

    fireEvent.keyDown(document, { key: 'k', metaKey: true });

    expect(pushMock).not.toHaveBeenCalled();
  });

  it('ignores hidden search inputs on Ctrl+K', () => {
    render(
      <>
        <KeyboardShortcuts />
        <input
          type="search"
          data-testid="hidden-search"
          hidden
        />
        <div style={{ display: 'none' }}>
          <input
            type="search"
            data-testid="collapsed-search"
          />
        </div>
      </>
    );

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true });

    expect(screen.getByTestId('hidden-search')).not.toHaveFocus();
    expect(screen.getByTestId('collapsed-search')).not.toHaveFocus();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('navigates with Alt+D and Alt+O', () => {
    render(<KeyboardShortcuts />);

    fireEvent.keyDown(document, { key: 'd', altKey: true });
    expect(pushMock).toHaveBeenLastCalledWith('/dashboard');

    fireEvent.keyDown(document, { key: 'o', altKey: true });
    expect(pushMock).toHaveBeenLastCalledWith('/dashboard/orders');
  });

  it('ignores Alt shortcuts while typing in editable fields', () => {
    render(
      <>
        <KeyboardShortcuts />
        <input data-testid="input" />
        <textarea data-testid="textarea" />
        <select data-testid="select">
          <option>one</option>
        </select>
        <div
          data-testid="editable"
          contentEditable
          suppressContentEditableWarning
        />
      </>
    );

    for (const testId of ['input', 'textarea', 'select', 'editable']) {
      fireEvent.keyDown(screen.getByTestId(testId), { key: 'd', altKey: true });
    }

    expect(pushMock).not.toHaveBeenCalled();
  });

  it('ignores shortcuts when the event was already handled', () => {
    render(<KeyboardShortcuts />);

    const event = new KeyboardEvent('keydown', {
      key: 'd',
      altKey: true,
      bubbles: true,
      cancelable: true,
    });
    event.preventDefault();
    document.dispatchEvent(event);

    expect(pushMock).not.toHaveBeenCalled();
  });

  it('ignores shortcuts while focus is inside a dialog', () => {
    render(
      <>
        <KeyboardShortcuts />
        <input
          type="search"
          data-testid="search"
        />
        <div role="dialog">
          <button type="button">inside</button>
        </div>
      </>
    );
    const button = screen.getByRole('button', { name: 'inside' });
    button.focus();

    fireEvent.keyDown(button, { key: 'd', altKey: true });
    fireEvent.keyDown(button, { key: 'k', ctrlKey: true });

    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('search')).not.toHaveFocus();
  });

  it('leaves Escape handling to the dialog primitive', () => {
    const closeClick = vi.fn();
    render(
      <>
        <KeyboardShortcuts />
        <div
          role="dialog"
          aria-hidden="false"
        >
          <button
            type="button"
            aria-label="Close"
            onClick={closeClick}
          >
            Close
          </button>
        </div>
      </>
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(closeClick).not.toHaveBeenCalled();
  });
});
