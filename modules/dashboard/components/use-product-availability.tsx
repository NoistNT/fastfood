'use client';

import type { ProductCatalogItem } from '@/modules/products/types';
import type { Dispatch, SetStateAction } from 'react';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';

import { ToastAction } from '@/modules/core/ui/toast';
import { toast } from '@/modules/core/hooks/use-toast';
import { mutateJson } from '@/modules/core/lib/api-client';

interface AvailabilityMutationRequest {
  product: ProductCatalogItem;
  nextAvailable: boolean;
  rollbackAvailable: boolean;
  failureTitle: string;
  failureDescription?: string;
  request: () => Promise<unknown>;
}

interface UndoAvailabilityRequest {
  product: ProductCatalogItem;
  restoreAvailable: boolean;
  rollbackAvailable: boolean;
  failureTitle: string;
}

interface UseProductAvailabilityOptions {
  setProducts: Dispatch<SetStateAction<ProductCatalogItem[]>>;
}

function patchProductAvailability(productId: number, available: boolean, failureTitle: string) {
  return mutateJson(`/api/products/${productId}`, {
    method: 'PATCH',
    json: { available },
    fallbackErrorMessage: failureTitle,
  });
}

/**
 * Mobile catalog optimistic availability mutations: switches PATCH `{ available }`
 * with Undo, archive DELETEs and restores via PATCH `{ available: true }`, and
 * failures roll the local catalog back with a destructive toast.
 */
export function useProductAvailability({ setProducts }: UseProductAvailabilityOptions) {
  const t = useTranslations('Features.dashboard.products');
  const [pendingAvailabilityIds, setPendingAvailabilityIds] = useState<Set<number>>(
    () => new Set()
  );

  const setAvailability = useCallback(
    (productId: number, available: boolean) => {
      setProducts((current) =>
        current.map((product) => (product.id === productId ? { ...product, available } : product))
      );
    },
    [setProducts]
  );

  const setAvailabilityPending = useCallback((productId: number, pending: boolean) => {
    setPendingAvailabilityIds((current) => {
      const next = new Set(current);
      if (pending) next.add(productId);
      else next.delete(productId);
      return next;
    });
  }, []);

  const runAvailabilityMutation = useCallback(
    async ({
      product,
      nextAvailable,
      rollbackAvailable,
      failureTitle,
      failureDescription,
      request,
    }: AvailabilityMutationRequest) => {
      setAvailabilityPending(product.id, true);
      setAvailability(product.id, nextAvailable);
      try {
        await request();
        return true;
      } catch (error) {
        setAvailability(product.id, rollbackAvailable);
        toast({
          title: failureTitle,
          description: error instanceof Error ? error.message : failureDescription,
          variant: 'destructive',
        });
        return false;
      } finally {
        setAvailabilityPending(product.id, false);
      }
    },
    [setAvailability, setAvailabilityPending]
  );

  const availabilityTitle = useCallback(
    (product: ProductCatalogItem, available: boolean) =>
      t(available ? 'availability.markedAvailable' : 'availability.markedUnavailable', {
        name: product.name,
      }),
    [t]
  );

  const undoAvailability = useCallback(
    async ({
      product,
      restoreAvailable,
      rollbackAvailable,
      failureTitle,
    }: UndoAvailabilityRequest) => {
      const ok = await runAvailabilityMutation({
        product,
        nextAvailable: restoreAvailable,
        rollbackAvailable,
        failureTitle,
        request: () => patchProductAvailability(product.id, restoreAvailable, failureTitle),
      });
      if (ok) toast({ title: availabilityTitle(product, restoreAvailable) });
    },
    [availabilityTitle, runAvailabilityMutation]
  );

  const handleAvailabilityChange = useCallback(
    (product: ProductCatalogItem, available: boolean) => {
      if (product.available === available) return;
      const previous = product.available;
      const failureTitle = t('availability.updateFailed');
      void (async () => {
        const ok = await runAvailabilityMutation({
          product,
          nextAvailable: available,
          rollbackAvailable: previous,
          failureTitle,
          request: () => patchProductAvailability(product.id, available, failureTitle),
        });
        if (!ok) return;
        toast({
          title: availabilityTitle(product, available),
          action: (
            <ToastAction
              altText={t('undo')}
              className="border-transparent text-link hover:bg-link/10 hover:text-link"
              onClick={() => {
                void undoAvailability({
                  product,
                  restoreAvailable: previous,
                  rollbackAvailable: available,
                  failureTitle,
                });
              }}
            >
              {t('undo')}
            </ToastAction>
          ),
        });
      })();
    },
    [availabilityTitle, runAvailabilityMutation, t, undoAvailability]
  );

  const handleMobileArchive = useCallback(
    async (product: ProductCatalogItem) => {
      const failureTitle = t('archive.failed');
      const ok = await runAvailabilityMutation({
        product,
        nextAvailable: false,
        rollbackAvailable: product.available,
        failureTitle,
        failureDescription: failureTitle,
        request: () =>
          mutateJson(`/api/products/${product.id}/delete`, {
            method: 'DELETE',
            fallbackErrorMessage: failureTitle,
          }),
      });
      if (!ok) return false;
      toast({
        title: t('archive.success'),
        action: (
          <ToastAction
            altText={t('undo')}
            className="border-transparent text-link hover:bg-link/10 hover:text-link"
            onClick={() => {
              void undoAvailability({
                product,
                restoreAvailable: true,
                rollbackAvailable: false,
                failureTitle,
              });
            }}
          >
            {t('undo')}
          </ToastAction>
        ),
      });
      return true;
    },
    [runAvailabilityMutation, t, undoAvailability]
  );

  return {
    pendingAvailabilityIds,
    handleAvailabilityChange,
    handleMobileArchive,
  };
}
