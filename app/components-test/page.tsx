import { Bell, MoreHorizontal, Package } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Avatar, AvatarFallback } from '@/modules/core/ui/avatar';
import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/modules/core/ui/card';
import { Checkbox } from '@/modules/core/ui/checkbox';
import { RequiredFieldIndicator } from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';
import { Select } from '@/modules/core/ui/select';
import { Skeleton } from '@/modules/core/ui/skeleton';
import {
  CustomerDetailSkeleton,
  CustomersPageSkeleton,
} from '@/modules/core/ui/skeleton-components/customers';
import { DashboardOverviewSkeleton } from '@/modules/core/ui/skeleton-components/dashboard';
import { DeliveryBoardSkeleton } from '@/modules/core/ui/skeleton-components/delivery';
import { InventoryPageSkeleton } from '@/modules/core/ui/skeleton-components/inventory';
import {
  OrderHistoryPageSkeleton,
  OrderIntakeSkeleton,
  OrdersBoardSkeleton,
} from '@/modules/core/ui/skeleton-components/orders';
import { ProductsPageSkeleton } from '@/modules/core/ui/skeleton-components/products';
import { ReportsPageSkeleton } from '@/modules/core/ui/skeleton-components/reports';
import { StaffPageSkeleton } from '@/modules/core/ui/skeleton-components/staff';
import { Switch } from '@/modules/core/ui/switch';
import { Textarea } from '@/modules/core/ui/textarea';
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import {
  OrderSourceBadge,
  OrderSourceMeta,
  OrderTypeBadge,
  OrderTypeMeta,
} from '@/modules/orders/components/order-meta-badges';
import {
  ORDER_SOURCE,
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
} from '@/modules/orders/types';

interface ComponentsTestPageProps {
  searchParams: Promise<{ fixture?: string }>;
}

export default async function ComponentsTestPage({ searchParams }: ComponentsTestPageProps) {
  const { fixture } = await searchParams;
  if (fixture === 'skeletons') {
    const t = await getTranslations('ComponentsTest.skeletons');
    const sections = [
      { title: t('sections.dashboardOverview'), component: <DashboardOverviewSkeleton /> },
      { title: t('sections.ordersBoard'), component: <OrdersBoardSkeleton /> },
      { title: t('sections.orderHistory'), component: <OrderHistoryPageSkeleton /> },
      { title: t('sections.deliveryBoard'), component: <DeliveryBoardSkeleton /> },
      { title: t('sections.newOrderIntake'), component: <OrderIntakeSkeleton /> },
      { title: t('sections.products'), component: <ProductsPageSkeleton /> },
      { title: t('sections.inventory'), component: <InventoryPageSkeleton /> },
      { title: t('sections.customers'), component: <CustomersPageSkeleton /> },
      { title: t('sections.customerDetail'), component: <CustomerDetailSkeleton /> },
      { title: t('sections.staff'), component: <StaffPageSkeleton /> },
      { title: t('sections.reports'), component: <ReportsPageSkeleton /> },
    ];

    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="min-h-full"
      >
        <div className="container mx-auto space-y-12 p-8">
          <h1 className="text-2xl font-bold">{t('title')}</h1>
          {sections.map(({ title, component }) => (
            <section
              key={title}
              className="space-y-4"
            >
              <h2 className="text-xl font-semibold">{title}</h2>
              {component}
            </section>
          ))}
        </div>
      </main>
    );
  }

  const t = await getTranslations('ComponentsTest');

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-full"
    >
      <div className="container mx-auto space-y-10 p-8">
        <h1 className="text-2xl font-bold">{t('title')}</h1>

        <section
          data-testid="button-variants"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">{t('sections.buttons')}</h2>
          <div className="flex flex-wrap gap-4">
            <Button>{t('buttons.default')}</Button>
            <Button variant="destructive">{t('buttons.destructive')}</Button>
            <Button variant="outline">{t('buttons.outline')}</Button>
            <Button variant="secondary">{t('buttons.secondary')}</Button>
            <Button
              variant="default"
              size="card-action"
            >
              {t('buttons.advance')}
            </Button>
            <Button
              variant="advance-blocker"
              size="card-action"
            >
              {t('buttons.advanceBlocker')}
            </Button>
            <Button
              variant="ghost"
              size="icon-compact"
              aria-label={t('buttons.compactMenu')}
            >
              <MoreHorizontal aria-hidden="true" />
            </Button>
            <Button variant="ghost">{t('buttons.ghost')}</Button>
            <Button variant="link">{t('buttons.link')}</Button>
            <Button disabled>{t('buttons.disabled')}</Button>
          </div>
        </section>

        <section
          data-testid="badges"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">{t('sections.badges')}</h2>
          <div className="flex flex-wrap gap-3">
            <Badge>{t('badges.default')}</Badge>
            <Badge variant="secondary">{t('badges.secondary')}</Badge>
            <Badge variant="destructive">{t('badges.destructive')}</Badge>
            <Badge variant="outline">{t('badges.outline')}</Badge>
            <Badge variant="success">{t('badges.success')}</Badge>
            <Badge variant="warning">{t('badges.warning')}</Badge>
            <Badge variant="stone">{t('badges.stone')}</Badge>
          </div>
        </section>

        <section
          data-testid="order-badges"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">{t('sections.orderBadges')}</h2>
          <div className="flex flex-wrap gap-2">
            {Object.values(ORDER_STATUS).map((status) => (
              <OrderStatusBadge
                key={status}
                status={status}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <PaymentStatusBadge
              status={PAYMENT_STATUS.UNPAID}
              method={null}
            />
            {Object.values(PAYMENT_METHOD).map((method) => (
              <PaymentStatusBadge
                key={`paid-${method}`}
                status={PAYMENT_STATUS.PAID}
                method={method}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.values(ORDER_SOURCE).map((source) => (
              <OrderSourceBadge
                key={source}
                source={source}
              />
            ))}
            {Object.values(ORDER_TYPE).map((orderType) => (
              <OrderTypeBadge
                key={orderType}
                orderType={orderType}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
            {Object.values(ORDER_SOURCE).map((source) => (
              <OrderSourceMeta
                key={source}
                source={source}
              />
            ))}
            {Object.values(ORDER_TYPE).map((orderType) => (
              <OrderTypeMeta
                key={orderType}
                orderType={orderType}
              />
            ))}
          </div>
        </section>

        <section
          data-testid="cards"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">{t('sections.card')}</h2>
          <div className="max-w-sm">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  {t('card.title')}
                </CardTitle>
                <CardDescription>{t('card.description')}</CardDescription>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-24 w-full rounded-lg" />
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button variant="ghost">{t('card.cancel')}</Button>
                <Button>{t('card.confirm')}</Button>
              </CardFooter>
            </Card>
          </div>
        </section>

        <section
          data-testid="forms"
          className="max-w-sm space-y-6"
        >
          <h2 className="text-xl font-semibold">{t('sections.forms')}</h2>
          <div className="space-y-2">
            <Label htmlFor="ct-email">{t('forms.email')}</Label>
            <Input
              id="ct-email"
              type="email"
              placeholder={t('forms.emailPlaceholder')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-required">
              {t('forms.requiredExample')}
              <RequiredFieldIndicator />
            </Label>
            <Input
              id="ct-required"
              placeholder={t('forms.emailPlaceholder')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-notes">{t('forms.notes')}</Label>
            <Textarea
              id="ct-notes"
              placeholder={t('forms.notesPlaceholder')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-select">{t('forms.select')}</Label>
            <Select
              id="ct-select"
              defaultValue="option-one"
            >
              <option value="option-one">{t('forms.optionOne')}</option>
              <option value="option-two">{t('forms.optionTwo')}</option>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="ct-check" />
            <Label htmlFor="ct-check">{t('forms.checkboxOption')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ct-switch" />
            <Label htmlFor="ct-switch">{t('forms.switchSetting')}</Label>
          </div>
        </section>

        <section
          data-testid="misc"
          className="flex items-center gap-6"
        >
          <h2 className="text-xl font-semibold">{t('sections.misc')}</h2>
          <Avatar>
            <AvatarFallback>{t('misc.avatarFallback')}</AvatarFallback>
          </Avatar>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('misc.notifications')}
          >
            <Bell className="h-5 w-5" />
          </Button>
        </section>
      </div>
    </main>
  );
}
