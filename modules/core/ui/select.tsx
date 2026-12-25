'use client';

import * as React from 'react';
import { Check, ChevronDown } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';

export interface SelectChangeEvent {
  target: { value: string };
}

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface SelectProps extends Omit<
  React.ComponentPropsWithoutRef<'button'>,
  'value' | 'defaultValue' | 'onChange' | 'children' | 'type'
> {
  value?: string;
  defaultValue?: string;
  onChange?: (event: SelectChangeEvent) => void;
  children?: React.ReactNode;
}

function collectOptions(children: React.ReactNode): SelectOption[] {
  const options: SelectOption[] = [];

  React.Children.forEach(children, (child) => {
    if (
      !React.isValidElement<{ value?: string; disabled?: boolean; children?: React.ReactNode }>(
        child
      )
    ) {
      return;
    }
    if (child.type === 'option') {
      const { value, disabled, children: label } = child.props;
      options.push({
        value: value ?? (typeof label === 'string' ? label : ''),
        label,
        disabled,
      });
      return;
    }
    if (child.type === React.Fragment) {
      options.push(...collectOptions(child.props.children));
    }
  });

  return options;
}

const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      className,
      children,
      value,
      defaultValue,
      onChange,
      disabled,
      id,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledBy,
      onKeyDown,
      ...props
    },
    forwardedRef
  ) => {
    const options = React.useMemo(() => collectOptions(children), [children]);
    const [uncontrolledValue, setUncontrolledValue] = React.useState(
      () => defaultValue ?? options[0]?.value ?? ''
    );
    const currentValue = value ?? uncontrolledValue;
    const selectedIndex = options.findIndex((option) => option.value === currentValue);
    const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

    const [open, setOpen] = React.useState(false);
    const [activeIndex, setActiveIndex] = React.useState(() => Math.max(selectedIndex, 0));
    const [labelText, setLabelText] = React.useState<string | undefined>(undefined);
    const buttonRef = React.useRef<HTMLButtonElement>(null);
    const listboxRef = React.useRef<HTMLDivElement>(null);
    const generatedId = React.useId();
    const triggerId = id ?? `${generatedId}-trigger`;
    const listboxId = `${generatedId}-listbox`;
    const optionId = (index: number) => `${generatedId}-option-${index}`;

    React.useImperativeHandle(forwardedRef, () => buttonRef.current as HTMLButtonElement);

    React.useEffect(() => {
      if (ariaLabel || ariaLabelledBy) {
        setLabelText(undefined);
        return;
      }
      const label = Array.from(document.querySelectorAll('label[for]')).find(
        (element) => element.getAttribute('for') === triggerId
      );
      const text = label?.textContent?.replace(/\s+/g, ' ').trim();
      setLabelText(text === '' ? undefined : text);
    }, [ariaLabel, ariaLabelledBy, triggerId]);

    const firstEnabledIndex = () => options.findIndex((option) => !option.disabled);
    const lastEnabledIndex = () => {
      for (let index = options.length - 1; index >= 0; index -= 1) {
        if (!options[index]?.disabled) return index;
      }
      return -1;
    };
    const nextEnabledIndex = (from: number, direction: 1 | -1) => {
      for (let index = from + direction; index >= 0 && index < options.length; index += direction) {
        if (!options[index]?.disabled) return index;
      }
      return from;
    };

    React.useEffect(() => {
      if (!open) return;
      const firstEnabled = options.findIndex((option) => !option.disabled);
      const preferred =
        selectedIndex >= 0 && !options[selectedIndex]?.disabled
          ? selectedIndex
          : Math.max(firstEnabled, 0);
      setActiveIndex(preferred);
    }, [open, selectedIndex, options]);

    React.useEffect(() => {
      if (!open) return;
      const element = document.getElementById(optionId(activeIndex));
      if (element && typeof element.scrollIntoView === 'function') {
        element.scrollIntoView({ block: 'nearest' });
      }
    });

    const commit = (nextValue: string) => {
      if (value === undefined) setUncontrolledValue(nextValue);
      setOpen(false);
      if (nextValue !== currentValue) {
        const event: SelectChangeEvent = {
          target: { value: nextValue },
        };
        onChange?.(event);
      }
      buttonRef.current?.focus();
    };

    const handleListboxKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (options.length === 0) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((index) => nextEnabledIndex(index, 1));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((index) => nextEnabledIndex(index, -1));
      } else if (event.key === 'Home') {
        event.preventDefault();
        setActiveIndex(Math.max(firstEnabledIndex(), 0));
      } else if (event.key === 'End') {
        event.preventDefault();
        setActiveIndex(Math.max(lastEnabledIndex(), 0));
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        const option = options[activeIndex];
        if (option && !option.disabled) commit(option.value);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
      } else if (event.key === 'Tab') {
        setOpen(false);
      }
    };

    return (
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          if (disabled && nextOpen) return;
          setOpen(nextOpen);
        }}
      >
        <PopoverTrigger asChild>
          <button
            ref={buttonRef}
            id={triggerId}
            type="button"
            role="combobox"
            data-slot="select"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listboxId : undefined}
            disabled={disabled}
            className={cn(
              'inline-flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[color,box-shadow] duration-200',
              'focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50',
              'disabled:cursor-not-allowed disabled:border-disabled disabled:bg-disabled disabled:text-disabled-foreground',
              'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/35',
              className
            )}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              if (event.defaultPrevented || disabled) return;
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                setOpen(true);
              }
            }}
            {...props}
          >
            <span className="min-w-0 flex-1 truncate text-left">{selectedOption?.label ?? ''}</span>
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={4}
          className="w-(--radix-popover-trigger-width) min-w-32 overflow-hidden rounded-md p-1 shadow-md"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            listboxRef.current?.focus();
          }}
        >
          <div
            ref={listboxRef}
            id={listboxId}
            data-slot="select-content"
            role="listbox"
            tabIndex={-1}
            aria-labelledby={ariaLabelledBy}
            aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? labelText)}
            aria-activedescendant={open && options[activeIndex] ? optionId(activeIndex) : undefined}
            className="max-h-72 overflow-y-auto outline-none"
            onKeyDown={handleListboxKeyDown}
          >
            {options.map((option, index) => {
              const isSelected = option.value === currentValue;
              const isActive = index === activeIndex;
              return (
                <div
                  key={`${option.value}-${index}`}
                  id={optionId(index)}
                  role="option"
                  data-slot="select-item"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled ? true : undefined}
                  className={cn(
                    'relative flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none select-none',
                    isSelected ? 'bg-muted font-medium text-foreground' : 'text-foreground',
                    isActive && !isSelected && 'bg-accent text-accent-foreground',
                    option.disabled && 'pointer-events-none text-disabled-foreground'
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    if (!option.disabled) commit(option.value);
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {isSelected && (
                    <Check
                      className="size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    );
  }
);
Select.displayName = 'Select';

export { Select };
