import { Bell, Package } from 'lucide-react';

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
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';
import { Select } from '@/modules/core/ui/select';
import { Textarea } from '@/modules/core/ui/textarea';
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
import { OrderStatusBadge } from '@/modules/orders/components/order-status-badge';
import { PaymentStatusBadge } from '@/modules/orders/components/payment-status-badge';
import { OrderSourceBadge, OrderTypeBadge } from '@/modules/orders/components/order-meta-badges';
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

function SkeletonFixture() {
  const sections = [
    { title: 'Dashboard overview', component: <DashboardOverviewSkeleton /> },
    { title: 'Orders board', component: <OrdersBoardSkeleton /> },
    { title: 'Order history', component: <OrderHistoryPageSkeleton /> },
    { title: 'Delivery board', component: <DeliveryBoardSkeleton /> },
    { title: 'New order intake', component: <OrderIntakeSkeleton /> },
    { title: 'Products', component: <ProductsPageSkeleton /> },
    { title: 'Inventory', component: <InventoryPageSkeleton /> },
    { title: 'Customers', component: <CustomersPageSkeleton /> },
    { title: 'Customer detail', component: <CustomerDetailSkeleton /> },
    { title: 'Staff', component: <StaffPageSkeleton /> },
    { title: 'Reports', component: <ReportsPageSkeleton /> },
  ];

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-full"
    >
      <div className="container mx-auto space-y-12 p-8">
        <h1 className="text-2xl font-bold">Loading skeletons fixture</h1>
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

export default async function ComponentsTestPage({ searchParams }: ComponentsTestPageProps) {
  const { fixture } = await searchParams;
  if (fixture === 'skeletons') {
    return <SkeletonFixture />;
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-full"
    >
      <div className="container mx-auto space-y-10 p-8">
        <h1 className="text-2xl font-bold">Component Visual Test Page</h1>

        <section
          data-testid="button-variants"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">Buttons</h2>
          <div className="flex flex-wrap gap-4">
            <Button>Default</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
            <Button disabled>Disabled</Button>
          </div>
        </section>

        <section
          data-testid="badges"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">Status badges</h2>
          <div className="flex flex-wrap gap-3">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="info">Info</Badge>
          </div>
        </section>

        <section
          data-testid="order-badges"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">Order badges</h2>
          <div className="flex flex-wrap gap-2">
            {Object.values(ORDER_STATUS).map((status) => (
              <OrderStatusBadge
                key={status}
                status={status}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.values(PAYMENT_STATUS).map((status) =>
              Object.values(PAYMENT_METHOD).map((method) => (
                <PaymentStatusBadge
                  key={`${status}-${method}`}
                  status={status}
                  method={method}
                />
              ))
            )}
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
        </section>

        <section
          data-testid="cards"
          className="space-y-4"
        >
          <h2 className="text-xl font-semibold">Card</h2>
          <div className="max-w-sm">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Card title
                </CardTitle>
                <CardDescription>Card description supporting text.</CardDescription>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-24 w-full rounded-lg" />
              </CardContent>
              <CardFooter className="justify-end gap-2">
                <Button variant="ghost">Cancel</Button>
                <Button>Confirm</Button>
              </CardFooter>
            </Card>
          </div>
        </section>

        <section
          data-testid="forms"
          className="max-w-sm space-y-6"
        >
          <h2 className="text-xl font-semibold">Form controls</h2>
          <div className="space-y-2">
            <Label htmlFor="ct-email">Email</Label>
            <Input
              id="ct-email"
              type="email"
              placeholder="name@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-notes">Notes</Label>
            <Textarea
              id="ct-notes"
              placeholder="Order notes"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ct-select">Select</Label>
            <Select
              id="ct-select"
              defaultValue="option-one"
            >
              <option value="option-one">Option one</option>
              <option value="option-two">Option two</option>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="ct-check" />
            <Label htmlFor="ct-check">Checkbox option</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ct-switch" />
            <Label htmlFor="ct-switch">Switch setting</Label>
          </div>
        </section>

        <section
          data-testid="misc"
          className="flex items-center gap-6"
        >
          <h2 className="text-xl font-semibold">Misc</h2>
          <Avatar>
            <AvatarFallback>FF</AvatarFallback>
          </Avatar>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
          </Button>
        </section>
      </div>
    </main>
  );
}
