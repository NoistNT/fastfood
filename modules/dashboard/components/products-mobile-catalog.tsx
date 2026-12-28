'use client';

import type { ProductCatalogItem } from '@/modules/products/types';

import { useRef, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Ellipsis, PackageOpen, SearchX } from 'lucide-react';

import { cn } from '@/lib/utils';
import { DirectoryTableEmptyState } from '@/modules/core/components/data-table';
import { Button } from '@/modules/core/ui/button';
import { ProductMobileCard } from '@/modules/dashboard/components/product-mobile-card';
import { ProductReadOnlyNotice } from '@/modules/dashboard/components/product-read-only-notice';
import { ProductSearchInput } from '@/modules/dashboard/components/product-search-input';

export type ProductStatusFilter = 'all' | 'available' | 'unavailable';

interface ProductsMobileCatalogProps {
  catalogSize: number;
  search: string;
  onSearchChange: (value: string) => void;
  searchFilteredProducts: ProductCatalogItem[];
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
  searchFilteredProducts,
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

  const renderSection = (available: boolean, products: ProductCatalogItem[]) => (
    <section
      key={available ? 'available' : 'unavailable'}
      className="space-y-3"
    >
      <div className={available ? 'flex items-center gap-2' : 'space-y-1'}>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn('size-2 rounded-full', available ? 'bg-success' : 'bg-destructive')}
          />
          <h2 className="text-sm font-semibold">
            {tCommon(available ? 'status.products.available' : 'status.products.unavailable')}
          </h2>
          <span className="font-mono text-xs text-muted-foreground">{products.length}</span>
        </div>
        {!available && (
          <p className="text-xs text-muted-foreground">{t('mobile.sections.hiddenHint')}</p>
        )}
      </div>
      <ul className="space-y-3">
        {products.map((product) => (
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
  );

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

    if (hasSearch && searchFilteredProducts.length === 0) {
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
        {availableProducts.length > 0 && renderSection(true, availableProducts)}
        {unavailableProducts.length > 0 && renderSection(false, unavailableProducts)}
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
          <div className="min-w-0 flex-1">
            <ProductSearchInput
              value={search}
              onChange={onSearchChange}
              placeholder={t('search.shortPlaceholder')}
              ariaLabel={t('search.label')}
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
        {!canManage && <ProductReadOnlyNotice className="rounded-md" />}
        <div
          key={statusFilter}
          className="animate-in duration-[220ms] fade-in-0"
        >
          {renderProducts()}
        </div>
      </div>
    </div>
  );
}
