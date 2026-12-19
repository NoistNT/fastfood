import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { deferred } from '@/test/utils/deferred';

describe('useDialogAction', () => {
  it('runs one action at a time, blocks dismissal while pending, and closes on success', async () => {
    const onOpenChange = vi.fn();
    const pending = deferred();
    const { result } = renderHook(() => useDialogAction(onOpenChange));

    let first!: Promise<boolean>;
    act(() => {
      first = result.current.run(() => pending.promise);
    });

    expect(result.current.isPending).toBe(true);
    expect(result.current.handleOpenChange(false)).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();

    const secondAction = vi.fn();
    let second!: Promise<boolean>;
    act(() => {
      second = result.current.run(secondAction);
    });
    await expect(second).resolves.toBe(false);
    expect(secondAction).not.toHaveBeenCalled();

    await act(async () => {
      pending.resolve();
      await first;
    });

    await expect(first).resolves.toBe(true);
    expect(result.current.isPending).toBe(false);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps the dialog open when the action resolves false', async () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useDialogAction(onOpenChange));

    let outcome!: boolean;
    await act(async () => {
      outcome = await result.current.run(async () => false);
    });

    expect(outcome).toBe(false);
    expect(result.current.isPending).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('keeps the dialog open when the action throws', async () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useDialogAction(onOpenChange));

    let outcome!: boolean;
    await act(async () => {
      outcome = await result.current.run(async () => {
        throw new Error('Nope');
      });
    });

    expect(outcome).toBe(false);
    expect(result.current.isPending).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('hands closing to the parent callback and keeps the dialog open on failure', async () => {
    const onOpenChange = vi.fn();
    const { result } = renderHook(() => useDialogAction(onOpenChange, { closeOnSuccess: false }));

    let outcome!: boolean;
    await act(async () => {
      outcome = await result.current.run(async () => true);
    });

    expect(outcome).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => {
      outcome = await result.current.run(async () => {
        throw new Error('Nope');
      });
    });
    expect(outcome).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('blocks dismissal while external busy state is active', () => {
    const onOpenChange = vi.fn();
    const { result, rerender } = renderHook(
      ({ isBusy }) => useDialogAction(onOpenChange, { isBusy }),
      { initialProps: { isBusy: true } }
    );

    expect(result.current.handleOpenChange(false)).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(result.current.handleOpenChange(true)).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(true);

    onOpenChange.mockClear();
    rerender({ isBusy: false });
    expect(result.current.handleOpenChange(false)).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
