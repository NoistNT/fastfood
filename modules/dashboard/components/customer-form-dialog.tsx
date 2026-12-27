'use client';

import type { CustomerAddress, CustomerRecord } from '@/modules/customers/types';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import { Input } from '@/modules/core/ui/input';
import { Textarea } from '@/modules/core/ui/textarea';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { ApiError, mutateJson } from '@/modules/core/lib/api-client';
import { findSimilarSavedAddresses, normalizeAddress } from '@/modules/customers/addresses';
import { formatCustomerName } from '@/modules/customers/name';
import { parseDuplicateCustomer } from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { useDialogAction } from '@/modules/core/hooks/use-dialog-action';
import { INTAKE_LIMITS } from '@/modules/orders/intake-contract';

interface DuplicatePhoneState {
  customer: CustomerRecord;
}

interface SimilarAddressPromptState {
  sourceIndex: number;
  savedId?: string;
  key: string;
  address: string;
  matches: CustomerAddress[];
}

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerRecord | null;
  onSuccess: () => void;
  onOpenExisting?: (customer: CustomerRecord) => void;
  onMerge?: (customer: CustomerRecord) => void;
}

interface DraftAddress {
  id?: string;
  address: string;
  directions: string;
  isDefault: boolean;
}

function withSingleDefault<T extends { isDefault: boolean }>(rows: T[]): T[] {
  if (rows.length === 0) return rows;
  const defaultIndex = rows.findIndex((row) => row.isDefault);
  const chosen = defaultIndex === -1 ? 0 : defaultIndex;
  return rows.map((row, index) => ({ ...row, isDefault: index === chosen }));
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSuccess,
  onOpenExisting,
  onMerge,
}: CustomerFormDialogProps) {
  const t = useTranslations('Features.dashboard.customers.form');
  const tToast = useTranslations('Features.dashboard.customers.toast');
  const {
    isPending: isSaving,
    run,
    handleOpenChange: guardOpenChange,
  } = useDialogAction(onOpenChange);
  const [duplicate, setDuplicate] = useState<DuplicatePhoneState | null>(null);
  const [similarPrompt, setSimilarPrompt] = useState<SimilarAddressPromptState | null>(null);
  const [confirmedSeparate, setConfirmedSeparate] = useState<Set<string>>(new Set());

  const formSchema = z.object({
    name: z
      .string()
      .trim()
      .min(1, t('nameRequired'))
      .max(INTAKE_LIMITS.customerName, t('nameTooLong')),
    phoneNumber: z.string().trim().max(INTAKE_LIMITS.customerPhone, t('phoneTooLong')).optional(),
    addresses: z.array(
      z.object({
        id: z.string().optional(),
        address: z
          .string()
          .trim()
          .min(1, t('addressRequired'))
          .max(INTAKE_LIMITS.longText, t('addressTooLong')),
        directions: z.string().trim().max(INTAKE_LIMITS.longText, t('directionsTooLong')),
        isDefault: z.boolean(),
      })
    ),
  });

  type FormValues = z.infer<typeof formSchema>;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', phoneNumber: '', addresses: [] },
  });
  const addressRows = useWatch({ control: form.control, name: 'addresses' }) ?? [];

  useEffect(() => {
    if (open) {
      form.reset({
        name: formatCustomerName(customer?.name ?? ''),
        phoneNumber: customer?.phoneNumber ?? '',
        addresses: (customer?.addresses ?? []).map((address) => ({
          id: address.id,
          address: address.address,
          directions: address.directions,
          isDefault: address.isDefault,
        })),
      });
    }
  }, [open, customer, form]);

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setDuplicate(null);
      setSimilarPrompt(null);
      setConfirmedSeparate(new Set());
    } else {
      setDuplicate(null);
      setSimilarPrompt(null);
      setConfirmedSeparate(new Set());
    }
    guardOpenChange(next);
  };

  const existingAddresses = customer?.addresses ?? [];

  const prepareAddresses = (rows: DraftAddress[]) => {
    const seen = new Set<string>();
    const prepared: Array<{
      sourceIndex: number;
      id?: string;
      address: string;
      directions: string;
      isDefault: boolean;
    }> = [];
    rows.forEach((row, sourceIndex) => {
      const address = row.address.trim();
      if (!address) return;
      const normalized = normalizeAddress(address);
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      prepared.push({
        sourceIndex,
        ...(row.id ? { id: row.id } : {}),
        address,
        directions: row.directions.trim(),
        isDefault: Boolean(row.isDefault),
      });
    });
    const normalizedDefaults = withSingleDefault(prepared);
    return normalizedDefaults;
  };

  const findSimilarPrompt = (
    prepared: ReturnType<typeof prepareAddresses>,
    confirmed: Set<string>
  ): SimilarAddressPromptState | null => {
    for (const entry of prepared) {
      if (existingAddresses.length === 0) return null;
      const key = `${entry.id ?? 'new'}:${normalizeAddress(entry.address)}`;
      if (confirmed.has(key)) continue;
      const existing = entry.id
        ? existingAddresses.find((address) => address.id === entry.id)
        : undefined;
      if (existing && normalizeAddress(existing.address) === normalizeAddress(entry.address)) {
        continue;
      }
      const matches = findSimilarSavedAddresses(existingAddresses, entry.address, {
        excludeId: entry.id,
      }).map((match) => match.address);
      if (matches.length > 0) {
        return {
          sourceIndex: entry.sourceIndex,
          savedId: entry.id,
          key,
          address: entry.address,
          matches,
        };
      }
    }
    return null;
  };

  const submitValues = async (values: FormValues, confirmed = confirmedSeparate) => {
    setDuplicate(null);
    const prepared = prepareAddresses(values.addresses);
    const prompt = findSimilarPrompt(prepared, confirmed);
    if (prompt) {
      setSimilarPrompt(prompt);
      return;
    }
    setSimilarPrompt(null);
    await run(async () => {
      try {
        const url = customer ? `/api/customers/${customer.id}/edit` : '/api/customers';
        await mutateJson(url, {
          json: {
            name: values.name,
            phoneNumber: values.phoneNumber,
            addresses: prepared.map(({ id, address, directions, isDefault }) => ({
              ...(id ? { id } : {}),
              address,
              directions,
              isDefault,
            })),
          },
          fallbackErrorMessage: t('saveFailed'),
        });

        toast({ title: customer ? tToast('updated') : tToast('created') });

        setDuplicate(null);
        setSimilarPrompt(null);
        setConfirmedSeparate(new Set());
        onSuccess();
        return true;
      } catch (error) {
        if (error instanceof ApiError) {
          const existing = parseDuplicateCustomer(error.details);
          if (existing) {
            setDuplicate({ customer: existing });
            return false;
          }
        }
        toast({
          title: t('saveFailed'),
          description: error instanceof Error ? error.message : undefined,
          variant: 'destructive',
        });
        return false;
      }
    });
  };

  const handleSubmit = form.handleSubmit((values) => submitValues(values));

  const addAddress = () => {
    const current = form.getValues('addresses');
    form.setValue(
      'addresses',
      [
        ...current,
        {
          address: '',
          directions: '',
          isDefault: current.length === 0,
        },
      ],
      { shouldValidate: false }
    );
  };

  const removeAddress = (index: number) => {
    const current = form.getValues('addresses');
    const next = withSingleDefault(current.filter((_, rowIndex) => rowIndex !== index));
    form.setValue('addresses', next, { shouldValidate: false });
    setSimilarPrompt(null);
  };

  const setUsualAddress = (index: number) => {
    const current = form.getValues('addresses');
    form.setValue(
      'addresses',
      current.map((row, rowIndex) => ({ ...row, isDefault: rowIndex === index })),
      { shouldValidate: false }
    );
  };

  const handleUseSavedAddress = async () => {
    if (!similarPrompt) return;
    const match = similarPrompt.matches[0];
    if (!match) return;
    const current = form.getValues('addresses').map((row) => ({ ...row }));
    const index = similarPrompt.savedId
      ? current.findIndex((row) => row.id === similarPrompt.savedId)
      : similarPrompt.sourceIndex;
    if (index >= 0 && index < current.length) {
      const wasDefault = current[index].isDefault;
      current.splice(index, 1);
      const matchedIndex = current.findIndex((row) => row.id === match.id);
      if (matchedIndex >= 0) {
        if (wasDefault) {
          current[matchedIndex] = { ...current[matchedIndex], isDefault: true };
        }
      } else {
        current.splice(Math.min(index, current.length), 0, {
          id: match.id,
          address: match.address,
          directions: match.directions,
          isDefault: wasDefault,
        });
      }
    } else if (!current.some((row) => row.id === match.id)) {
      current.push({
        id: match.id,
        address: match.address,
        directions: match.directions,
        isDefault: current.length === 0,
      });
    }
    const next = withSingleDefault(current);
    form.setValue('addresses', next, { shouldValidate: true });
    setSimilarPrompt(null);
    await form.handleSubmit((values) => submitValues(values, confirmedSeparate))();
  };

  const handleSaveAsSeparate = async () => {
    if (!similarPrompt) return;
    const nextConfirmed = new Set(confirmedSeparate);
    nextConfirmed.add(similarPrompt.key);
    setConfirmedSeparate(nextConfirmed);
    setSimilarPrompt(null);
    await form.handleSubmit((values) => submitValues(values, nextConfirmed))();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{customer ? t('titleEdit') : t('titleCreate')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel
                    htmlFor="customer-name"
                    required
                  >
                    {t('fullName')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="customer-name"
                      placeholder={t('fullNamePlaceholder')}
                      autoComplete="name"
                      {...field}
                      onBlur={(event) => {
                        field.onBlur();
                        const formatted = formatCustomerName(event.target.value);
                        if (formatted !== event.target.value) field.onChange(formatted);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phoneNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel
                    htmlFor="customer-phone"
                    optional
                  >
                    {t('phone')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="customer-phone"
                      type="tel"
                      placeholder={t('phonePlaceholder')}
                      autoComplete="tel"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <section className="space-y-3">
              <div className="space-y-1">
                <h3 className="text-sm font-medium">{t('savedAddresses')}</h3>
                <p className="text-xs text-muted-foreground">{t('savedAddressesDescription')}</p>
              </div>
              {addressRows.length === 0 ? (
                <p className="rounded-lg border border-dashed bg-muted/20 p-3 text-sm text-muted-foreground">
                  {t('noSavedAddresses')}
                </p>
              ) : (
                <ul className="space-y-3">
                  {addressRows.map((row, index) => {
                    const isUsual = Boolean(row.isDefault);
                    return (
                      <li
                        key={row.id ?? `new-${index}`}
                        className="space-y-3 rounded-lg border p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                            {t('addressNumber', { number: index + 1 })}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            {isUsual ? (
                              <Badge variant="secondary">{t('usual')}</Badge>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setUsualAddress(index)}
                              >
                                {t('setAsUsual')}
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => removeAddress(index)}
                            >
                              {t('removeAddress')}
                            </Button>
                          </div>
                        </div>
                        <FormField
                          control={form.control}
                          name={`addresses.${index}.address`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel
                                htmlFor={`customer-address-${index}`}
                                required
                              >
                                {t('address')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  id={`customer-address-${index}`}
                                  placeholder={t('addressPlaceholder')}
                                  autoComplete="street-address"
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`addresses.${index}.directions`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel
                                htmlFor={`customer-directions-${index}`}
                                optional
                              >
                                {t('directions')}
                              </FormLabel>
                              <FormControl>
                                <Textarea
                                  id={`customer-directions-${index}`}
                                  rows={2}
                                  placeholder={t('directionsPlaceholder')}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={addAddress}
              >
                {t('addAddress')}
              </Button>
            </section>

            {similarPrompt && (
              <div
                role="alert"
                className="space-y-2 rounded-md border bg-muted p-3 text-sm"
              >
                <p>
                  {t('similarAddressPrompt', {
                    address: similarPrompt.matches[0]?.address ?? similarPrompt.address,
                  })}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleUseSavedAddress}
                    disabled={isSaving}
                  >
                    {t('useSavedAddress')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleSaveAsSeparate}
                    disabled={isSaving}
                  >
                    {t('saveAsSeparate')}
                  </Button>
                </div>
              </div>
            )}

            {duplicate && (
              <div
                role="alert"
                className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
              >
                <p className="text-destructive">
                  {t('duplicatePhone', { name: formatCustomerName(duplicate.customer.name) })}
                </p>
                <div className="flex flex-wrap gap-2">
                  {onOpenExisting ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenExisting(duplicate.customer)}
                    >
                      {t('openExisting')}
                    </Button>
                  ) : (
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                    >
                      <Link href={`/dashboard/customers/${duplicate.customer.id}`}>
                        {t('openExisting')}
                      </Link>
                    </Button>
                  )}
                  {customer && onMerge && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onMerge(customer)}
                    >
                      {t('mergeFromForm')}
                    </Button>
                  )}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSaving}
              >
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('saving')}
                  </>
                ) : (
                  t('save')
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
