import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useForm } from 'react-hook-form';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';

function FieldHarness({
  withDescription = false,
  withError = false,
}: {
  withDescription?: boolean;
  withError?: boolean;
}) {
  const form = useForm<{ name: string }>({
    defaultValues: { name: '' },
    mode: 'onSubmit',
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(() => undefined)}>
        <FormField
          control={form.control}
          name="name"
          rules={{ required: withError ? 'Name is required' : undefined }}
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Name</FormLabel>
              <FormControl required>
                <Input
                  placeholder="Name"
                  {...field}
                />
              </FormControl>
              {withDescription && <FormDescription>Help text</FormDescription>}
              <FormMessage />
            </FormItem>
          )}
        />
        <button type="submit">Submit</button>
      </form>
    </Form>
  );
}

describe('Form primitives', () => {
  it('preserves the input data-slot and does not reference a missing description', () => {
    render(<FieldHarness />);
    const input = screen.getByPlaceholderText('Name');

    expect(input).toHaveAttribute('data-slot', 'input');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('required')).toHaveClass('sr-only');
  });

  it('supports the optional label marker', () => {
    function OptionalField() {
      const form = useForm<{ note: string }>({ defaultValues: { note: '' } });
      return (
        <Form {...form}>
          <FormField
            control={form.control}
            name="note"
            render={({ field }) => (
              <FormItem>
                <FormLabel optional>Note</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Note"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </Form>
      );
    }
    render(<OptionalField />);
    expect(screen.getByText('(optional)')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Note')).toHaveAttribute('data-slot', 'input');
  });

  it('wires aria-describedby to a rendered description and error message', async () => {
    render(
      <FieldHarness
        withDescription
        withError
      />
    );
    const input = screen.getByPlaceholderText('Name');
    const description = screen.getByText('Help text');

    await waitFor(() => expect(input.getAttribute('aria-describedby')).toContain(description.id));

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Name is required'));
    const message = screen.getByRole('alert');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toBe(`${description.id} ${message.id}`);
  });
});
