'use client';

import type { DirectoryCustomer } from '@/modules/dashboard/components/customer-form-dialog';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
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
import { requestCustomerSearch } from '@/modules/dashboard/customer-search-request';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { toast } from '@/modules/core/hooks/use-toast';

interface MergeCandidate {
  id: string;
  name: string;
  phoneNumber: string | null;
  address: string | null;
  notes: string | null;
}

interface MergePreview {
  winner: { id: string; name: string };
  loser: { id: string; name: string };
  ordersMoving: number;
  fieldsFilling: string[];
}

interface CustomerMergeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loser: DirectoryCustomer | null;
  onSuccess: () => void;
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
  const { getToken } = useCSRFToken();
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<MergeCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [winner, setWinner] = useState<MergeCandidate | null>(null);
  const [preview, setPreview] = useState<MergePreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [isMerging, setIsMerging] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await requestCustomerSearch(query, controller.signal);
        if (!response.ok) throw new Error('search failed');
        const result = await response.json();
        if (!cancelled) {
          setCandidates(result.data?.customers ?? []);
          setSearchError(false);
        }
      } catch {
        if (!cancelled) {
          setCandidates([]);
          setSearchError(true);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setQuery('');
      setCandidates([]);
      setSearching(false);
      setSearchError(false);
      setWinner(null);
      setPreview(null);
    } else if (isMerging || loadingPreview) {
      return;
    }
    onOpenChange(next);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setSearchError(false);
    if (value.trim().length < 2) {
      setCandidates([]);
      setSearching(false);
    } else {
      setSearching(true);
    }
  };

  const loadPreview = async (candidate: MergeCandidate) => {
    if (!loser) return;
    setWinner(candidate);
    setPreview(null);
    setLoadingPreview(true);
    try {
      const response = await fetch(
        `/api/customers/merge?winnerId=${candidate.id}&loserId=${loser.id}`
      );
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message ?? t('previewFailed'));
      }
      const result = await response.json();
      setPreview(result.data);
    } catch (error) {
      toast({
        title: t('previewFailed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
      setWinner(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleMerge = async () => {
    if (!loser || !winner) return;
    setIsMerging(true);
    try {
      const csrfToken = await getToken();
      const response = await fetch('/api/customers/merge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ winnerId: winner.id, loserId: loser.id }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message ?? t('mergeFailed'));
      }
      toast({ title: tToast('merged') });
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: t('mergeFailed'),
        description: error instanceof Error ? error.message : undefined,
        variant: 'destructive',
      });
    } finally {
      setIsMerging(false);
    }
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
            {loser ? t('description', { name: loser.name }) : t('descriptionNoLoser')}
          </DialogDescription>
        </DialogHeader>

        {!winner ? (
          <div className="space-y-3">
            <Input
              placeholder={t('searchPlaceholder')}
              aria-label={t('searchPlaceholder')}
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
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
                  : query.trim().length >= 2 &&
                      candidates.filter((candidate) => candidate.id !== loser?.id).length === 0
                    ? t('noMatches')
                    : ''}
            </p>
            <ul className="space-y-2">
              {candidates
                .filter((candidate) => candidate.id !== loser?.id)
                .map((candidate) => (
                  <li
                    key={candidate.id}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{candidate.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {[candidate.phoneNumber, candidate.address].filter(Boolean).join(' · ') ||
                          t('noContact')}
                      </p>
                      {candidate.notes && (
                        <p className="text-xs italic text-muted-foreground">“{candidate.notes}”</p>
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
                ))}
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
                  <dd className="font-medium">{preview.winner.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t('loser')}</dt>
                  <dd className="font-medium">{preview.loser.name}</dd>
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
                            if (field === 'address') return t('fields.address');
                            if (field === 'notes') return t('fields.notes');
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
            variant="secondary"
            onClick={() => handleOpenChange(false)}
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
