'use client';

import type { OrderIntakeFormValues } from '@/modules/dashboard/intake-schema';
import type { Control } from 'react-hook-form';

import { useTranslations } from 'next-intl';

import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/modules/core/ui/form';
import { Textarea } from '@/modules/core/ui/textarea';
import { shouldShowCounter } from '@/modules/dashboard/intake-schema';
import { INTAKE_LIMITS } from '@/modules/orders/intake-contract';

type CountedLongTextName =
  | 'personAddress'
  | 'personDirections'
  | 'deliveryAddress'
  | 'deliveryDirections'
  | 'deliveryNotes'
  | 'notes';

interface IntakeCountedTextareaFieldProps {
  control: Control<OrderIntakeFormValues>;
  name: CountedLongTextName;
  id: string;
  label: string;
  placeholder: string;
  required?: boolean;
  optional?: boolean;
  itemClassName?: string;
}

/**
 * Long-text intake field with the shared near-limit counter, label marker,
 * and scroll margin. Keeps field grammar consistent across intake sections.
 */
export function IntakeCountedTextareaField({
  control,
  name,
  id,
  label,
  placeholder,
  required = false,
  optional = false,
  itemClassName = 'min-w-0',
}: IntakeCountedTextareaFieldProps) {
  const t = useTranslations('Features.dashboard.intake');
  const counterId = `${id}-count`;

  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => {
        const show = shouldShowCounter(field.value, INTAKE_LIMITS.longText);
        return (
          <FormItem className={itemClassName}>
            <FormLabel
              htmlFor={id}
              required={required}
              optional={optional}
            >
              {label}
            </FormLabel>
            <FormControl>
              <Textarea
                id={id}
                placeholder={placeholder}
                maxLength={INTAKE_LIMITS.longText}
                aria-required={required || undefined}
                aria-describedby={show ? counterId : undefined}
                className="scroll-mb-24"
                {...field}
              />
            </FormControl>
            {show && (
              <p
                id={counterId}
                className="text-right text-xs text-muted-foreground"
              >
                {t('characterCount', {
                  count: field.value?.length ?? 0,
                  max: INTAKE_LIMITS.longText,
                })}
              </p>
            )}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
