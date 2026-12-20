'use client';

import type { FormHTMLAttributes, KeyboardEventHandler } from 'react';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useToast } from '@/modules/core/hooks/use-toast';
import {
  classifyAuthError,
  getAuthToastKeySet,
  type AuthErrorCopyScope,
  type AuthToastScope,
} from '@/modules/core/lib/auth-errors';

const AUTH_SUBMISSION_NAMESPACES: Record<AuthErrorCopyScope, string> = {
  login: 'Features.auth.login',
  forgotPassword: 'Features.auth.forgotPassword',
  resetPassword: 'Features.auth.resetPassword',
};

export interface UseAuthSubmissionOptions {
  /** Bind Ctrl/Cmd+Enter on the form (forgot/reset pages). */
  keyboardSubmit?: boolean;
  /** Additional precondition for the shortcut, such as a present reset token. */
  canSubmitShortcut?: boolean;
}

export interface AuthSubmissionFormProps {
  'onKeyDown': NonNullable<FormHTMLAttributes<HTMLFormElement>['onKeyDown']>;
  'aria-busy': true | undefined;
}

export interface UseAuthSubmissionResult {
  isSubmitting: boolean;
  /**
   * Runs an auth action with single-flight pending state. Forgot/reset
   * failures are classified and surfaced as localized destructive toasts;
   * login failures propagate so the auth context can drive the inline alert.
   */
  submit: (action: () => Promise<void>) => Promise<void>;
  /** Form wiring for pending announcements and the scoped Ctrl/Cmd+Enter shortcut. */
  formProps: AuthSubmissionFormProps;
}

/**
 * Shared auth form submission lifecycle: pending state, submit runner,
 * localized toast error mapping, aria-busy wiring, and the scoped
 * Ctrl/Cmd+Enter shortcut (never a document-wide form lookup).
 */
export function useAuthSubmission(
  scope: AuthErrorCopyScope,
  { keyboardSubmit = false, canSubmitShortcut = true }: UseAuthSubmissionOptions = {}
): UseAuthSubmissionResult {
  const { toast } = useToast();
  const t = useTranslations(AUTH_SUBMISSION_NAMESPACES[scope]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pendingRef = useRef(false);
  const toastScope: AuthToastScope | null = scope === 'login' ? null : scope;

  const submit = useCallback(
    async (action: () => Promise<void>): Promise<void> => {
      if (pendingRef.current) return;
      pendingRef.current = true;
      setIsSubmitting(true);
      try {
        await action();
      } catch (error) {
        if (!toastScope) throw error;
        const { titleKey, descriptionKey } = getAuthToastKeySet(
          toastScope,
          classifyAuthError(error)
        );
        toast({
          title: t(titleKey),
          description: t(descriptionKey),
          variant: 'destructive',
        });
      } finally {
        pendingRef.current = false;
        setIsSubmitting(false);
      }
    },
    [t, toast, toastScope]
  );

  const handleKeyDown: KeyboardEventHandler<HTMLFormElement> = useCallback(
    (event) => {
      if (!keyboardSubmit) return;
      if (!((event.ctrlKey || event.metaKey) && event.key === 'Enter')) return;
      if (!canSubmitShortcut || isSubmitting || pendingRef.current) return;
      event.preventDefault();
      event.currentTarget.requestSubmit();
    },
    [canSubmitShortcut, isSubmitting, keyboardSubmit]
  );

  const formProps = useMemo<AuthSubmissionFormProps>(
    () => ({
      'onKeyDown': handleKeyDown,
      'aria-busy': isSubmitting || undefined,
    }),
    [handleKeyDown, isSubmitting]
  );

  return { isSubmitting, submit, formProps };
}
