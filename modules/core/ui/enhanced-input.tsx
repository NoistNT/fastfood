import type { FieldError } from 'react-hook-form';

import { forwardRef } from 'react';
import { Check, Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';

interface EnhancedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: FieldError;
  helperText?: string;
  success?: boolean;
  loading?: boolean;
  endAdornment?: React.ReactNode;
}

export const EnhancedInput = forwardRef<HTMLInputElement, EnhancedInputProps>(
  ({ className, label, error, helperText, success, loading, id, endAdornment, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className="space-y-2">
        {label && (
          <Label
            htmlFor={inputId}
            className={cn(
              'text-xs font-medium',
              error && 'text-destructive',
              success && 'text-success',
              loading && 'text-muted-foreground'
            )}
          >
            {label}
          </Label>
        )}

        <div className="relative">
          <Input
            ref={ref}
            id={inputId}
            className={cn(
              'transition-all duration-200',
              endAdornment && 'pr-12',
              error && 'border-destructive focus:border-destructive focus:ring-destructive/20',
              success && 'border-success focus:border-success focus:ring-success/20',
              loading && 'cursor-not-allowed border-disabled bg-disabled text-disabled-foreground',
              className
            )}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={
              error ? `${inputId}-error` : helperText ? `${inputId}-helper` : undefined
            }
            {...props}
          />

          {loading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Loader2
                className="size-4 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          )}

          {success && !loading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-success">
              <Check
                className="size-4"
                aria-hidden="true"
              />
            </div>
          )}

          {endAdornment && (
            <div className="absolute right-0.5 top-1/2 -translate-y-1/2">{endAdornment}</div>
          )}
        </div>

        {error && (
          <p
            id={`${inputId}-error`}
            className="text-xs font-medium text-destructive"
            role="alert"
          >
            {error.message}
          </p>
        )}

        {helperText && !error && (
          <p
            id={`${inputId}-helper`}
            className="text-xs text-muted-foreground"
          >
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

EnhancedInput.displayName = 'EnhancedInput';
