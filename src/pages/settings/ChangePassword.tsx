import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LockKeyIcon } from '@hugeicons/react';
import { AppShell } from '../../components/layout/AppShell';
import { MobileHeader } from '../../components/layout/MobileHeader';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { PasswordStrengthMeter } from '../../components/ui/PasswordStrengthMeter';
import { authService } from '../../api/authService';
import { ERROR_CODE, getApiError } from '../../api/client';
import { isStrongPassword, PASSWORD_RULE_MESSAGE } from '../../utils/validation';
import { signOutToLogin } from '../../utils/signOutToLogin';

type Errors = { current?: string; next?: string; confirm?: string; general?: string };

/**
 * Change password while signed in: the current password proves it is them, then a new one
 * twice. On success the server signs the account out everywhere, so this device goes to the
 * sign-in page too.
 */
export function ChangePassword() {
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Errors = {};
    if (!current) found.current = 'Enter your current password';
    if (!isStrongPassword(next)) found.next = PASSWORD_RULE_MESSAGE;
    else if (next === current) found.next = 'Choose a password different from your current one';
    if (next !== confirm) found.confirm = 'Passwords do not match';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await authService.changePassword(current, next);
      signOutToLogin(navigate, 'Your password has been changed. Sign in with your new password.');
    } catch (err) {
      const apiError = getApiError(err, 'Could not change your password. Try again.');
      if (apiError.code === ERROR_CODE.INVALID_PASSWORD || /current password/i.test(apiError.message)) {
        // Wrong current password, or a Google account that has never had one.
        setErrors({ current: apiError.message });
      } else {
        setErrors({ general: apiError.message });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell hideTabBar>
      <div className="flex flex-col h-full bg-background">
        <MobileHeader title="Change Password" onBack={() => navigate(-1)} />

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 pt-6 pb-10 flex flex-col">
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface px-4 py-3 mb-6">
            <div className="w-9 h-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <LockKeyIcon size={18} />
            </div>
            <p className="text-sm leading-snug text-textSecondary">
              Enter your current password, then choose a new one. You'll be signed out on all your
              devices and asked to sign in again.
            </p>
          </div>

          <div className="space-y-4">
            <Input
              label="Current password"
              type="password"
              name="current-password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              placeholder="Your current password"
              error={errors.current}
            />
            <div className="flex justify-end -mt-2">
              <button
                type="button"
                onClick={() => navigate('/settings/forgot-password')}
                className="text-sm font-semibold text-primary"
              >
                Forgot your password?
              </button>
            </div>

            <Input
              label="New password"
              type="password"
              name="new-password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              placeholder="8+ chars, upper, lower & number"
              error={errors.next}
            />
            <PasswordStrengthMeter password={next} className="mt-0" />

            <Input
              label="Confirm new password"
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat your new password"
              error={errors.confirm}
            />
          </div>

          {errors.general && (
            <p role="alert" className="mt-4 rounded-xl bg-[#FFF5F5] px-4 py-3 text-sm text-error">{errors.general}</p>
          )}

          <Button
            type="submit"
            fullWidth
            disabled={saving}
            className="mt-8 bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90"
          >
            {saving ? 'Changing password…' : 'Change password'}
          </Button>
        </form>
      </div>
    </AppShell>
  );
}
