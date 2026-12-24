import * as React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Select } from '@/modules/core/ui/select';
import { chooseOption } from '@/test/utils/select';

const canonicalClasses = [
  'h-9',
  'rounded-md',
  'border',
  'border-input',
  'bg-transparent',
  'px-3',
  'text-sm',
  'shadow-xs',
  'outline-none',
  'focus-visible:border-ring',
  'focus-visible:ring-[3px]',
  'focus-visible:ring-ring/50',
  'disabled:bg-disabled',
  'disabled:text-disabled-foreground',
];

describe('Select', () => {
  it('renders a custom combobox trigger with the shared class grammar and data-slot', () => {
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
    expect(select.tagName).toBe('BUTTON');
    expect(select).toHaveAttribute('data-slot', 'select');
    expect(select).toHaveAttribute('aria-haspopup', 'listbox');
    expect(select).toHaveClass(...canonicalClasses);
    expect(select).not.toHaveClass('w-full');
    expect(select).toHaveTextContent('Staff');
    expect(document.querySelector('select')).toBeNull();
  });

  it('forwards the ref, merges caller classes, and passes through native button props', () => {
    const ref = React.createRef<HTMLButtonElement>();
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

  it('opens a token listbox with a check on the selected option and commits selection', async () => {
    const user = userEvent.setup();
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
    await user.click(select);

    const listbox = await screen.findByRole('listbox');
    expect(select).toHaveAttribute('aria-expanded', 'true');
    expect(within(listbox).getAllByRole('option')).toHaveLength(2);
    const selected = within(listbox).getByRole('option', { name: 'Staff' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(selected).toHaveClass('bg-muted');
    expect(selected.querySelector('svg')).toHaveClass('text-primary');

    await user.click(within(listbox).getByRole('option', { name: 'Admin' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({
      target: { value: 'admin' },
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(select).toHaveTextContent('Admin');
    expect(select).toHaveAttribute('aria-expanded', 'false');
    expect(select).toHaveFocus();
  });

  it('names the listbox from an associated label', async () => {
    const user = userEvent.setup();
    render(
      <>
        <label htmlFor="role-select">Role</label>
        <Select id="role-select">
          <option value="staff">Staff</option>
        </Select>
      </>
    );

    await user.click(screen.getByLabelText('Role'));
    expect(await screen.findByRole('listbox', { name: 'Role' })).toBeInTheDocument();
  });

  it('supports keyboard navigation and selection', async () => {
    const user = userEvent.setup();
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
    select.focus();
    await user.keyboard('{ArrowDown}');
    const listbox = await screen.findByRole('listbox');
    expect(listbox).toHaveFocus();
    expect(listbox).toHaveAttribute('aria-activedescendant', expect.stringContaining('-option-0'));

    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ target: { value: 'admin' } });
    expect(select).toHaveTextContent('Admin');
  });

  it('reflects controlled value updates and keeps the custom trigger', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <Select
        aria-label="Role"
        value="staff"
        onChange={onChange}
      >
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </Select>
    );

    const select = screen.getByRole('combobox', { name: 'Role' });
    await chooseOption(user, select, 'Admin');
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(
      <Select
        aria-label="Role"
        value="admin"
        onChange={onChange}
      >
        <option value="staff">Staff</option>
        <option value="admin">Admin</option>
      </Select>
    );
    expect(select).toHaveTextContent('Admin');
  });
});
