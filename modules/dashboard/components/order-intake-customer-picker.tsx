'use client';

import type { IntakeCustomerPickerModel } from '@/modules/dashboard/intake-customer';
import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { RefObject } from 'react';
import type { UseFormReturn } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { Search } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { Textarea } from '@/modules/core/ui/textarea';
import { INTAKE_LIMITS, isNewCustomerSelection } from '@/modules/orders/intake-contract';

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
  const { mode, selectedCustomer, selectedPhoneMissing, phoneRequired } = customer;
  const {
    query,
    visibleResults,
    searchActive,
    isSearching,
    searchError,
    activeResultIndex,
    handleQueryChange,
    handleSearchKeyDown,
    activateResult,
    selectCustomer,
    retrySearch,
    startCreateCustomer,
    startCreateCustomerForSelected,
    backToSearch,
    changeCustomer,
  } = customer;
  const nameError = form.formState.errors.personName?.message;

  return (
    <>
      {mode === 'search' && !selectedCustomer && (
        <div className="min-w-0 space-y-2">
          <div className="relative min-w-0">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              id="intake-customer-search"
              value={query}
              onChange={(event) => {
                form.clearErrors('personName');
                handleQueryChange(event.target.value);
              }}
              onKeyDown={(event) => handleSearchKeyDown(event)}
              placeholder={t('searchPlaceholder')}
              className="min-w-0 pl-8 scroll-mb-24"
              aria-label={t('searchPlaceholder')}
              role="combobox"
              aria-expanded={visibleResults.length > 0}
              aria-controls={visibleResults.length > 0 ? 'customer-search-results' : undefined}
              aria-autocomplete="list"
              aria-required="true"
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'intake-customer-error' : undefined}
              aria-activedescendant={
                activeResultIndex >= 0 && visibleResults[activeResultIndex]
                  ? `customer-option-${visibleResults[activeResultIndex].id}`
                  : undefined
              }
            />
          </div>
          {nameError && (
            <p
              id="intake-customer-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {String(nameError)}
            </p>
          )}
          {isSearching && <p className="text-sm text-muted-foreground">{t('searching')}</p>}
          <p
            role="status"
            aria-live="polite"
            className="sr-only"
          >
            {isSearching
              ? t('searching')
              : !searchError && searchActive && !isSearching
                ? t('resultsCount', { count: visibleResults.length })
                : ''}
          </p>
          {searchError && !isSearching && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3"
            >
              <p className="text-sm text-destructive">{t('searchFailed')}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={retrySearch}
              >
                {t('retry')}
              </Button>
            </div>
          )}
          {!searchError && searchActive && !isSearching && visibleResults.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3">
              <p className="text-sm text-muted-foreground">{t('searchEmpty')}</p>
              <Button
                type="button"
                size="sm"
                onClick={startCreateCustomer}
              >
                {t('createCustomerAction')}
              </Button>
            </div>
          )}
          {!searchError && !isSearching && (!searchActive || visibleResults.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3">
              <p className="text-sm text-muted-foreground">{t('searchHint')}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={startCreateCustomer}
              >
                {t('createCustomerAction')}
              </Button>
            </div>
          )}
          {!searchError && visibleResults.length > 0 && (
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
                  onClick={() => selectCustomer(result)}
                  onMouseEnter={() => activateResult(index)}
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

      {isNewCustomerSelection(mode, Boolean(selectedCustomer)) && (
        <div className="min-w-0 space-y-3">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="personName"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1">
                      <FormLabel htmlFor="intake-name">{t('name')}</FormLabel>
                      <span
                        className="text-destructive"
                        aria-hidden="true"
                      >
                        *
                      </span>
                      <span className="sr-only">({t('required')})</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t('characterCount', {
                        count: field.value?.length ?? 0,
                        max: INTAKE_LIMITS.customerName,
                      })}
                    </span>
                  </div>
                  <FormControl>
                    <Input
                      id="intake-name"
                      placeholder={t('namePlaceholder')}
                      maxLength={INTAKE_LIMITS.customerName}
                      aria-required="true"
                      className="scroll-mb-24"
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
                <FormItem className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1">
                      <FormLabel htmlFor="intake-phone">{t('phone')}</FormLabel>
                      {phoneRequired ? (
                        <>
                          <span
                            className="text-destructive"
                            aria-hidden="true"
                          >
                            *
                          </span>
                          <span className="sr-only">({t('required')})</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">({t('optional')})</span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {t('characterCount', {
                        count: field.value?.length ?? 0,
                        max: INTAKE_LIMITS.customerPhone,
                      })}
                    </span>
                  </div>
                  <FormControl>
                    <Input
                      id="intake-phone"
                      type="tel"
                      placeholder={t('phonePlaceholder')}
                      maxLength={INTAKE_LIMITS.customerPhone}
                      aria-required={phoneRequired}
                      className="scroll-mb-24"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {phoneRequired ? t('phoneRequiredHint') : t('phoneOptional')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="personAddress"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel htmlFor="intake-customer-address">{t('customerAddress')}</FormLabel>
                  <FormControl>
                    <Textarea
                      id="intake-customer-address"
                      placeholder={t('addressPlaceholder')}
                      maxLength={INTAKE_LIMITS.longText}
                      className="scroll-mb-24"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-right text-xs text-muted-foreground">
                    {t('characterCount', {
                      count: field.value?.length ?? 0,
                      max: INTAKE_LIMITS.longText,
                    })}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="personNotes"
              render={({ field }) => (
                <FormItem className="min-w-0">
                  <FormLabel htmlFor="intake-customer-notes">{t('customerNotes')}</FormLabel>
                  <FormControl>
                    <Textarea
                      id="intake-customer-notes"
                      placeholder={t('notesPlaceholder')}
                      maxLength={INTAKE_LIMITS.longText}
                      className="scroll-mb-24"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-right text-xs text-muted-foreground">
                    {t('characterCount', {
                      count: field.value?.length ?? 0,
                      max: INTAKE_LIMITS.longText,
                    })}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={backToSearch}
          >
            {t('backToSearch')}
          </Button>
        </div>
      )}

      {selectedCustomer && (
        <div className="min-w-0 space-y-2 rounded-md border p-3 text-sm">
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
              onClick={changeCustomer}
            >
              {t('change')}
            </Button>
          </div>
          {selectedPhoneMissing && (
            <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-2">
              <p
                role="alert"
                className="text-xs text-destructive"
              >
                {t('phoneRequired')}
              </p>
              <Button
                id="intake-create-with-phone"
                type="button"
                size="sm"
                variant="outline"
                onClick={startCreateCustomerForSelected}
                className="scroll-mb-24"
              >
                {t('createWithPhoneAction')}
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
