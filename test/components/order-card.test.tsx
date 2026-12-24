import type { DashboardOrderView, OrderStatus } from '@/modules/orders/types';
import type { ComponentProps } from 'react';

import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { localeState } = vi.hoisted(() => ({ localeState: { current: 'en' } }));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => {
    const translate = (key: string, values?: Record<string, unknown>) => {
      const full = namespace ? `${namespace}.${key}` : key;
      return values ? `${full}:${JSON.stringify(values)}` : full;
    };
    translate.rich = (key: string, values?: Record<string, unknown>) => {
      const full = namespace ? `${namespace}.${key}` : key;
      const fee = values?.fee;
      return (
        <>
          {`${full}:${JSON.stringify({ fee })}`}
          <span className="font-mono">{fee as string}</span>
        </>
      );
    };
    return translate;
  },
  useLocale: () => localeState.current,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/modules/core/hooks/use-toast', () => ({
  toast: vi.fn(),
}));

vi.mock('@/modules/orders/actions/actions', () => ({
  updateStatus: vi.fn(),
  updatePaymentStatus: vi.fn(),
  updateDeliveryFee: vi.fn(),
  assignDeliveryDriver: vi.fn(),
  markOrderDelivered: vi.fn(),
}));

vi.mock('@/modules/orders/components/order-details-dialog', () => ({
  OrderDetailsDialog: ({
    open,
    initialFocus,
  }: {
    open?: boolean;
    initialFocus?: 'fee' | 'driver';
  }) =>
    open ? (
      <div
        role="dialog"
        data-initial-focus={initialFocus ?? 'title'}
      >
        details dialog
      </div>
    ) : null,
}));

import { updateStatus } from '@/modules/orders/actions/actions';
import { toast } from '@/modules/core/hooks/use-toast';
import { OrderCard } from '@/modules/dashboard/components/order-card';

type OrderCardProps = Omit<ComponentProps<typeof OrderCard>, 'detailsOpen' | 'onDetailsOpenChange'>;

function StatefulOrderCard(props: OrderCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  return (
    <OrderCard
      {...props}
      detailsOpen={detailsOpen}
      onDetailsOpenChange={(_orderId, open) => setDetailsOpen(open)}
    />
  );
}

function makeView(
  status: OrderStatus,
  overrides: Record<string, unknown> = {}
): DashboardOrderView {
  const createdAt = new Date('2026-12-16T10:00:00Z');
  return {
    order: {
      id: 'order-123456',
      customerId: 'c1',
      takenById: 'u1',
      subtotal: '17.98',
      deliveryFee: '0.00',
      total: '21.97',
      status,
      orderType: 'pickup',
      source: 'phone',
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      contactName: 'Jane Smith',
      contactPhone: '5491133333333',
      deliveryAddress: '',
      deliveryDirections: '',
      deliveryNotes: '',
      notes: '',
      createdAt,
      updatedAt: createdAt,
      takenBy: { id: 'u1', name: 'Bob Brown' },
      statusHistory: [
        { id: 'h1', orderId: 'order-123456', status, createdAt, updatedAt: createdAt },
      ],
      ...overrides,
    },
    items: [{ id: 1, name: 'Classic Burger', quantity: 2, subtotal: '17.98' }],
  } as unknown as DashboardOrderView;
}

describe('OrderCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localeState.current = 'en';
  });

  it('shows one status badge, type meta, payment, and the next kitchen action for active orders', () => {
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getAllByText('Features.dashboard.table.row.status.pending')).toHaveLength(1);
    expect(screen.queryByText('Features.dashboard.table.row.source.phone')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Features\.dashboard\.table\.row\.paymentStatus\.paid/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Bob Brown/)).not.toBeInTheDocument();
  });

  it('always shows the status chip and uses the solid transition action with a ghost menu', () => {
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.status.pending')).toBeInTheDocument();
    const advance = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.preparing',
    });
    expect(advance).toHaveClass('bg-primary', 'text-primary-foreground');
    expect(advance).toHaveAttribute('data-size', 'card-action');
    const menuButton = screen.getByRole('button', { name: /orderActionsFor/ });
    expect(menuButton).toHaveClass('hover:bg-accent');
    expect(menuButton).toHaveAttribute('data-size', 'icon-compact');
  });

  it('turns the primary action into add delivery fee when a fee blocks the next status', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('preparing', {
          orderType: 'delivery',
          deliveryFee: null,
          total: '20.00',
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.ready' })
    ).not.toBeInTheDocument();
    const addFeeButton = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.addDeliveryFee',
    });
    addFeeButton.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog')).toHaveAttribute('data-initial-focus', 'fee');
    expect(updateStatus).not.toHaveBeenCalled();
  });

  it('turns the primary action into assign driver when a driver blocks completion', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('ready', {
          orderType: 'delivery',
          deliveryFee: '3.50',
          total: '23.50',
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.assignDriver' })
    );
    expect(await screen.findByRole('dialog')).toHaveAttribute('data-initial-focus', 'driver');
    expect(updateStatus).not.toHaveBeenCalled();
  });

  it('requires confirmation before cancelling an order', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    expect(updateStatus).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );
    await waitFor(() => expect(updateStatus).toHaveBeenCalledWith('order-123456', 'cancelled'));
    expect(onUpdated).toHaveBeenCalledWith('order-123456', { status: 'cancelled' });
  });

  it('keeps the cancel confirmation open when cancellation fails', async () => {
    const user = userEvent.setup();
    vi.mocked(updateStatus).mockRejectedValueOnce(new Error('Nope'));
    const onUpdated = vi.fn();
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    await user.click(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    );

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Features.dashboard.orders.updateFailed',
          variant: 'destructive',
        })
      )
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    ).toBeEnabled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('keeps view details and cancel order inside the action menu', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));

    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).toBeInTheDocument();
  });

  it('does not show kitchen actions on a completed order and keeps only view details in the menu', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('completed')}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.status.completed')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));

    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
  });

  it('offers completion as the primary action and cancellation in the menu when the order is ready', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('ready')}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', {
        name: 'Features.dashboard.table.row.actions.cancelled',
      })
    ).toBeInTheDocument();
  });

  it('hides kitchen actions and cancel for cancelled orders', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('cancelled')}
        onUpdated={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).not.toBeInTheDocument();
  });

  it('keeps the card money block concise and suppresses pending fees on cancelled deliveries', () => {
    render(
      <>
        <StatefulOrderCard
          view={makeView('pending', { subtotal: '17.98', deliveryFee: '0.00' })}
          onUpdated={vi.fn()}
        />
        <StatefulOrderCard
          view={makeView('pending', {
            orderType: 'delivery',
            subtotal: '20.00',
            deliveryFee: '3.50',
            total: '23.50',
            deliveryAddress: 'Calle 1',
            deliveryDirections: '',
            deliveryNotes: '',
            deliveredBy: { id: 'd1', name: 'Dana Driver' },
          })}
          onUpdated={vi.fn()}
        />
        <StatefulOrderCard
          view={makeView('cancelled', {
            orderType: 'delivery',
            subtotal: '20.00',
            deliveryFee: null,
            total: '20.00',
          })}
          onUpdated={vi.fn()}
        />
        <StatefulOrderCard
          view={makeView('pending', {
            orderType: 'delivery',
            subtotal: '20.00',
            deliveryFee: null,
            total: '20.00',
            deliveryAddress: 'Calle 1',
            deliveryDirections: '',
            deliveryNotes: '',
          })}
          onUpdated={vi.fn()}
        />
      </>
    );

    const articles = document.querySelectorAll('article[data-layout="grid"]');
    expect(articles).toHaveLength(4);
    expect(articles[0]).not.toHaveAttribute('data-tier');
    expect(articles[0]).not.toHaveClass('h-full');

    const footers = document.querySelectorAll('[data-slot="order-footer"]');
    expect(footers).toHaveLength(4);
    for (const footer of footers) {
      expect(footer.textContent).toContain('Features.dashboard.table.row.total');
      expect(footer.textContent).not.toContain('Features.dashboard.table.row.foodTotal');
      expect(footer.textContent).not.toContain('Features.dashboard.table.row.deliveryFee');
    }
    expect(footers[0].textContent).not.toContain('$0.00');
    expect(footers[1].textContent).toContain('Features.dashboard.table.row.totalInclDelivery');
    expect(footers[1].textContent).toContain('$3.50');
    expect(footers[1].querySelector('p')?.textContent).toContain(
      'Features.dashboard.table.row.totalInclDelivery:{"fee":"$3.50"}'
    );
    expect(footers[1].querySelector('p .font-mono')).toHaveTextContent('$3.50');
    expect(footers[2].textContent).toContain('$20.00');
    expect(footers[2].textContent).not.toContain('deliveryFeePending');
    expect(footers[2].textContent).not.toContain('totalExclDelivery');
    expect(footers[3].textContent).toContain('Features.dashboard.table.row.totalExclDelivery');
    expect(footers[3].textContent).not.toContain('deliveryFeePending');
    expect(footers[3].querySelector('p')?.textContent).toBe(
      'Features.dashboard.table.row.totalExclDelivery'
    );
    expect(footers[3].querySelector('p')).toHaveClass('font-semibold', 'text-warning');
  });

  it('uses the concise payment line with a success dot for paid orders and warning ink for unpaid', () => {
    const { unmount } = render(
      <StatefulOrderCard
        view={makeView('pending', {
          paymentStatus: 'paid',
          paymentMethod: 'cash',
        })}
        onUpdated={vi.fn()}
      />
    );

    const paidFooter = document.querySelector('[data-slot="order-footer"]');
    expect(paidFooter?.textContent).toContain(
      'Features.dashboard.table.row.paymentStatus.paid · Features.dashboard.table.row.paymentMethod.cash'
    );
    expect(paidFooter?.querySelector('.text-success')).not.toBeNull();
    expect(paidFooter?.querySelector('.bg-success')).not.toBeNull();
    expect(paidFooter?.querySelector('.lucide-check')).toBeNull();
    expect(paidFooter?.querySelector('.bg-warning')).toBeNull();
    unmount();

    render(
      <StatefulOrderCard
        view={makeView('pending', {
          paymentStatus: 'unpaid',
          paymentMethod: null,
        })}
        onUpdated={vi.fn()}
      />
    );
    const unpaidFooter = document.querySelector('[data-slot="order-footer"]');
    expect(unpaidFooter?.textContent).toContain(
      'Features.dashboard.table.row.paymentStatus.unpaid'
    );
    expect(unpaidFooter?.textContent).not.toContain('paymentMethod');
    const unpaidLine = unpaidFooter?.querySelector('.text-warning');
    expect(unpaidLine).toHaveClass('font-semibold', 'text-warning');
    expect(unpaidLine?.className).not.toMatch(/(?:^|\s)bg-/);
    expect(unpaidLine?.querySelector('.bg-warning')).not.toBeNull();
  });

  it('uses the content-sized ledger, rail kitchen note, and solid CTA geometry', () => {
    render(
      <StatefulOrderCard
        view={makeView('pending', { notes: 'No onions' })}
        ageLabel="2 h"
        onUpdated={vi.fn()}
      />
    );

    const article = document.querySelector('article');
    expect(article).not.toHaveAttribute('data-tier');
    const nameButton = screen.getByRole('button', { name: 'Jane Smith' });
    expect(nameButton).toHaveClass('truncate', 'text-left');
    expect(nameButton).toHaveAttribute('title', 'Jane Smith');

    const time = article?.querySelector('time');
    const meta = time?.parentElement;
    expect(meta?.children).toHaveLength(4);
    expect(meta?.children[0]).toHaveTextContent('Features.dashboard.table.row.type.pickup');
    expect(meta?.children[2]).toBe(time);
    expect(meta?.children[3]).toHaveTextContent('Features.dashboard.table.row.status.pending');

    const ledger = article?.children[1];
    expect(ledger).toHaveClass('border-t', 'pt-[0.7rem]');
    expect(ledger).not.toHaveClass('flex-1');
    expect(ledger?.querySelector('li')).toHaveClass('bg-muted/50', 'rounded-md', 'px-[0.45rem]');
    const quantitySymbol = ledger?.querySelector('li > span > span');
    expect(quantitySymbol).toHaveTextContent('×');
    expect(quantitySymbol).toHaveClass('text-muted-foreground');
    expect(quantitySymbol?.className).not.toContain('/55');
    expect(ledger).not.toHaveClass('h-[10.625rem]');
    const note = screen.getByText('No onions').closest('div');
    expect(note).toHaveClass('bg-muted', 'border-warm-gray', 'border-l-[3px]');
    expect(note?.querySelector('.lucide-pencil')).not.toBeNull();
    expect(note).not.toHaveClass('bg-warning/[14%]');
    expect(
      screen.queryByRole('button', { name: 'Features.dashboard.orders.showFullNote' })
    ).not.toBeInTheDocument();

    const cta = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.preparing',
    });
    expect(cta).toHaveClass(
      'bg-primary',
      'text-primary-foreground',
      'h-9',
      'rounded-sm',
      'text-sm'
    );
    expect(cta.querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('button', { name: /orderActionsFor/ })).toHaveClass(
      'size-[1.625rem]',
      'rounded-sm'
    );
  });

  it('formats order money and the included delivery fee with the viewer locale', () => {
    localeState.current = 'es';
    render(
      <StatefulOrderCard
        view={makeView('pending', {
          orderType: 'delivery',
          deliveryAddress: 'Calle 1',
          deliveryDirections: '',
          deliveryNotes: '',
          deliveryFee: '3.50',
        })}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText(/21,97\s*US\$/)).toBeInTheDocument();
    expect(screen.getByText(/3,50\s*US\$/, { selector: 'span' })).toHaveClass('font-mono');
    expect(screen.queryByText(/17,98/)).not.toBeInTheDocument();
    expect(screen.queryByText('$21.97')).not.toBeInTheDocument();
  });

  it('shows type and time meta plus a top-right elapsed age without source, ID, or phone', () => {
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
        ageLabel="2 h"
      />
    );

    expect(screen.getByText('Features.dashboard.table.row.type.pickup')).toBeInTheDocument();
    expect(screen.queryByText('Features.dashboard.table.row.source.phone')).not.toBeInTheDocument();
    expect(document.querySelector('article time')).toHaveAttribute(
      'dateTime',
      '2026-12-16T10:00:00.000Z'
    );
    expect(screen.queryByText(/#ORDER-12/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText('5491133333333')).not.toBeInTheDocument();
    expect(
      screen.getByLabelText('Features.dashboard.orders.elapsedAge:{"age":"2 h"}')
    ).toHaveTextContent('2 h');
  });

  it('keeps card copy in Inter and reserves font-mono for total, time, age, and quantities', () => {
    render(
      <StatefulOrderCard
        view={makeView('pending', { notes: 'No onions' })}
        ageLabel="2 h"
        onUpdated={vi.fn()}
      />
    );

    const article = document.querySelector('article');
    expect(article?.querySelector('h2')).not.toHaveClass('font-mono');
    expect(screen.getByText('$21.97')).toHaveClass('font-mono');
    expect(article?.querySelector('time')).toHaveClass('font-mono');
    expect(screen.getByLabelText('Features.dashboard.orders.elapsedAge:{"age":"2 h"}')).toHaveClass(
      'font-mono'
    );
    expect(article?.querySelector('ul li > span')).toHaveClass('font-mono');
    expect(screen.getByText('Features.dashboard.table.row.type.pickup')).not.toHaveClass(
      'font-mono'
    );
    expect(screen.getByText('No onions')).not.toHaveClass('font-mono');
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).not.toHaveClass('font-mono');
  });

  it('lays desktop list rows out as dense single rows with a full-height tear', () => {
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        layout="list"
        ageLabel="2 h"
        onUpdated={vi.fn()}
      />
    );

    const article = document.querySelector('article[data-layout="list"]');
    expect(article).toHaveClass('xl:flex-row', 'xl:items-stretch', 'xl:p-0');
    expect(article?.firstElementChild).toHaveClass('xl:w-[14rem]', 'xl:shrink-0', 'xl:self-center');
    expect(article?.children[1]).toHaveClass('flex-1', 'xl:self-center', 'xl:px-4');
    const tear = article?.children[2];
    expect(tear).toHaveClass('hidden', 'xl:block', 'w-0', 'border-l', 'border-dashed');
    expect(tear?.children[0]?.className).toContain('[clip-path:inset(50%_0_0_0)]');
    expect(tear?.children[1]?.className).toContain('[clip-path:inset(0_0_50%_0)]');
    const footer = article?.querySelector('[data-slot="order-footer"]');
    expect(footer).toHaveClass('xl:contents', 'py-[0.875rem]');
    expect(footer?.children[0]).toHaveClass('xl:w-[10.5rem]', 'xl:shrink-0');
    expect(footer?.children[1]).toHaveClass('xl:w-[14.25rem]', 'xl:items-end');
    expect(screen.getAllByText(/Classic Burger/)[1]).toHaveClass(
      'bg-muted/50',
      'px-2',
      'py-[0.14rem]'
    );
    expect(
      screen.getAllByLabelText('Features.dashboard.orders.elapsedAge:{"age":"2 h"}')
    ).toHaveLength(2);
  });

  it('clears a blocked-action focus intent when details closes externally', async () => {
    const user = userEvent.setup();
    function ExternallyControlledCard() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <OrderCard
            view={makeView('preparing', {
              orderType: 'delivery',
              deliveryFee: null,
              total: '20.00',
            })}
            detailsOpen={open}
            onDetailsOpenChange={(_orderId, next) => setOpen(next)}
            onUpdated={vi.fn()}
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
          >
            external close
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
          >
            external open
          </button>
        </>
      );
    }
    render(<ExternallyControlledCard />);

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.addDeliveryFee' })
    );
    expect(await screen.findByRole('dialog')).toHaveAttribute('data-initial-focus', 'fee');
    await user.click(screen.getByRole('button', { name: 'external close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'external open' }));
    expect(await screen.findByRole('dialog')).toHaveAttribute('data-initial-focus', 'title');
  });

  it('flags stale elapsed ages with overdue wording and always shows the status chip', () => {
    const { unmount } = render(
      <StatefulOrderCard
        view={makeView('pending')}
        ageLabel="3 h"
        ageStale
        onUpdated={vi.fn()}
      />
    );
    const staleAge = screen.getByLabelText('Features.dashboard.orders.elapsedAge:{"age":"3 h"}');
    expect(staleAge).toHaveClass('text-destructive');
    expect(staleAge).toHaveTextContent('Features.dashboard.orders.overdueAge:{"age":"3 h"}');
    unmount();

    render(
      <StatefulOrderCard
        view={makeView('completed')}
        ageLabel="3 h"
        onUpdated={vi.fn()}
      />
    );
    expect(screen.getByText('Features.dashboard.table.row.status.completed')).toBeInTheDocument();
    expect(
      screen.getByLabelText('Features.dashboard.orders.elapsedAge:{"age":"3 h"}')
    ).toBeInTheDocument();
  });

  it('caps visible items at three and shows a +N more line', () => {
    render(
      <StatefulOrderCard
        view={{
          ...makeView('pending'),
          items: Array.from({ length: 5 }, (_, index) => ({
            id: index + 1,
            name: `Item ${index + 1}`,
            quantity: 1,
            unitPrice: '4.00',
            subtotal: '4.00',
          })),
        }}
        onUpdated={vi.fn()}
      />
    );

    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 3')).toBeInTheDocument();
    expect(screen.queryByText('Item 4')).not.toBeInTheDocument();
    expect(screen.getByText('Features.dashboard.orders.moreItems:{"count":2}')).toBeInTheDocument();
  });

  it('asks for confirmation before marking a ready order completed', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(
      <StatefulOrderCard
        view={makeView('ready')}
        onUpdated={onUpdated}
      />
    );

    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.completed' })
    );
    expect(updateStatus).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Features.dashboard.table.row.actions.completed',
      })
    );
    await waitFor(() => expect(updateStatus).toHaveBeenCalledWith('order-123456', 'completed'));
    expect(onUpdated).toHaveBeenCalledWith('order-123456', { status: 'completed' });
  });

  it('renders a compact list row with the same next action and details menu', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={makeView('pending')}
        layout="list"
        onUpdated={vi.fn()}
      />
    );

    expect(document.querySelector('article[data-layout="list"]')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.table.row.actions.preparing' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Features.dashboard.table.row.actions.cancelled' })
    ).toBeInTheDocument();
  });

  it('keeps order cards showing kitchen notes only, never delivery destination directions or instructions', () => {
    render(
      <OrderCard
        view={makeView('pending', {
          deliveryAddress: 'Calle 1',
          deliveryDirections: 'Portón verde',
          deliveryNotes: 'Call on arrival',
          notes: 'No onions',
        })}
        onUpdated={vi.fn()}
        detailsOpen={false}
        onDetailsOpenChange={vi.fn()}
      />
    );

    expect(screen.getByText('No onions')).toBeInTheDocument();
    expect(screen.queryByText('Portón verde')).not.toBeInTheDocument();
    expect(screen.queryByText('Call on arrival')).not.toBeInTheDocument();
  });
});

describe('OrderCard v2 behaviours', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localeState.current = 'en';
  });

  it('opens details from the customer name and the overflow button', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={{
          ...makeView('pending'),
          items: Array.from({ length: 5 }, (_, index) => ({
            id: index + 1,
            name: `Item ${index + 1}`,
            quantity: 1,
            unitPrice: '4.00',
            subtotal: '4.00',
          })),
        }}
        onUpdated={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Jane Smith' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('opens details from the +N more items button aligned under item names', async () => {
    const user = userEvent.setup();
    render(
      <StatefulOrderCard
        view={{
          ...makeView('pending'),
          items: Array.from({ length: 5 }, (_, index) => ({
            id: index + 1,
            name: `Item ${index + 1}`,
            quantity: 1,
            unitPrice: '4.00',
            subtotal: '4.00',
          })),
        }}
        onUpdated={vi.fn()}
      />
    );

    const overflow = screen.getByRole('button', {
      name: 'Features.dashboard.orders.moreItems:{"count":2}',
    });
    expect(overflow).toHaveClass('pl-[2.6rem]', 'text-left');
    await user.click(overflow);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('expands a long note inline and collapses it again', async () => {
    const user = userEvent.setup();
    const longNote =
      'Sin cebolla en una mitad. Salsa extra aparte. Llamar al llegar — entregar en la puerta trasera. El timbre no funciona, tocar fuerte.';
    render(
      <StatefulOrderCard
        view={makeView('pending', { notes: longNote })}
        onUpdated={vi.fn()}
      />
    );

    const noteSpan = screen.getByText(longNote);
    expect(noteSpan).toHaveClass('line-clamp-2');
    const expander = screen.getByRole('button', {
      name: 'Features.dashboard.orders.showFullNote',
    });
    expect(expander).toHaveAttribute('aria-expanded', 'false');
    await user.click(expander);
    expect(noteSpan).not.toHaveClass('line-clamp-2');
    expect(
      screen.getByRole('button', { name: 'Features.dashboard.orders.showLessNote' })
    ).toHaveAttribute('aria-expanded', 'true');
    await user.click(
      screen.getByRole('button', { name: 'Features.dashboard.orders.showLessNote' })
    );
    expect(noteSpan).toHaveClass('line-clamp-2');
  });

  it('renders blocker actions as outline pencil buttons, not transitions', () => {
    render(
      <StatefulOrderCard
        view={makeView('preparing', {
          orderType: 'delivery',
          deliveryFee: null,
          total: '20.00',
        })}
        onUpdated={vi.fn()}
      />
    );

    const blocker = screen.getByRole('button', {
      name: 'Features.dashboard.table.row.actions.addDeliveryFee',
    });
    expect(blocker).toHaveClass('border', 'border-border', 'bg-transparent', 'text-link');
    expect(blocker.querySelector('.lucide-pencil')).not.toBeNull();
    expect(blocker.querySelector('.lucide-arrow-right')).toBeNull();
  });

  it('offers Move back in the menu for in-flight orders only', async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    const { unmount } = render(
      <StatefulOrderCard
        view={makeView('ready')}
        onUpdated={onUpdated}
      />
    );

    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    await user.click(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.orders.moveBack' })
    );
    await waitFor(() => expect(updateStatus).toHaveBeenCalledWith('order-123456', 'preparing'));
    unmount();

    render(
      <StatefulOrderCard
        view={makeView('pending')}
        onUpdated={vi.fn()}
      />
    );
    await user.click(screen.getByRole('button', { name: /orderActionsFor/ }));
    expect(
      await screen.findByRole('menuitem', { name: 'Features.dashboard.table.row.viewDetails' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Features.dashboard.orders.moveBack' })
    ).not.toBeInTheDocument();
  });
});

describe('OrderCard list overflow alignment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localeState.current = 'en';
  });

  it('renders inline item pills with a plain baseline-aligned overflow label', () => {
    render(
      <StatefulOrderCard
        view={{
          ...makeView('preparing'),
          items: Array.from({ length: 5 }, (_, index) => ({
            id: index + 1,
            name: `Item ${index + 1}`,
            quantity: 1,
            unitPrice: '4.00',
            subtotal: '4.00',
          })),
        }}
        layout="list"
        onUpdated={vi.fn()}
      />
    );

    const pill = screen.getAllByText(/Item 2/)[1];
    expect(pill).toHaveClass('bg-muted/50', 'px-2', 'py-[0.14rem]');
    const overflow = screen.getAllByRole('button', {
      name: 'Features.dashboard.orders.moreItems:{"count":2}',
    })[1];
    expect(overflow).toHaveClass('inline-flex', 'px-2', 'py-[0.14rem]', 'text-sm', 'leading-[1.5]');
    expect(overflow).not.toHaveClass('bg-muted/50');
    expect(overflow.parentElement).toHaveClass('flex-wrap', 'items-baseline');
  });
});
