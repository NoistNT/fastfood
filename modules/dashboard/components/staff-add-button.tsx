'use client';

import type { StaffSetupLink } from '@/modules/dashboard/components/staff-setup-link-dialog';
import type { ButtonProps } from '@/modules/core/ui/utils-button';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import { StaffSetupLinkDialog } from '@/modules/dashboard/components/staff-setup-link-dialog';

const StaffFormDialog = dynamic(
  () =>
    import('@/modules/dashboard/components/staff-form-dialog').then((mod) => mod.StaffFormDialog),
  { ssr: false }
);

export function StaffAddButton({ variant }: { variant?: ButtonProps['variant'] }) {
  const t = useTranslations('Features.dashboard.staff');
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [setupLink, setSetupLink] = useState<StaffSetupLink | null>(null);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        onClick={() => setAddOpen(true)}
      >
        <Plus
          className="size-4"
          aria-hidden="true"
        />
        {t('addStaff')}
      </Button>
      {addOpen && (
        <StaffFormDialog
          open={addOpen}
          onOpenChange={setAddOpen}
          onCreated={(state) => {
            setAddOpen(false);
            setSetupLink(state);
            router.refresh();
          }}
        />
      )}
      <StaffSetupLinkDialog
        setupLink={setupLink}
        onOpenChange={(open) => {
          if (!open) setSetupLink(null);
        }}
      />
    </>
  );
}
