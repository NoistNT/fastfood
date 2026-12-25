import { ArrowRight, Bell, MoreHorizontal, Package, Pencil, Plus } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { formatMoney } from '@/lib/money';
import { PrimitiveOverlaysFixture } from '@/app/components-test/primitive-overlays';
import { FormPrimitivesPreview, PasswordFieldPreview } from '@/app/components-test/primitive-forms';
import { Avatar, AvatarFallback } from '@/modules/core/ui/avatar';
import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import { Calendar } from '@/modules/core/ui/calendar';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/modules/core/ui/card';
import { Checkbox } from '@/modules/core/ui/checkbox';
import { EnhancedInput } from '@/modules/core/ui/enhanced-input';
import { RequiredFieldIndicator } from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';
import { Select } from '@/modules/core/ui/select';
import { Skeleton } from '@/modules/core/ui/skeleton';
import { TableSkeleton } from '@/modules/core/ui/skeleton-components/table';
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
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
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

const CALENDAR_MONTH = new Date(2026, 0, 1);
const CALENDAR_DAY = new Date(2026, 0, 15);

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

  const locale = await getLocale();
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
          <p className="text-xs font-medium text-muted-foreground">{t('buttons.variants')}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button>{t('buttons.default')}</Button>
            <Button variant="destructive">{t('buttons.destructive')}</Button>
            <Button variant="destructive-soft">{t('buttons.destructiveSoft')}</Button>
            <Button variant="outline">{t('buttons.outline')}</Button>
            <Button variant="secondary">{t('buttons.secondary')}</Button>
            <Button
              variant="advance-blocker"
              size="card-action"
            >
              <Pencil aria-hidden="true" />
              {t('buttons.advanceBlocker')}
            </Button>
            <Button variant="ghost">{t('buttons.ghost')}</Button>
            <Button
              variant="sheet-item"
              className="w-auto"
            >
              {t('buttons.sheetItem')}
            </Button>
            <Button
              variant="avatar"
              size="icon"
              aria-label={t('buttons.avatar')}
            >
              {t('misc.avatarFallback')}
            </Button>
            <Button variant="link">{t('buttons.link')}</Button>
          </div>

          <p className="text-xs font-medium text-muted-foreground">{t('buttons.sizes')}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="default">
              <Plus aria-hidden="true" />
              {t('buttons.default')}
            </Button>
            <Button size="sm">{t('buttons.small')}</Button>
            <Button size="lg">{t('buttons.large')}</Button>
            <Button
              size="icon"
              variant="outline"
              aria-label={t('buttons.icon')}
            >
              <Plus aria-hidden="true" />
            </Button>
            <Button
              size="icon-sm"
              variant="outline"
              aria-label={t('buttons.iconSmall')}
            >
              <Plus aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon-compact"
              aria-label={t('buttons.compactMenu')}
            >
              <MoreHorizontal aria-hidden="true" />
            </Button>
            <Button
              variant="default"
              size="card-action"
            >
              {t('buttons.advance')}
              <ArrowRight aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="account"
              className="w-56"
            >
              {t('buttons.account')}
            </Button>
          </div>

          <p className="text-xs font-medium text-muted-foreground">{t('buttons.states')}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled>{t('buttons.disabled')}</Button>
            <Button
              variant="destructive"
              disabled
            >
              {t('buttons.disabledDestructive')}
            </Button>
            <Button
              variant="outline"
              disabled
            >
              {t('buttons.disabledOutline')}
            </Button>
            <Button
              variant="advance-blocker"
              size="card-action"
              disabled
            >
              <Pencil aria-hidden="true" />
              {t('buttons.disabledBlocker')}
            </Button>
            <Button
              variant="ghost"
              disabled
            >
              {t('buttons.disabledGhost')}
            </Button>
            <Button
              variant="link"
              disabled
            >
              {t('buttons.disabledLink')}
            </Button>
            <Button
              variant="destructive-soft"
              disabled
            >
              {t('buttons.disabledDestructiveSoft')}
            </Button>
            <Button
              variant="secondary"
              disabled
            >
              {t('buttons.disabledSecondary')}
            </Button>
            <Button
              variant="sheet-item"
              disabled
              className="w-auto"
            >
              {t('buttons.disabledSheetItem')}
            </Button>
            <Button
              variant="avatar"
              size="icon"
              disabled
              aria-label={t('buttons.disabledAvatar')}
            >
              {t('misc.avatarFallback')}
            </Button>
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
            <Badge variant="stone">{t('badges.stone')}</Badge>
            <Badge
              asChild
              variant="outline"
            >
              <a href="#badges">{t('badges.link')}</a>
            </Badge>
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
                <div className="space-y-2">
                  <Skeleton className="h-24 w-full rounded-md" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                >
                  {t('card.cancel')}
                </Button>
                <Button size="sm">{t('card.confirm')}</Button>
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
            <Label htmlFor="ct-email-disabled">{t('forms.disabledEmail')}</Label>
            <Input
              id="ct-email-disabled"
              disabled
              defaultValue={t('forms.emailPlaceholder')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-email-invalid">{t('forms.invalidEmail')}</Label>
            <Input
              id="ct-email-invalid"
              aria-invalid="true"
              aria-describedby="ct-email-invalid-error"
              defaultValue={t('forms.invalidEmailValue')}
            />
            <p
              id="ct-email-invalid-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {t('forms.invalidEmailMessage')}
            </p>
          </div>
          <EnhancedInput
            label={t('forms.enhancedInput')}
            placeholder={t('forms.enhancedPlaceholder')}
            helperText={t('forms.enhancedHelper')}
          />
          <EnhancedInput
            label={t('forms.enhancedError')}
            error={{ message: t('forms.enhancedErrorMessage'), type: 'custom' }}
          />
          <EnhancedInput
            label={t('forms.enhancedSuccess')}
            success
            defaultValue={t('forms.enhancedSuccessValue')}
            helperText={t('forms.enhancedSuccessHelper')}
          />
          <EnhancedInput
            label={t('forms.enhancedLoading')}
            loading
            defaultValue={t('forms.enhancedPlaceholder')}
          />
        </section>

        <section
          data-testid="forms-selection"
          className="max-w-sm space-y-6"
        >
          <h2 className="text-xl font-semibold">{t('sections.formSelection')}</h2>
          <div className="space-y-2">
            <Label htmlFor="ct-notes">{t('forms.notes')}</Label>
            <Textarea
              id="ct-notes"
              placeholder={t('forms.notesPlaceholder')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-notes-disabled">{t('forms.notesDisabled')}</Label>
            <Textarea
              id="ct-notes-disabled"
              disabled
              defaultValue={t('forms.notesPlaceholder')}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-notes-invalid">{t('forms.notesInvalid')}</Label>
            <Textarea
              id="ct-notes-invalid"
              aria-invalid="true"
              aria-describedby="ct-notes-invalid-error"
              defaultValue={t('forms.notesPlaceholder')}
            />
            <p
              id="ct-notes-invalid-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {t('forms.notesInvalidMessage')}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-select">{t('forms.select')}</Label>
            <Select
              id="ct-select"
              defaultValue="option-one"
            >
              <option value="option-one">{t('forms.optionOne')}</option>
              <option value="option-two">{t('forms.optionTwo')}</option>
              <option
                value="option-disabled"
                disabled
              >
                {t('forms.optionDisabled')}
              </option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-select-disabled">{t('forms.selectDisabled')}</Label>
            <Select
              id="ct-select-disabled"
              defaultValue="option-one"
              disabled
            >
              <option value="option-one">{t('forms.optionOne')}</option>
              <option value="option-two">{t('forms.optionTwo')}</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-select-invalid">{t('forms.selectInvalid')}</Label>
            <Select
              id="ct-select-invalid"
              defaultValue="option-one"
              aria-invalid="true"
              aria-describedby="ct-select-invalid-error"
            >
              <option value="option-one">{t('forms.optionOne')}</option>
              <option value="option-two">{t('forms.optionTwo')}</option>
            </Select>
            <p
              id="ct-select-invalid-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {t('forms.selectInvalidMessage')}
            </p>
          </div>
        </section>

        <section
          data-testid="forms-toggles"
          className="max-w-sm space-y-4"
        >
          <h2 className="text-xl font-semibold">{t('sections.formToggles')}</h2>
          <div className="flex items-center gap-2">
            <Checkbox id="ct-check" />
            <Label htmlFor="ct-check">{t('forms.checkboxOption')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="ct-check-checked"
              defaultChecked
            />
            <Label htmlFor="ct-check-checked">{t('forms.checkboxChecked')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="ct-check-disabled"
              defaultChecked
              disabled
            />
            <Label htmlFor="ct-check-disabled">{t('forms.checkboxDisabled')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="ct-check-indeterminate"
              defaultChecked="indeterminate"
            />
            <Label htmlFor="ct-check-indeterminate">{t('forms.checkboxIndeterminate')}</Label>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="ct-check-invalid"
                aria-invalid="true"
                aria-describedby="ct-check-invalid-error"
              />
              <Label htmlFor="ct-check-invalid">{t('forms.checkboxInvalid')}</Label>
            </div>
            <p
              id="ct-check-invalid-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {t('forms.checkboxInvalidMessage')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ct-switch" />
            <Label htmlFor="ct-switch">{t('forms.switchSetting')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="ct-switch-checked"
              defaultChecked
            />
            <Label htmlFor="ct-switch-checked">{t('forms.switchChecked')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="ct-switch-small"
              size="sm"
              defaultChecked
            />
            <Label htmlFor="ct-switch-small">{t('forms.switchSmall')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="ct-switch-disabled"
              disabled
            />
            <Label htmlFor="ct-switch-disabled">{t('forms.switchDisabled')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="ct-switch-checked-disabled"
              defaultChecked
              disabled
            />
            <Label htmlFor="ct-switch-checked-disabled">{t('forms.switchCheckedDisabled')}</Label>
          </div>
        </section>

        <section
          data-testid="forms-validation"
          className="max-w-sm space-y-6"
        >
          <h2 className="text-xl font-semibold">{t('sections.formValidation')}</h2>
          <FormPrimitivesPreview />
          <PasswordFieldPreview />
        </section>

        <section
          data-testid="data-display"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">{t('sections.dataDisplay')}</h2>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table>
                <TableCaption>{t('data.caption')}</TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('data.name')}</TableHead>
                    <TableHead>{t('data.status')}</TableHead>
                    <TableHead className="text-right">{t('data.total')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>{t('data.rowOne')}</TableCell>
                    <TableCell>
                      <OrderStatusBadge status={ORDER_STATUS.READY} />
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatMoney(24.5, { locale })}
                    </TableCell>
                  </TableRow>
                  <TableRow data-state="selected">
                    <TableCell>{t('data.rowTwo')}</TableCell>
                    <TableCell>
                      <OrderStatusBadge status={ORDER_STATUS.PENDING} />
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatMoney(12, { locale })}
                    </TableCell>
                  </TableRow>
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={2}>{t('data.total')}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatMoney(36.5, { locale })}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            <div className="w-fit rounded-md border bg-popover p-0 shadow-md">
              <Calendar
                mode="single"
                selected={CALENDAR_DAY}
                defaultMonth={CALENDAR_MONTH}
                disabled={{ dayOfWeek: [0] }}
              />
            </div>
            <div className="rounded-xl border bg-card p-4 lg:col-span-2">
              <TableSkeleton
                rows={3}
                columns={4}
              />
            </div>
          </div>
        </section>

        <PrimitiveOverlaysFixture />

        <section
          data-testid="misc"
          className="flex flex-wrap items-center gap-6"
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
