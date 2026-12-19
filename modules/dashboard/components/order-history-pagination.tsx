'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/modules/core/ui/button';

interface OrderHistoryPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  isLoading: boolean;
  onPageChange: (page: number) => void;
}

export function OrderHistoryPagination({
  page,
  totalPages,
  total,
  isLoading,
  onPageChange,
}: OrderHistoryPaginationProps) {
  const t = useTranslations('Features.dashboard.orderHistory');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        {t('pageInfo', {
          page,
          totalPages,
          total,
        })}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange(page - 1)}
          >
            {t('previous')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isLoading}
            onClick={() => onPageChange(page + 1)}
          >
            {t('next')}
          </Button>
        </div>
      )}
    </div>
  );
}
