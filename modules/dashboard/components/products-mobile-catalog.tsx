'use client';

import type { ProductCatalogItem } from '@/modules/products/types';

import { useRef, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Ellipsis, Lock, PackageOpen, Search, SearchX } from 'lucide-react';

import { cn } from '@/lib/utils';
import { DirectoryTableEmptyState } from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { ProductMobileCard } from '@/modules/dashboard/components/product-mobile-card';

export type ProductStatusFilter = 'all' | 'available' | 'unavailable';

interface ProductsMobileCatalogProps {
  catalogSize: number;
  search: string;
  onSearchChange: (value: string) => void;
  searchMatches: ProductCatalogItem[];
  visibleProducts: ProductCatalogItem[];
  statusFilter: ProductStatusFilter;
  onStatusFilterChange: (filter: ProductStatusFilter) => void;
  counts: Record<ProductStatusFilter, number>;
  canManage: boolean;
  locale: string;
  expandedIds: ReadonlySet<number>;
  pendingAvailabilityIds: ReadonlySet<number>;
  onToggleExpanded: (productId: number) => void;
  onAvailabilityChange: (product: ProductCatalogItem, available: boolean) => void;
  onEdit: (product: ProductCatalogItem) => void;
  onArchive: (product: ProductCatalogItem) => void;
  onOpenActions: () => void;
  onClearSearch: () => void;
  onShowAll: () => void;
}

const FILTERS: ProductStatusFilter[] = ['all', 'available', 'unavailable'];

export function ProductsMobileCatalog({
  catalogSize,
  search,
  onSearchChange,
  searchMatches,
  visibleProducts,
  statusFilter,
  onStatusFilterChange,
  counts,
  canManage,
  locale,
  expandedIds,
  pendingAvailabilityIds,
  onToggleExpanded,
  onAvailabilityChange,
  onEdit,
  onArchive,
  onOpenActions,
  onClearSearch,
  onShowAll,
}: ProductsMobileCatalogProps) {
  const t = useTranslations('Features.dashboard.products');
  const tCommon = useTranslations('Common');
  const tabRefs = useRef<Partial<Record<ProductStatusFilter, HTMLButtonElement | null>>>({});

  const filterLabels: Record<ProductStatusFilter, string> = {
    all: t('mobile.filters.all'),
    available: t('mobile.filters.available'),
    unavailable: t('mobile.filters.unavailable'),
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    current: ProductStatusFilter
  ) => {
    const currentIndex = FILTERS.indexOf(current);
    let nextFilter: ProductStatusFilter | null = null;
    if (event.key === 'ArrowRight') {
      nextFilter = FILTERS[(currentIndex + 1) % FILTERS.length];
    } else if (event.key === 'ArrowLeft') {
      nextFilter = FILTERS[(currentIndex - 1 + FILTERS.length) % FILTERS.length];
    } else if (event.key === 'Home') {
      nextFilter = FILTERS[0];
    } else if (event.key === 'End') {
      nextFilter = FILTERS[FILTERS.length - 1];
    }
    if (!nextFilter) return;
    event.preventDefault();
    onStatusFilterChange(nextFilter);
    tabRefs.current[nextFilter]?.focus();
  };

  const hasSearch = search.trim().length > 0;
  const availableProducts = visibleProducts.filter((product) => product.available);
  const unavailableProducts = visibleProducts.filter((product) => !product.available);

  const renderProducts = () => {
    if (catalogSize === 0) {
      return (
        <DirectoryTableEmptyState
          icon={
            <PackageOpen
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
          }
          message={canManage ? t('empty') : t('emptyReadOnly')}
        />
      );
    }

    if (hasSearch && searchMatches.length === 0) {
      return (
        <DirectoryTableEmptyState
          icon={
            <SearchX
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
          }
          message={t('noResults')}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearSearch}
            >
              {t('search.clear')}
            </Button>
          }
        />
      );
    }

    if (visibleProducts.length === 0) {
      return (
        <DirectoryTableEmptyState
          icon={
            <SearchX
              className="size-8 text-muted-foreground"
              aria-hidden="true"
            />
          }
          message={
            statusFilter === 'available'
              ? t('mobile.noAvailable')
              : statusFilter === 'unavailable'
                ? t('mobile.noUnavailable')
                : t('noResults')
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onShowAll}
            >
              {t('mobile.showAll')}
            </Button>
          }
        />
      );
    }

    return (
      <div className="space-y-6">
        {availableProducts.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-success"
              />
              <h2 className="text-sm font-semibold">{tCommon('status.products.available')}</h2>
              <span className="font-mono text-xs text-muted-foreground">
                {availableProducts.length}
              </span>
            </div>
            <ul className="space-y-3">
              {availableProducts.map((product) => (
                <li key={product.id}>
                  <ProductMobileCard
                    product={product}
                    locale={locale}
                    canManage={canManage}
                    expanded={expandedIds.has(product.id)}
                    pending={pendingAvailabilityIds.has(product.id)}
                    onToggleExpanded={onToggleExpanded}
                    onEdit={onEdit}
                    onArchive={onArchive}
                    onAvailabilityChange={onAvailabilityChange}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        {unavailableProducts.length > 0 && (
          <section className="space-y-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-destructive"
                />
                <h2 className="text-sm font-semibold">{tCommon('status.products.unavailable')}</h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {unavailableProducts.length}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{t('mobile.sections.hiddenHint')}</p>
            </div>
            <ul className="space-y-3">
              {unavailableProducts.map((product) => (
                <li key={product.id}>
                  <ProductMobileCard
                    product={product}
                    locale={locale}
                    canManage={canManage}
                    expanded={expandedIds.has(product.id)}
                    pending={pendingAvailabilityIds.has(product.id)}
                    onToggleExpanded={onToggleExpanded}
                    onEdit={onEdit}
                    onArchive={onArchive}
                    onAvailabilityChange={onAvailabilityChange}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* Negative insets cancel the shell main's padding to keep sticky bars flush with the scrollport. */}
      <div
        role="search"
        className="sticky -top-4 z-20 border-b bg-card px-4 py-3 sm:-top-6 sm:px-6"
      >
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={t('search.shortPlaceholder')}
              aria-label={t('search.label')}
              className="min-h-11 pl-9"
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 shrink-0"
            aria-label={t('actions.title')}
            aria-haspopup="dialog"
            onClick={onOpenActions}
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        </div>

        <div
          role="tablist"
          aria-label={t('mobile.filtersLabel')}
          className="mt-3 grid grid-cols-[1fr_1fr_1.2fr] gap-1 rounded-md border bg-muted p-1"
        >
          {FILTERS.map((filter) => {
            const active = statusFilter === filter;
            return (
              <button
                key={filter}
                ref={(node) => {
                  tabRefs.current[filter] = node;
                }}
                id={`product-filter-tab-${filter}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="products-mobile-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => onStatusFilterChange(filter)}
                onKeyDown={(event) => handleTabKeyDown(event, filter)}
                className={cn(
                  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-sm px-1 text-xs font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <span>{filterLabels[filter]}</span>
                <span className="font-mono text-xs">{counts[filter]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="products-mobile-panel"
        role="tabpanel"
        aria-labelledby={`product-filter-tab-${statusFilter}`}
        className="space-y-4 px-4 pt-4 pb-6 sm:px-6"
      >
        {!canManage && (
          <div className="flex items-center gap-2 rounded-md border bg-card px-4 py-3 text-sm text-muted-foreground">
            <Lock
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            <p role="status">{t('readOnlyNotice')}</p>
          </div>
        )}
        <div
          key={statusFilter}
          className="animate-in duration-200 fade-in-0"
        >
          {renderProducts()}
        </div>
      </div>
    </div>
  );
}
