'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/modules/core/ui/button';
import { ConfirmationDialog } from '@/modules/core/ui/confirmation-dialog';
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
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/modules/core/ui/dropdown-menu';
import { Input } from '@/modules/core/ui/input';
import { Label } from '@/modules/core/ui/label';
import { PasswordRevealButton, usePasswordReveal } from '@/modules/core/ui/password-reveal';
import { Popover, PopoverContent, PopoverTrigger } from '@/modules/core/ui/popover';
import { ToastAction } from '@/modules/core/ui/toast';
import { toast } from '@/modules/core/hooks/use-toast';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/modules/core/ui/tooltip';
import { Sheet, SheetTrigger } from '@/modules/core/ui/utils-sheet';
import { SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/modules/core/ui/sheet';

export function PasswordFieldPreview() {
  const t = useTranslations('ComponentsTest.forms');
  const reveal = usePasswordReveal();

  return (
    <div className="space-y-2">
      <Label htmlFor="ct-password">{t('password')}</Label>
      <div className="flex items-center gap-2">
        <Input
          id="ct-password"
          type={reveal.inputType}
          defaultValue="counter-ticket"
        />
        <PasswordRevealButton
          visible={reveal.visible}
          onToggle={reveal.toggle}
          showLabel={t('showPassword')}
          hideLabel={t('hidePassword')}
        />
      </div>
    </div>
  );
}

export function PrimitiveOverlaysFixture() {
  const t = useTranslations('ComponentsTest.overlays');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div
      data-testid="overlays"
      className="space-y-4"
    >
      <h2 className="text-xl font-semibold">{t('title')}</h2>
      <div className="flex flex-wrap items-center gap-3">
        <Dialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        >
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDialogOpen(true)}
          >
            {t('openDialog')}
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('dialogTitle')}</DialogTitle>
              <DialogDescription>{t('dialogDescription')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialogOpen(false)}
              >
                {t('cancel')}
              </Button>
              <Button
                size="sm"
                onClick={() => setDialogOpen(false)}
              >
                {t('confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmationOpen(true)}
        >
          {t('openConfirmation')}
        </Button>
        <ConfirmationDialog
          open={confirmationOpen}
          onOpenChange={setConfirmationOpen}
          title={t('confirmationTitle')}
          description={t('confirmationDescription')}
          onConfirm={() => true}
          cancelText={t('cancel')}
          confirmText={t('confirmAction')}
        />

        <Sheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
        >
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="sm"
            >
              {t('openSheet')}
            </Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>{t('sheetTitle')}</SheetTitle>
              <SheetDescription>{t('sheetDescription')}</SheetDescription>
            </SheetHeader>
          </SheetContent>
        </Sheet>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
            >
              {t('openPopover')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start">
            <div className="space-y-1">
              <p className="text-sm font-semibold">{t('popoverTitle')}</p>
              <p className="text-xs text-muted-foreground">{t('popoverBody')}</p>
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
            >
              {t('openMenu')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-56"
          >
            <DropdownMenuLabel>{t('menuLabel')}</DropdownMenuLabel>
            <DropdownMenuItem>{t('menuItem')}</DropdownMenuItem>
            <DropdownMenuItem disabled>{t('menuDisabled')}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked
              onCheckedChange={() => undefined}
            >
              {t('menuCheckbox')}
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup defaultValue="one">
              <DropdownMenuRadioItem value="one">{t('menuRadioOne')}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="two">{t('menuRadioTwo')}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>{t('menuSub')}</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>{t('menuSubItem')}</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
            >
              {t('openTooltip')}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('tooltipText')}</TooltipContent>
        </Tooltip>

        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            toast({
              title: t('toastTitle'),
              description: t('toastDescription'),
              action: (
                <ToastAction
                  altText={t('undo')}
                  onClick={() => undefined}
                >
                  {t('undo')}
                </ToastAction>
              ),
            })
          }
        >
          {t('showToast')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            toast({
              variant: 'destructive',
              title: t('errorToastTitle'),
              description: t('errorToastDescription'),
            })
          }
        >
          {t('showErrorToast')}
        </Button>
      </div>
    </div>
  );
}
