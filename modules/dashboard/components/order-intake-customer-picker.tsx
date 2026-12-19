'use client';

import type { IntakeCustomerPickerModel } from '@/modules/dashboard/intake-customer';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { RefObject } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';

interface OrderIntakeCustomerPickerProps {
  form: UseFormReturn<OrderIntakeFormValues>;
  searchInputRef: RefObject<HTMLInputElement | null>;
  customer: IntakeCustomerPickerModel;
}

export function OrderIntakeCustomerPicker({
  form,
  searchInputRef,
  customer,
}: OrderIntakeCustomerPickerProps) {
  const t = useTranslations('Features.dashboard.intake');
  const { mode, selectedCustomer, selectedPhoneMissing } = customer;
  const {
    query,
    visibleResults,
    showSearching,
    searchActive,
    isSearching,
    activeResultIndex,
    onQueryChange,
    onSearchKeyDown,
    onActivateResult,
    onSelectCustomer,
    onStartCreateCustomer,
    onBackToSearch,
    onChangeCustomer,
  } = customer;

  return (
    <>
      {mode === 'search' && !selectedCustomer && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={(event) => onSearchKeyDown(event)}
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
              {visibleResults.map((result, index) => (
                <li
                  key={result.id}
                  id={`customer-option-${result.id}`}
                  role="option"
                  aria-selected={index === activeResultIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onSelectCustomer(result)}
                  onMouseEnter={() => onActivateResult(index)}
                  className={`flex cursor-pointer flex-col gap-1 px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
                    index === activeResultIndex ? 'bg-accent' : ''
                  }`}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="font-medium">{result.name}</span>
                    <span className="font-mono text-muted-foreground">
                      {result.phoneNumber ?? '—'}
                    </span>
                  </span>
                  {result.address && (
                    <span className="text-xs text-muted-foreground">{result.address}</span>
                  )}
                  {result.notes && (
                    <span className="text-xs italic text-muted-foreground">“{result.notes}”</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mode === 'create' && !selectedCustomer && (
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
