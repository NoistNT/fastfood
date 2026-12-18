'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Menu as MenuIcon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Sandwich,
  UserCog,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/modules/core/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/modules/core/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/modules/core/ui/tooltip';
import { UserMenu } from '@/modules/core/components/user-menu';
import { useAuth } from '@/modules/auth/context/auth-context';
import { hasAdminRole } from '@/lib/auth/roles';
import { cn } from '@/lib/utils';

const SIDEBAR_COLLAPSED_KEY = 'fastfood.sidebar.collapsed';
const sidebarListeners = new Set<() => void>();

function subscribeToSidebarPreference(callback: () => void) {
  sidebarListeners.add(callback);
  window.addEventListener('storage', callback);
  return () => {
    sidebarListeners.delete(callback);
    window.removeEventListener('storage', callback);
  };
}

function getSidebarCollapsedSnapshot() {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function getSidebarCollapsedServerSnapshot() {
  return false;
}

function setSidebarCollapsedPreference(collapsed: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
  } catch {
    // Keep the in-memory preference when storage is unavailable.
  }
  sidebarListeners.forEach((listener) => listener());
}

const navigation = [
  { labelKey: 'dashboard', href: '/dashboard', icon: LayoutDashboard },
  { labelKey: 'orders', href: '/dashboard/orders', icon: ClipboardList },
  { labelKey: 'customers', href: '/dashboard/customers', icon: Users, adminOnly: true },
  { labelKey: 'staff', href: '/dashboard/staff', icon: UserCog, adminOnly: true },
  { labelKey: 'products', href: '/dashboard/products', icon: Sandwich },
  { labelKey: 'inventory', href: '/dashboard/inventory', icon: Package },
  { labelKey: 'reports', href: '/dashboard/reports', icon: BarChart3, adminOnly: true },
] as const;

interface SidebarContentProps {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

function SidebarContent({ onNavigate, collapsed = false, onToggleCollapse }: SidebarContentProps) {
  const pathname = usePathname();
  const tNav = useTranslations('Components.sidebar');
  const { user } = useAuth();
  const isAdmin = hasAdminRole(user?.roles);
  const visibleNavigation = navigation.filter((item) => isAdmin || !('adminOnly' in item));

  const isActive = (href: string) =>
    href === '/dashboard'
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full flex-col">
      <Link
        href="/dashboard"
        onClick={onNavigate}
        aria-label={tNav('home')}
        className="flex items-center gap-3 px-1.5 pb-6 pt-1"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <UtensilsCrossed
            className="size-4"
            aria-hidden="true"
          />
        </span>
        {!collapsed && (
          <span className="flex flex-col whitespace-nowrap leading-tight">
            <span className="text-sm font-semibold tracking-tight">{tNav('brand')}</span>
            <span className="text-[11px] text-muted-foreground">{tNav('brandSubtitle')}</span>
          </span>
        )}
      </Link>

      <nav
        className="flex flex-1 flex-col gap-1"
        aria-label={tNav('navigation')}
      >
        {visibleNavigation.map((item) => {
          const active = isActive(item.href);
          const label = tNav(item.labelKey);
          const link = (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              aria-label={collapsed ? label : undefined}
              className={cn(
                'flex min-h-9 items-center gap-3 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <item.icon
                className="size-4 shrink-0"
                aria-hidden="true"
              />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );

          if (!collapsed) return link;

          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      {onToggleCollapse && (
        <div className={cn('mt-3 flex border-t pt-3', collapsed ? 'pl-2' : 'pl-1')}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onToggleCollapse}
                  aria-label={tNav('expandSidebar')}
                  aria-controls="dashboard-sidebar"
                  aria-expanded="false"
                >
                  <PanelLeftOpen
                    className="size-4"
                    aria-hidden="true"
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">{tNav('expandSidebar')}</TooltipContent>
            </Tooltip>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onToggleCollapse}
              aria-label={tNav('collapseSidebar')}
              aria-controls="dashboard-sidebar"
              aria-expanded="true"
            >
              <PanelLeftClose
                className="size-4"
                aria-hidden="true"
              />
              {tNav('collapseSidebar')}
            </Button>
          )}
        </div>
      )}

      <div className="mt-4 border-t pt-4">
        {user && (
          <div className={cn(collapsed && 'flex justify-center py-2.5')}>
            <UserMenu
              variant={collapsed ? 'icon' : 'sidebar'}
              user={{
                id: user.id,
                name: user.name,
                email: user.email,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default function DashboardSidebar() {
  const [open, setOpen] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarCollapsedSnapshot,
    getSidebarCollapsedServerSnapshot
  );
  const tNav = useTranslations('Components.sidebar');

  const toggleCollapsed = () => {
    setSidebarCollapsedPreference(!collapsed);
  };

  return (
    <>
      {/* Mobile trigger */}
      <Sheet
        open={open}
        onOpenChange={setOpen}
      >
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="fixed left-5 top-5 z-40 bg-card md:hidden"
            aria-label={tNav('toggle')}
          >
            <MenuIcon
              className="h-5 w-5"
              aria-hidden="true"
            />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-64 bg-card p-4"
        >
          <SheetTitle className="sr-only">{tNav('brand')}</SheetTitle>
          <SidebarContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Desktop sidebar */}
      <aside
        id="dashboard-sidebar"
        data-collapsed={collapsed ? 'true' : 'false'}
        className={cn(
          'hidden shrink-0 overflow-hidden border-r bg-card p-2 transition-[width] duration-200 ease-out md:flex md:flex-col',
          collapsed ? 'w-16' : 'w-56'
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
        />
      </aside>
    </>
  );
}
