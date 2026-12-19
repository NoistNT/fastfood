'use client';

import type {
  CustomerMode,
  CustomerRecord,
  OrderIntakeFormValues,
} from '@/modules/dashboard/intake-schema';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';

interface OrderIntakeCustomerPickerProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  customerMode: CustomerMode;
  selectedCustomer: CustomerRecord | null;
  selectedPhoneMissing: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  query: string;
  visibleResults: CustomerRecord[];
  showSearching: boolean;
  searchActive: boolean;
  isSearching: boolean;
  activeResultIndex: number;
  setActiveResultIndex: Dispatch<SetStateAction<number>>;
  onQueryChange: (value: string) => void;
  onClearSearch: () => void;
  onSelectCustomer: (customer: CustomerRecord) => void;
  onStartCreateCustomer: () => void;
  onBackToSearch: () => void;
  onChangeCustomer: () => void;
}

export function OrderIntakeCustomerPicker({
  form,
  customerMode,
  selectedCustomer,
  selectedPhoneMissing,
  searchInputRef,
  query,
  visibleResults,
  showSearching,
  searchActive,
  isSearching,
  activeResultIndex,
  setActiveResultIndex,
  onQueryChange,
  onClearSearch,
  onSelectCustomer,
  onStartCreateCustomer,
  onBackToSearch,
  onChangeCustomer,
}: OrderIntakeCustomerPickerProps) {
  const t = useTranslations('Features.dashboard.intake');

  return (
    <>
      {customerMode === 'search' && !selectedCustomer && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown' && visibleResults.length > 0) {
                  event.preventDefault();
                  setActiveResultIndex((index) =>
                    index < visibleResults.length - 1 ? index + 1 : 0
                  );
                } else if (event.key === 'ArrowUp' && visibleResults.length > 0) {
                  event.preventDefault();
                  setActiveResultIndex((index) =>
                    index <= 0 ? visibleResults.length - 1 : index - 1
                  );
                } else if (event.key === 'Enter' && activeResultIndex >= 0) {
                  const active = visibleResults[activeResultIndex];
                  if (active) {
                    event.preventDefault();
                    onSelectCustomer(active);
                  }
                } else if (event.key === 'Escape' && query.length > 0) {
                  event.preventDefault();
                  onClearSearch();
                }
              }}
              placeholder={t('searchPlaceholder')}
              className="pl-8"
              aria-label={t('searchPlaceholder')}
              role="combobox"
              aria-expanded={visibleResults.length > 0}
              aria-controls={visibleResults.length > 0 ? 'customer-search-results' : undefined}
              aria-autocomplete="list"
              aria-activedescendant={
                activeResultIndex >= 0 && visibleResults[activeResultIndex]
                  ? `customer-option-${visibleResults[activeResultIndex].id}`
                  : undefined
              }
            />
          </div>
          {showSearching && <p className="text-sm text-muted-foreground">{t('searching')}</p>}
          <p
            role="status"
            aria-live="polite"
            className="sr-only"
          >
            {showSearching
              ? t('searching')
              : searchActive && !isSearching
                ? t('resultsCount', { count: visibleResults.length })
                : ''}
          </p>
          {searchActive && !isSearching && visibleResults.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3">
              <p className="text-sm text-muted-foreground">{t('searchEmpty')}</p>
              <Button
                type="button"
                size="sm"
                onClick={onStartCreateCustomer}
              >
                {t('createCustomerAction')}
              </Button>
            </div>
          )}
          {!selectedCustomer && (
            <FormField
              control={form.control}
              name="personName"
              render={() => (
                <FormItem>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          {!isSearching && (!searchActive || visibleResults.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3">
              <p className="text-sm text-muted-foreground">{t('searchHint')}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onStartCreateCustomer}
              >
                {t('createCustomerAction')}
              </Button>
            </div>
          )}
          {visibleResults.length > 0 && (
            <ul
              id="customer-search-results"
              role="listbox"
              aria-label={t('customer')}
              className="divide-y rounded-md border"
            >
              {visibleResults.map((customer, index) => (
                <li
                  key={customer.id}
                  id={`customer-option-${customer.id}`}
                  role="option"
                  aria-selected={index === activeResultIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelectCustomer(customer)}
                  onMouseEnter={() => setActiveResultIndex(index)}
                  className={`flex cursor-pointer flex-col gap-1 px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
                    index === activeResultIndex ? 'bg-accent' : ''
                  }`}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="font-medium">{customer.name}</span>
                    <span className="font-mono text-muted-foreground">
                      {customer.phoneNumber ?? '—'}
                    </span>
                  </span>
                  {customer.address && (
                    <span className="text-xs text-muted-foreground">{customer.address}</span>
                  )}
                  {customer.notes && (
                    <span className="text-xs italic text-muted-foreground">“{customer.notes}”</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {customerMode === 'create' && !selectedCustomer && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="personName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="intake-name">{t('name')}</FormLabel>
                  <FormControl>
                    <Input
                      id="intake-name"
                      placeholder={t('namePlaceholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="personPhone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="intake-phone">{t('phone')}</FormLabel>
                  <FormControl>
                    <Input
                      id="intake-phone"
                      type="tel"
                      placeholder={t('phonePlaceholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="personAddress"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="intake-customer-address">{t('customerAddress')}</FormLabel>
                  <FormControl>
                    <Input
                      id="intake-customer-address"
                      placeholder={t('addressPlaceholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="personNotes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="intake-customer-notes">{t('customerNotes')}</FormLabel>
                  <FormControl>
                    <Input
                      id="intake-customer-notes"
                      placeholder={t('notesPlaceholder')}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onBackToSearch}
          >
            {t('backToSearch')}
          </Button>
        </div>
      )}

      {selectedCustomer && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p>
                <span className="text-muted-foreground">{t('selectedLabel')}: </span>
                <span className="font-medium">{selectedCustomer.name}</span>
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                {selectedCustomer.phoneNumber ?? t('noPhone')}
              </p>
              {selectedCustomer.address && (
                <p className="text-xs text-muted-foreground">{selectedCustomer.address}</p>
              )}
              {selectedCustomer.notes && (
                <p className="text-xs italic text-muted-foreground">“{selectedCustomer.notes}”</p>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onChangeCustomer}
            >
              {t('change')}
            </Button>
          </div>
          {selectedPhoneMissing && (
            <p
              role="alert"
              className="text-xs text-destructive"
            >
              {t('phoneRequired')}
            </p>
          )}
        </div>
      )}

      {selectedCustomer && (
        <FormField
          control={form.control}
          name="personPhone"
          render={() => (
            <FormItem className="hidden">
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  );
}
