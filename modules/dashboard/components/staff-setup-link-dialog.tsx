'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Copy } from 'lucide-react';

import { Button } from '@/modules/core/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/modules/core/ui/dialog';
import { Input } from '@/modules/core/ui/input';

export interface StaffSetupLink {
  staffName: string;
  url: string;
  emailSent: boolean;
}

interface StaffSetupLinkDialogProps {
  setupLink: StaffSetupLink | null;
  onOpenChange: (open: boolean) => void;
}

export function StaffSetupLinkDialog({ setupLink, onOpenChange }: StaffSetupLinkDialogProps) {
  const t = useTranslations('Features.dashboard.staff');
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    if (!setupLink) return;
    try {
      await navigator.clipboard.writeText(setupLink.url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Dialog
      open={!!setupLink}
      onOpenChange={(open) => {
        if (!open) setCopied(false);
        onOpenChange(open);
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
              setCopied(false);
              onOpenChange(false);
            }}
          >
            {t('setup.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
