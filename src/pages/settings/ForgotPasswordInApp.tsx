import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail01Icon, SecurityCheckIcon, LockKeyIcon } from '@hugeicons/react';
import { AppShell } from '../../components/layout/AppShell';
import { MobileHeader } from '../../components/layout/MobileHeader';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { OtpInput } from '../../components/ui/OtpInput';
import { PasswordStrengthMeter } from '../../components/ui/PasswordStrengthMeter';
import { authService } from '../../api/authService';
import { getApiErrorMessage } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { isStrongPassword, PASSWORD_RULE_MESSAGE } from '../../utils/validation';
import { signOutToLogin } from '../../utils/signOutToLogin';

type Step = 'send' | 'code' | 'password';

const RESEND_SECONDS = 60;

/** "fo****1@gmail.com": enough to recognise, not enough to read over a shoulder. */
function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!domain) return email;
  if (name.length <= 2) return `${name[0] || ''}*@${domain}`;
  return `${name.slice(0, 2)}${'*'.repeat(Math.max(1, name.length - 3))}${name.slice(-1)}@${domain}`;
}

/**
 * Forgot password, from inside the app (Privacy & Security, or "Forgot your password?" on
 * Change Password). A 6-digit code goes to the account's own email to prove they own it; once
 * it checks out they set a new password, and every session (this one included) is signed out.
 *
 * The signed-out version at /auth/forgot-password asks for the email instead; a signed-in user
 * cannot reach it (AuthProvider sends them to Discover), hence this screen.
 */
export function ForgotPasswordInApp() {
  const navigate = useNavigate();
  const email = useAuthStore((s) => s.user?.email) || '';

  const [step, setStep] = useState<Step>('send');
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const sendCode = async () => {
    setError('');
    setBusy(true);
    try {
      await authService.forgotPassword(email);
      setCode(Array(6).fill(''));
      setStep('code');
      setResendIn(RESEND_SECONDS);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not send the code. Try again in a moment.'));
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const otp = code.join('');
    if (otp.length < 6) { setError('Enter the 6-digit code from your email'); return; }
    setError('');
    setBusy(true);
    try {
      await authService.verifyResetOTP(otp, email);
      setStep('password');
    } catch (err) {
      setError(getApiErrorMessage(err, 'That code is wrong or has expired'));
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwError = isStrongPassword(password) ? '' : PASSWORD_RULE_MESSAGE;
    const cfError = password === confirm ? '' : 'Passwords do not match';
    setError(pwError);
    setConfirmError(cfError);
    if (pwError || cfError) return;

    setBusy(true);
    try {
      await authService.resetPassword(email, code.join(''), password);
      signOutToLogin(navigate, 'Your password has been reset. Sign in with your new password.');
    } catch (err) {
      const message = getApiErrorMessage(err, 'Could not reset your password. Try again.');
      // An expired or used code can only be fixed by getting a new one.
      if (/code|otp|expired/i.test(message)) {
        setStep('code');
        setCode(Array(6).fill(''));
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    setError('');
    if (step === 'password') setStep('code');
    else if (step === 'code') setStep('send');
    else navigate(-1);
  };

  return (
    <AppShell hideTabBar>
      <div className="flex flex-col h-full bg-background">
        <MobileHeader title="Forgot Password" onBack={goBack} />

        <div className="flex-1 overflow-y-auto px-4 pt-5 pb-10 flex flex-col">

          {step === 'send' && (
            <div className="flex flex-col flex-1">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                <Mail01Icon size={26} />
              </div>
              <h2 className="text-xl font-black text-textPrimary mb-1">Verify it's you</h2>
              <p className="text-sm text-textSecondary leading-relaxed mb-5">
                We'll email a 6-digit code to the address on your account. Enter it on the next
                screen to set a new password.
              </p>
              <div className="rounded-2xl border border-border bg-surface px-4 py-3 mb-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-textTertiary">Send code to</p>
                <p className="text-[15px] font-semibold text-textPrimary break-all">{email ? maskEmail(email) : 'No email on your account'}</p>
              </div>
              {error && <p role="alert" className="text-sm text-error mt-2">{error}</p>}
              <Button
                fullWidth
                onClick={sendCode}
                disabled={busy || !email}
                className="mt-6 bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90"
              >
                {busy ? 'Sending code…' : 'Send code'}
              </Button>
            </div>
          )}

          {step === 'code' && (
            <form onSubmit={verifyCode} className="flex flex-col flex-1">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                <SecurityCheckIcon size={26} />
              </div>
              <h2 className="text-xl font-black text-textPrimary mb-1">Enter the code</h2>
              <p className="text-sm text-textSecondary leading-relaxed mb-5">
                We sent a 6-digit code to <span className="font-semibold text-textPrimary">{maskEmail(email)}</span>.
                Check your spam folder if it isn't there.
              </p>
              <OtpInput value={code} onChange={(v) => { setCode(v); if (error) setError(''); }} hasError={!!error} autoFocus />
              {error && <p role="alert" className="text-sm text-error mt-3">{error}</p>}

              <div className="mt-4 text-sm text-textSecondary">
                {resendIn > 0 ? (
                  <span>Resend code in 0:{String(resendIn).padStart(2, '0')}</span>
                ) : (
                  <button type="button" onClick={sendCode} disabled={busy} className="font-semibold text-primary">
                    Resend code
                  </button>
                )}
              </div>

              <Button
                type="submit"
                fullWidth
                disabled={busy || code.join('').length < 6}
                className="mt-8 bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90"
              >
                {busy ? 'Checking…' : 'Verify code'}
              </Button>
            </form>
          )}

          {step === 'password' && (
            <form onSubmit={savePassword} className="flex flex-col flex-1">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
                <LockKeyIcon size={26} />
              </div>
              <h2 className="text-xl font-black text-textPrimary mb-1">Set a new password</h2>
              <p className="text-sm text-textSecondary leading-relaxed mb-5">
                Code verified. Choose a new password. You'll be signed out everywhere and asked to
                sign in with it.
              </p>
              <div className="space-y-4">
                <Input
                  label="New password"
                  type="password"
                  name="new-password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower & number"
                  error={error}
                />
                <PasswordStrengthMeter password={password} className="mt-0" />
                <Input
                  label="Confirm new password"
                  type="password"
                  name="confirm-password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat your new password"
                  error={confirmError}
                />
              </div>
              <Button
                type="submit"
                fullWidth
                disabled={busy}
                className="mt-8 bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90"
              >
                {busy ? 'Saving…' : 'Save new password'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
