'use client';

import type { StaffRow } from '@/modules/staff/staff';
import type { StaffSetupLink } from '@/modules/dashboard/components/staff-setup-link-dialog';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2, MoreHorizontal } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { toastNotifications } from '@/lib/toast-notifications';
import { StaffSetupLinkDialog } from '@/modules/dashboard/components/staff-setup-link-dialog';

interface StaffRowActionsProps {
  staff: StaffRow;
  currentUserId: string;
}

export function StaffRowActions({ staff, currentUserId }: StaffRowActionsProps) {
  const t = useTranslations('Features.dashboard.staff');
  const router = useRouter();
  const { getToken } = useCSRFToken();
  const [busy, setBusy] = useState(false);
  const [setupLink, setSetupLink] = useState<StaffSetupLink | null>(null);

  const postJson = async (url: string, body: Record<string, unknown>) => {
    const csrfToken = await getToken();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error?.message ?? t('actionFailed'));
    }
    return result.data;
  };

  const runAction = async (
    action: () => Promise<unknown>,
    onSuccess?: (data: Record<string, unknown>) => void
  ) => {
    setBusy(true);
    try {
      const data = (await action()) as Record<string, unknown>;
      onSuccess?.(data);
      router.refresh();
    } catch (error) {
      toastNotifications.error.genericError(
        error instanceof Error ? error.message : t('actionFailed')
      );
    } finally {
      setBusy(false);
    }
  };

  const isSelf = staff.id === currentUserId;
  const isAdmin = staff.role === 'admin';
  const isStaff = staff.role === 'staff';
  const isDelivery = staff.role === 'delivery';
  const cannotChangeOwnAdminRole = isSelf && isAdmin;
  const changeRole = (roleName: 'admin' | 'staff' | 'delivery') => {
    void runAction(() => postJson(`/api/staff/${staff.id}/role`, { roleName }));
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('actionsMenu', { name: staff.name })}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <MoreHorizontal
                className="size-4"
                aria-hidden="true"
              />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!isAdmin && (
            <DropdownMenuItem onSelect={() => changeRole('admin')}>
              {t('makeAdmin')}
            </DropdownMenuItem>
          )}
          {!isStaff && (
            <DropdownMenuItem
              disabled={cannotChangeOwnAdminRole}
              onSelect={() => changeRole('staff')}
            >
              {t('makeStaff')}
            </DropdownMenuItem>
          )}
          {!isDelivery && (
            <DropdownMenuItem
              disabled={cannotChangeOwnAdminRole}
              onSelect={() => changeRole('delivery')}
            >
              {t('makeDelivery')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={isSelf && staff.active}
            onSelect={() => {
              void runAction(() =>
                postJson(`/api/staff/${staff.id}/status`, { active: !staff.active })
              );
            }}
          >
            {staff.active ? t('deactivate') : t('reactivate')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!staff.active}
            onSelect={() => {
              void runAction(
                () => postJson(`/api/staff/${staff.id}/reset-link`, {}),
                (data) =>
                  setSetupLink({
                    staffName: staff.name,
                    url: String(data.url ?? ''),
                    emailSent: Boolean(data.emailSent),
                  })
              );
            }}
          >
            {t('sendSetupLink')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <StaffSetupLinkDialog
        setupLink={setupLink}
        onOpenChange={(open) => {
          if (!open) setSetupLink(null);
        }}
      />
    </>
  );
}
