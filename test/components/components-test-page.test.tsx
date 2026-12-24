import type { TestLocale } from '@/test/utils/message-resolver';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const localeState = vi.hoisted<{ current: TestLocale }>(() => ({ current: 'en' }));

vi.mock('next-intl/server', async () => {
  const { createTestTranslatorForLocale } = await import('@/test/utils/message-resolver');
  return {
    getTranslations: async (namespace: string) =>
      createTestTranslatorForLocale(localeState.current)(namespace),
    getLocale: async () => localeState.current,
  };
});

vi.mock('next-intl', async () => {
  const { createTestTranslatorForLocale } = await import('@/test/utils/message-resolver');
  return {
    useTranslations: (namespace: string) =>
      createTestTranslatorForLocale(localeState.current)(namespace),
  };
});

import ComponentsTestPage from '@/app/components-test/page';

async function renderFixture(fixture?: string) {
  const page = await ComponentsTestPage({ searchParams: Promise.resolve({ fixture }) });
  return render(page);
}

describe('ComponentsTestPage localization', () => {
  beforeEach(() => {
    localeState.current = 'en';
  });

  it('renders the English component fixture with the existing visible copy', async () => {
    const user = userEvent.setup();
    await renderFixture();

    expect(screen.getByRole('heading', { name: 'Component Visual Test Page' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Buttons' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Destructive' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Advance' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Disabled' })).toBeDisabled();
    expect(screen.getByRole('heading', { name: 'Status badges' })).toBeVisible();
    expect(screen.getAllByText('Phone')).toHaveLength(2);
    expect(screen.getByText('Card description supporting text.')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveAttribute('placeholder', 'name@example.com');
    expect(screen.getByLabelText('Notes')).toHaveAttribute('placeholder', 'Order notes');
    const select = screen.getByLabelText('Select');
    expect(select).toHaveTextContent('Option one');
    await user.click(select);
    expect(screen.getByRole('option', { name: 'Option one' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Option disabled' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByLabelText('Checkbox option')).toBeInTheDocument();
    expect(screen.getByLabelText('Switch setting')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeVisible();

    expect(screen.getByRole('heading', { name: 'Table and calendar' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Overlays and menus' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Destructive soft' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Blocker disabled' })).toBeDisabled();
    expect(screen.getByLabelText('Disabled email')).toBeDisabled();
    expect(screen.getByLabelText('Invalid email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a valid email address.')).toBeVisible();
    expect(screen.getByLabelText('Notes disabled')).toBeDisabled();
    expect(screen.getByLabelText('Select disabled')).toBeDisabled();
    expect(screen.getByLabelText('Checkbox checked')).toBeChecked();
    expect(screen.getByLabelText('Checkbox disabled')).toBeDisabled();
    expect(screen.getByLabelText('Checkbox indeterminate')).toHaveAttribute(
      'aria-checked',
      'mixed'
    );
    expect(screen.getByLabelText('Checkbox invalid')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Accept to continue.')).toBeVisible();
    expect(screen.getByLabelText('Switch checked')).toBeChecked();
    expect(screen.getByLabelText('Switch small')).toBeChecked();
    expect(screen.getByLabelText('Switch disabled')).toBeDisabled();
    expect(screen.getByLabelText('Switch checked and disabled')).toBeDisabled();
    expect(screen.getByLabelText('Switch checked and disabled')).toBeChecked();
    expect(screen.getByLabelText('Invalid notes')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Notes are too long.')).toBeVisible();
    expect(screen.getByLabelText('Invalid select')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Choose an option.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Destructive soft disabled' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Secondary disabled' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sheet item disabled' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Avatar disabled' })).toBeDisabled();
    expect(screen.getByLabelText('Enhanced success')).toHaveValue('Valid value');
    expect(screen.getByLabelText('Enhanced loading')).toHaveClass('bg-disabled');
    expect(screen.getByText('Shown beneath the field.')).toBeVisible();
    expect(screen.getByText('This field is required.')).toBeVisible();
    expect(screen.getByText('(Optional)')).toBeVisible();
    expect(screen.getByLabelText('Password')).toHaveValue('counter-ticket');
  });

  it('opens the primitives fixture overlay contract', async () => {
    const user = userEvent.setup();
    await renderFixture();

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    const dialog = screen.getByRole('dialog', { name: 'Dialog title' });
    expect(dialog).toBeVisible();
    expect(within(dialog).getByText('Dialog description supporting text.')).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Dialog title' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    const menuItem = await screen.findByRole('menuitem', { name: 'View details' });
    expect(menuItem).toBeVisible();
    expect(screen.getByRole('menuitemcheckbox', { name: 'Show column' })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    expect(screen.getByRole('menuitem', { name: 'Disabled action' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('renders the English skeleton fixture with the existing section headings', async () => {
    await renderFixture('skeletons');

    expect(screen.getByRole('heading', { name: 'Loading skeletons fixture' })).toBeVisible();
    for (const heading of [
      'Dashboard overview',
      'Orders board',
      'Order history',
      'Delivery board',
      'New order intake',
      'Products',
      'Inventory',
      'Customers',
      'Customer detail',
      'Staff',
      'Reports',
    ]) {
      expect(screen.getByRole('heading', { name: heading })).toBeVisible();
    }
  });

  it('renders the component fixture in Spanish', async () => {
    const user = userEvent.setup();
    localeState.current = 'es';
    await renderFixture();

    expect(
      screen.getByRole('heading', { name: 'Página de prueba visual de componentes' })
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Botones' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Insignias de estado' })).toBeVisible();
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute(
      'placeholder',
      'nombre@ejemplo.com'
    );
    expect(screen.getByLabelText('Notas')).toHaveAttribute('placeholder', 'Notas del pedido');
    await user.click(screen.getByLabelText('Seleccionar'));
    expect(screen.getByRole('option', { name: 'Opción uno' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Opción deshabilitada' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Component Visual Test Page' })).toBeNull();
  });

  it('renders the skeleton fixture in Spanish', async () => {
    localeState.current = 'es';
    await renderFixture('skeletons');

    expect(screen.getByRole('heading', { name: 'Esqueletos de carga de ejemplo' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Detalle del cliente' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Customer detail' })).toBeNull();
  });
});
