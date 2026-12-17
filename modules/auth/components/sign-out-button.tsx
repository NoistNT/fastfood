'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Loader2, LogOut } from 'lucide-react';

import { useAuth } from '@/modules/auth/context/auth-context';
import { Button } from '@/modules/core/ui/button';

interface SignOutButtonProps {
  variant?: 'default' | 'outline';
}

export function SignOutButton({ variant = 'outline' }: SignOutButtonProps) {
  const t = useTranslations('Components.errors.forbidden');
  const { logout } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      onClick={() => void handleSignOut()}
      disabled={isSigningOut}
    >
      {isSigningOut ? (
        <Loader2
          className="animate-spin"
          aria-hidden="true"
        />
      ) : (
        <LogOut aria-hidden="true" />
      )}
      {isSigningOut ? t('signingOut') : t('signOut')}
    </Button>
  );
}
