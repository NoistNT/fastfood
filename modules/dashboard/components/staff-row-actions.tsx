'use client';

import type { StaffRow } from '@/modules/staff/staff';
import type { StaffSetupLink } from '@/modules/dashboard/components/staff-setup-link-dialog';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link2, ShieldCheck, Truck, UserCheck, UserCog, UserX } from 'lucide-react';

import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
import { DirectoryRowActions } from '@/modules/core/components/data-table-row-actions';
import { mutateJson } from '@/modules/core/lib/api-client';
import {
  parseStaffMutationResult,
  parseStaffResetLinkResult,
} from '@/modules/dashboard/client-contracts';
import { toast } from '@/modules/core/hooks/use-toast';
import { StaffSetupLinkDialog } from '@/modules/dashboard/components/staff-setup-link-dialog';
import { getStaffRoleLabel } from '@/modules/dashboard/components/staff-role';

interface StaffRowActionsProps {
  staff: StaffRow;
  currentUserId: string;
}

export function StaffRowActions({ staff, currentUserId }: StaffRowActionsProps) {
  const t = useTranslations('Features.dashboard.staff');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [setupLink, setSetupLink] = useState<StaffSetupLink | null>(null);
  const [pendingRole, setPendingRole] = useState<'admin' | 'staff' | 'delivery' | null>(null);
  const [pendingStatus, setPendingStatus] = useState(false);

  const mutateStaffAction = (url: string, body: Record<string, unknown>) =>
    mutateJson(url, {
      json: body,
      parse: parseStaffMutationResult,
      fallbackErrorMessage: t('actionFailed'),
    });

  const requestSetupLink = () =>
    mutateJson(`/api/staff/${staff.id}/reset-link`, {
      json: {},
      parse: parseStaffResetLinkResult,
      fallbackErrorMessage: t('actionFailed'),
    });

  const runAction = async <T,>(
    action: () => Promise<T>,
    onSuccess?: (data: T) => void,
    { refresh = true }: { refresh?: boolean } = {}
  ): Promise<boolean> => {
    setBusy(true);
    try {
      const data = await action();
      onSuccess?.(data);
      if (refresh) router.refresh();
      return true;
    } catch (_error) {
      toast({ title: t('actionFailed'), variant: 'destructive' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const isSelf = staff.id === currentUserId;
  const isAdmin = staff.role === 'admin';
  const isStaff = staff.role === 'staff';
  const isDelivery = staff.role === 'delivery';
  const cannotChangeOwnAdminRole = isSelf && isAdmin;
  const roleLabel = (roleName: 'admin' | 'staff' | 'delivery') => getStaffRoleLabel(t, roleName);

  const confirmRoleChange = async (): Promise<boolean> => {
    if (!pendingRole) return false;
    const ok = await runAction(() =>
      mutateStaffAction(`/api/staff/${staff.id}/role`, { roleName: pendingRole })
    );
    if (ok) toast({ description: t('actionSuccess') });
    return ok;
  };

  const confirmStatusChange = async (): Promise<boolean> => {
    const ok = await runAction(() =>
      mutateStaffAction(`/api/staff/${staff.id}/status`, { active: !staff.active })
    );
    if (ok) toast({ description: t('actionSuccess') });
    return ok;
  };

  const actions = [
    ...(!isAdmin
      ? [
          {
            id: 'make-admin',
            label: t('makeAdmin'),
            icon: (
              <ShieldCheck
                className="size-4"
                aria-hidden="true"
              />
            ),
            onSelect: () => setPendingRole('admin'),
          },
        ]
      : []),
    ...(!isStaff
      ? [
          {
            id: 'make-staff',
            label: t('makeStaff'),
            icon: (
              <UserCog
                className="size-4"
                aria-hidden="true"
              />
            ),
            onSelect: () => setPendingRole('staff'),
            disabled: cannotChangeOwnAdminRole,
          },
        ]
      : []),
    ...(!isDelivery
      ? [
          {
            id: 'make-delivery',
            label: t('makeDelivery'),
            icon: (
              <Truck
                className="size-4"
                aria-hidden="true"
              />
            ),
            onSelect: () => setPendingRole('delivery'),
            disabled: cannotChangeOwnAdminRole,
          },
        ]
      : []),
    {
      id: 'send-setup-link',
      label: t('sendSetupLink'),
      icon: (
        <Link2
          className="size-4"
          aria-hidden="true"
        />
      ),
      disabled: !staff.active,
      onSelect: () => {
        // Creating a reset token does not change the roster; refreshing would
        // remount row cells and drop this dialog's local state.
        void runAction(
          requestSetupLink,
          (data) =>
            setSetupLink({
              staffName: staff.name,
              url: data.url,
              emailSent: data.emailSent,
            }),
          { refresh: false }
        );
      },
    },
    staff.active
      ? {
          id: 'deactivate',
          label: t('deactivate'),
          icon: (
            <UserX
              className="size-4"
              aria-hidden="true"
            />
          ),
          disabled: isSelf && staff.active,
          destructive: true,
          onSelect: () => setPendingStatus(true),
        }
      : {
          id: 'reactivate',
          label: t('reactivate'),
          icon: (
            <UserCheck
              className="size-4"
              aria-hidden="true"
            />
          ),
          onSelect: () => setPendingStatus(true),
        },
  ];

  return (
    <>
      <DirectoryRowActions
        label={t('actionsMenu', { name: staff.name })}
        actions={actions}
        busy={busy}
      />
      <StaffSetupLinkDialog
        setupLink={setupLink}
        onOpenChange={(open) => {
          if (!open) setSetupLink(null);
        }}
      />
      <ConfirmationDialog
        open={pendingRole !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRole(null);
        }}
        title={t('confirmRoleTitle')}
        description={t('confirmRoleDescription', {
          name: staff.name,
          role: pendingRole ? roleLabel(pendingRole) : '',
        })}
        onConfirm={confirmRoleChange}
        cancelText={t('form.cancel')}
        confirmText={t('confirm')}
        confirmVariant="default"
      />
      <ConfirmationDialog
        open={pendingStatus}
        onOpenChange={setPendingStatus}
        title={staff.active ? t('confirmDeactivateTitle') : t('confirmReactivateTitle')}
        description={
          staff.active
            ? t('confirmDeactivateDescription', { name: staff.name })
            : t('confirmReactivateDescription', { name: staff.name })
        }
        onConfirm={confirmStatusChange}
        cancelText={t('form.cancel')}
        confirmText={t('confirm')}
        confirmVariant={staff.active ? 'destructive' : 'default'}
      />
    </>
  );
}
