'use client';

import type { CustomerMergePreview, CustomerRecord } from '@/modules/customers/types';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { getUsualAddress } from '@/modules/customers/addresses';
import { formatCustomerName } from '@/modules/customers/name';
import { useCustomerSearch } from '@/modules/dashboard/customer-search-request';
import { isAbortError, mutateJson, requestJson } from '@/modules/core/lib/api-client';
import { parseCustomerMergePreview } from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';

interface CustomerMergeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loser: CustomerRecord | null;
  onSuccess: (winnerId: string) => void;
}

/**
 * Two-step duplicate merge: pick the surviving customer through the directory
 * search, review what moves on the confirm screen, then execute.
 */
export function CustomerMergeDialog({
  open,
  onOpenChange,
  loser,
  onSuccess,
}: CustomerMergeDialogProps) {
  const t = useTranslations('Features.dashboard.customers.merge');
  const tToast = useTranslations('Features.dashboard.customers.toast');
  const {
    query,
    setQuery,
    reset: resetSearch,
    results: candidates,
    isSearching: searching,
    searchActive,
    searchError,
  } = useCustomerSearch({ trimRequestQuery: false, keepPreviousResults: true });
  const [winner, setWinner] = useState<CustomerRecord | null>(null);
  const [preview, setPreview] = useState<CustomerMergePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const {
    isPending: isMerging,
    run,
    handleOpenChange: guardOpenChange,
  } = useDialogAction(onOpenChange, { isBusy: loadingPreview });
  const previewRequestIdRef = useRef(0);
  const previewAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      previewRequestIdRef.current += 1;
      previewAbortRef.current?.abort();
    };
  }, []);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      previewRequestIdRef.current += 1;
      previewAbortRef.current?.abort();
      previewAbortRef.current = null;
      resetSearch();
      setWinner(null);
      setPreview(null);
      setLoadingPreview(false);
    }
    guardOpenChange(next);
  };

  const loadPreview = async (candidate: CustomerRecord) => {
    if (!loser) return;
    const requestId = previewRequestIdRef.current + 1;
    previewRequestIdRef.current = requestId;
    previewAbortRef.current?.abort();
    const controller = new AbortController();
    previewAbortRef.current = controller;
    setWinner(candidate);
    setPreview(null);
    setLoadingPreview(true);
    try {
      const result = await requestJson(
        `/api/customers/merge?winnerId=${candidate.id}&loserId=${loser.id}`,
        {
          signal: controller.signal,
          parse: parseCustomerMergePreview,
          fallbackErrorMessage: t('previewFailed'),
        }
      );
      if (previewRequestIdRef.current !== requestId) return;
      setPreview(result);
    } catch (error) {
      if (previewRequestIdRef.current !== requestId || isAbortError(error)) return;
      toast({
        title: t('previewFailed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
      setWinner(null);
    } finally {
      if (previewRequestIdRef.current === requestId) {
        previewAbortRef.current = null;
        setLoadingPreview(false);
      }
    }
  };

  const handleMerge = async () => {
    if (!loser || !winner) return false;
    return run(async () => {
      try {
        await mutateJson('/api/customers/merge', {
          json: { winnerId: winner.id, loserId: loser.id },
          fallbackErrorMessage: t('mergeFailed'),
        });
        toast({ title: tToast('merged') });
        onSuccess(winner.id);
        return true;
      } catch (error) {
        toast({
          title: t('mergeFailed'),
          description: error instanceof Error ? error.message : undefined,
          variant: 'destructive',
        });
        return false;
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {loser
              ? t('description', { name: formatCustomerName(loser.name) })
              : t('descriptionNoLoser')}
          </DialogDescription>
        </DialogHeader>

        {!winner ? (
          <div className="space-y-3">
            <Input
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <p
              role="status"
              aria-live="polite"
              className="text-sm text-muted-foreground"
            >
              {searching
                ? t('searching')
                : searchError
                  ? t('searchFailed')
                  : searchActive &&
                      candidates.filter((candidate) => candidate.id !== loser?.id).length === 0
                    ? t('noMatches')
                    : ''}
            </p>
            <ul className="space-y-2">
              {candidates
                .filter((candidate) => candidate.id !== loser?.id)
                .map((candidate) => {
                  const usual = getUsualAddress(candidate.addresses);
                  return (
                    <li
                      key={candidate.id}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{formatCustomerName(candidate.name)}</p>
                        <p className="text-xs text-muted-foreground">
                          {[candidate.phoneNumber, usual?.address].filter(Boolean).join(' · ') ||
                            t('noContact')}
                        </p>
                        {usual?.directions && (
                          <p className="text-xs italic text-muted-foreground">
                            “{usual.directions}”
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => loadPreview(candidate)}
                      >
                        {t('select')}
                      </Button>
                    </li>
                  );
                })}
            </ul>
          </div>
        ) : (
          <div className="space-y-3">
            {loadingPreview ? (
              <p className="text-sm text-muted-foreground">{t('loadingPreview')}</p>
            ) : preview ? (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('winner')}</dt>
                  <dd className="font-medium">{formatCustomerName(preview.winner.name)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('loser')}</dt>
                  <dd className="font-medium">{formatCustomerName(preview.loser.name)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('ordersMoving')}</dt>
                  <dd className="font-medium">{preview.ordersMoving}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('fieldsFilling')}</dt>
                  <dd className="font-medium">
                    {preview.fieldsFilling.length > 0
                      ? preview.fieldsFilling
                          .map((field) => {
                            if (field === 'phoneNumber') return t('fields.phone');
                            if (field === 'addresses') return t('fields.addresses');
                            return field;
                          })
                          .join(', ')
                      : t('none')}
                  </dd>
                </div>
              </dl>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setWinner(null);
                setPreview(null);
              }}
            >
              {t('change')}
            </Button>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isMerging || loadingPreview}
          >
            {t('cancel')}
          </Button>
          <Button
            type="button"
            variant="default"
            disabled={!preview || isMerging || loadingPreview}
            onClick={handleMerge}
          >
            {isMerging ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                {t('merging')}
              </>
            ) : (
              t('confirm')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
