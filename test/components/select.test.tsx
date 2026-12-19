import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Select } from '@/modules/core/ui/select';

const canonicalClasses = [
  'h-9',
  'rounded-md',
  'border',
  'border-input',
  'bg-background',
  'px-3',
  'text-sm',
  'outline-none',
  'focus-visible:border-ring',
  'focus-visible:ring-[3px]',
  'focus-visible:ring-ring/50',
  'disabled:opacity-50',
];

describe('Select', () => {
  it('renders a native select with the shared class grammar and data-slot', () => {
    render(
      <Select
        aria-label="Role"
        defaultValue="staff"
      >
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </Select>
    );

    const select = screen.getByRole('combobox', { name: 'Role' });
    expect(select.tagName).toBe('SELECT');
    expect(select).toHaveAttribute('data-slot', 'select');
    expect(select).toHaveClass(...canonicalClasses);
    expect(select).not.toHaveClass('w-full');
  });

  it('matches the input bg/shadow grammar', () => {
    render(
      <Select aria-label="Role">
        <option value="staff">Staff</option>
      </Select>
    );
    const select = screen.getByRole('combobox', { name: 'Role' });
    expect(select).toHaveClass('shadow-xs', 'dark:bg-input/30');
  });

  it('forwards the ref, merges callers classes, and passes through native props', () => {
    const ref = React.createRef<HTMLSelectElement>();
    render(
      <Select
        ref={ref}
        aria-label="Role"
        className="w-full extra-class"
        defaultValue="staff"
        disabled
      >
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </Select>
    );

    const select = screen.getByRole('combobox', { name: 'Role' });
    expect(ref.current).toBe(select);
    expect(select).toHaveClass('w-full', 'extra-class', ...canonicalClasses);
    expect(select).toBeDisabled();
  });

  it('handles selection changes with the native onChange event', () => {
    const onChange = vi.fn();
    render(
      <Select
        aria-label="Role"
        defaultValue="staff"
        onChange={onChange}
      >
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </Select>
    );

    const select = screen.getByRole('combobox', { name: 'Role' });
    fireEvent.change(select, { target: { value: 'admin' } });

    expect(select).toHaveValue('admin');
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
