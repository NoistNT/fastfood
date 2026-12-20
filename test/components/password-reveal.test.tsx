import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PasswordRevealButton, usePasswordReveal } from '@/modules/core/ui/password-reveal';

function RevealHarness({ disabled = false }: { disabled?: boolean }) {
  const reveal = usePasswordReveal();
  return (
    <>
      <input
        aria-label="Password"
        type={reveal.inputType}
      />
      <PasswordRevealButton
        visible={reveal.visible}
        onToggle={reveal.toggle}
        showLabel="Show password"
        hideLabel="Hide password"
        disabled={disabled}
        className="custom-class"
      />
    </>
  );
}

describe('PasswordReveal', () => {
  it('shares the masked-by-default visibility state, pressed ARIA, and labels', () => {
    render(<RevealHarness />);

    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');

    const showButton = screen.getByRole('button', { name: 'Show password' });
    expect(showButton).toHaveAttribute('type', 'button');
    expect(showButton).toHaveAttribute('aria-pressed', 'false');
    expect(showButton).toHaveClass('custom-class');

    fireEvent.click(showButton);
    expect(password).toHaveAttribute('type', 'text');
    const hideButton = screen.getByRole('button', { name: 'Hide password' });
    expect(hideButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(hideButton);
    expect(password).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('disables toggling while pending', () => {
    render(<RevealHarness disabled />);

    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle).toBeDisabled();
    fireEvent.click(toggle);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });
});
