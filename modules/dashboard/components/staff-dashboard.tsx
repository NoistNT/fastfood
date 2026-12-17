'use client';

import type { StaffRow } from '@/modules/staff/staff';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Copy, Loader2, MoreHorizontal, Plus } from 'lucide-react';

import { USER_ROLES } from '@/types/auth';
import { formatDate } from '@/lib/dates';
import { toastNotifications } from '@/lib/toast-notifications';
import { Badge } from '@/modules/core/ui/badge';
import { Button } from '@/modules/core/ui/button';
import { Card, CardContent } from '@/modules/core/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/modules/core/ui/form';
import { Input } from '@/modules/core/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/modules/core/ui/table';
import { useCSRFToken } from '@/modules/core/hooks/use-csrf-token';
import { UserRoleBadge } from '@/modules/dashboard/components/user-role-badge';

interface StaffDashboardProps {
  initialStaff: StaffRow[];
  currentUserId: string;
}

interface SetupLinkState {
  staffName: string;
  url: string;
  emailSent: boolean;
}

type StaffFormValues = {
  name: string;
  email: string;
  roleName: 'admin' | 'staff';
};

export function StaffDashboard({ initialStaff, currentUserId }: StaffDashboardProps) {
  const t = useTranslations('Features.dashboard.staff');
  const locale = useLocale();
  const router = useRouter();
  const { getToken } = useCSRFToken();
  const [addOpen, setAddOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [setupLink, setSetupLink] = useState<SetupLinkState | null>(null);
  const [copied, setCopied] = useState(false);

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
    staff: StaffRow,
    action: () => Promise<unknown>,
    onSuccess?: (data: Record<string, unknown>) => void
  ) => {
    setBusyId(staff.id);
    try {
      const data = (await action()) as Record<string, unknown>;
      onSuccess?.(data);
      router.refresh();
    } catch (error) {
      toastNotifications.error.genericError(
        error instanceof Error ? error.message : t('actionFailed')
      );
    } finally {
      setBusyId(null);
    }
  };

  const changeRole = (staff: StaffRow) => {
    const nextRole = staff.role === 'admin' ? 'staff' : 'admin';
    void runAction(staff, () => postJson(`/api/staff/${staff.id}/role`, { roleName: nextRole }));
  };

  const toggleActive = (staff: StaffRow) => {
    void runAction(staff, () =>
      postJson(`/api/staff/${staff.id}/status`, { active: !staff.active })
    );
  };

  const sendSetupLink = (staff: StaffRow) => {
    void runAction(
      staff,
      () => postJson(`/api/staff/${staff.id}/reset-link`, {}),
      (data) =>
        setSetupLink({
          staffName: staff.name,
          url: String(data.url ?? ''),
          emailSent: Boolean(data.emailSent),
        })
    );
  };

  const copyLink = async () => {
    if (!setupLink) return;
    try {
      await navigator.clipboard.writeText(setupLink.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const renderActions = (staff: StaffRow) => {
    const isSelf = staff.id === currentUserId;
    const isAdmin = staff.role === 'admin';
    const busy = busyId === staff.id;
    return (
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
          <DropdownMenuItem
            disabled={isSelf && isAdmin}
            onSelect={() => changeRole(staff)}
          >
            {isAdmin ? t('makeStaff') : t('makeAdmin')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={isSelf && staff.active}
            onSelect={() => toggleActive(staff)}
          >
            {staff.active ? t('deactivate') : t('reactivate')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!staff.active}
            onSelect={() => sendSetupLink(staff)}
          >
            {t('sendSetupLink')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const roleBadge = (role: string | null) => {
    if (role === USER_ROLES.ADMIN || role === USER_ROLES.STAFF) {
      return <UserRoleBadge role={role} />;
    }
    return <span className="text-sm text-muted-foreground">—</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('description')}</p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus
            className="size-4"
            aria-hidden="true"
          />
          {t('addStaff')}
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('columns.name')}</TableHead>
                  <TableHead>{t('columns.email')}</TableHead>
                  <TableHead>{t('columns.role')}</TableHead>
                  <TableHead>{t('columns.active')}</TableHead>
                  <TableHead>{t('columns.lastLogin')}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {initialStaff.map((staff) => (
                  <TableRow key={staff.id}>
                    <TableCell className="font-medium">{staff.name}</TableCell>
                    <TableCell>{staff.email ?? '—'}</TableCell>
                    <TableCell>{roleBadge(staff.role)}</TableCell>
                    <TableCell>
                      <Badge variant={staff.active ? 'success' : 'secondary'}>
                        {staff.active ? t('active') : t('inactive')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {staff.lastLoginAt
                        ? formatDate(new Date(staff.lastLoginAt), { locale })
                        : t('never')}
                    </TableCell>
                    <TableCell className="text-right">{renderActions(staff)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="divide-y md:hidden">
            {initialStaff.map((staff) => (
              <li
                key={staff.id}
                className="p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{staff.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{staff.email}</p>
                  </div>
                  {renderActions(staff)}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {roleBadge(staff.role)}
                  <Badge variant={staff.active ? 'success' : 'secondary'}>
                    {staff.active ? t('active') : t('inactive')}
                  </Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t('columns.lastLogin')}:{' '}
                  {staff.lastLoginAt
                    ? formatDate(new Date(staff.lastLoginAt), { locale })
                    : t('never')}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <StaffFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onCreated={(state) => {
          setAddOpen(false);
          setSetupLink(state);
          router.refresh();
        }}
      />

      <Dialog
        open={!!setupLink}
        onOpenChange={(open) => {
          if (!open) {
            setSetupLink(null);
            setCopied(false);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('setup.title')}</DialogTitle>
            <DialogDescription>
              {t('setup.description', { name: setupLink?.staffName ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {setupLink?.emailSent && <p className="text-sm text-success">{t('setup.emailSent')}</p>}
            <Input
              readOnly
              value={setupLink?.url ?? ''}
              aria-label={t('setup.linkLabel')}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void copyLink()}
            >
              <Copy
                className="size-4"
                aria-hidden="true"
              />
              {copied ? t('setup.copied') : t('setup.copy')}
            </Button>
          </div>
          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setSetupLink(null);
                setCopied(false);
              }}
            >
              {t('setup.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StaffFormDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (state: SetupLinkState) => void;
}) {
  const t = useTranslations('Features.dashboard.staff');
  const { getToken } = useCSRFToken();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const staffFormSchema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('form.nameRequired')),
        email: z.email(t('form.emailInvalid')),
        roleName: z.enum(['admin', 'staff']),
      }),
    [t]
  );

  const form = useForm<StaffFormValues>({
    resolver: zodResolver(staffFormSchema),
    defaultValues: { name: '', email: '', roleName: 'staff' },
  });

  const roleOptions = useMemo(
    () => [
      { value: 'staff' as const, label: t('form.roleStaff') },
      { value: 'admin' as const, label: t('form.roleAdmin') },
    ],
    [t]
  );

  const handleOpenChange = (next: boolean) => {
    if (!next && isSaving) return;
    if (!next) {
      setError(null);
      form.reset();
    }
    onOpenChange(next);
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    setIsSaving(true);
    setError(null);
    try {
      const csrfToken = await getToken();
      const response = await fetch('/api/staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error?.message ?? t('form.saveFailed'));
      }
      const createdName = result.data?.staff?.name ?? values.name;
      const state: SetupLinkState = {
        staffName: createdName,
        url: String(result.data?.setupUrl ?? ''),
        emailSent: Boolean(result.data?.emailSent),
      };
      form.reset();
      onCreated(state);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t('form.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('form.title')}</DialogTitle>
          <DialogDescription>{t('form.description')}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="staff-name">{t('form.name')}</FormLabel>
                  <FormControl>
                    <Input
                      id="staff-name"
                      placeholder={t('form.namePlaceholder')}
                      autoComplete="name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="staff-email">{t('form.email')}</FormLabel>
                  <FormControl>
                    <Input
                      id="staff-email"
                      type="email"
                      placeholder={t('form.emailPlaceholder')}
                      autoComplete="email"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="roleName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="staff-role">{t('form.role')}</FormLabel>
                  <FormControl>
                    <select
                      id="staff-role"
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {roleOptions.map((option) => (
                        <option
                          key={option.value}
                          value={option.value}
                        >
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {error && (
              <p
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSaving}
              >
                {t('form.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
              >
                {isSaving && <Loader2 className="size-4 animate-spin" />}
                {isSaving ? t('form.saving') : t('form.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
