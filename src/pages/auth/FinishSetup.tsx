import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { ArrowDown01Icon, CheckmarkCircle02Icon, Mortarboard02Icon, UserIcon } from '@hugeicons/react';
import { AppShell } from '../../components/layout/AppShell';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { authService } from '../../api/authService';
import { getApiError } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { takeReturnTo } from '../../utils/returnTo';
import { SCHOOLS } from './SchoolSelection';

/** Set by the sign-up screen before Google, so this screen starts with what they picked. */
export const SETUP_PREFILL_KEY = '@setup_prefill';

type Role = 'student' | 'individual';
type Field = 'role' | 'university' | 'phone' | 'acceptedTerms';

const OTHER = '__other__';
const NAMED_SCHOOLS = SCHOOLS.filter((s) => !/^other/i.test(s.name));

const ROLE_OPTIONS: { id: Role; title: string; subtitle: string; Icon: typeof UserIcon }[] = [
  { id: 'student', title: 'Student', subtitle: 'Places near campus, roommates and school filters', Icon: Mortarboard02Icon },
  { id: 'individual', title: 'Not a student', subtitle: 'A regular tenant, no school filters', Icon: UserIcon },
];

function readPrefill(): { role?: Role; school?: string } {
  try {
    const raw = sessionStorage.getItem(SETUP_PREFILL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Finish setting up, once, after signing up with Google.
 *
 * Google gives us a name, email and photo. Email sign-up also asks whether they are a student
 * (and where), a phone number agents can call them back on, and for the Terms & Privacy
 * checkbox; this screen collects the same before they use the app. ProtectedRoute sends every
 * protected screen here while the server says `needsProfileSetup`.
 */
export function FinishSetup() {
  const navigate = useNavigate();
  const { user, setUser, clearAuth } = useAuthStore();
  const prefill = readPrefill();

  const startRole: Role | null =
    prefill.role === 'student' || prefill.role === 'individual' ? prefill.role : null;
  const startSchool = prefill.school || user?.university || '';
  const startIsNamed = NAMED_SCHOOLS.some((s) => s.name === startSchool);

  const [role, setRole] = useState<Role | null>(startRole);
  const [schoolChoice, setSchoolChoice] = useState<string>(startSchool ? (startIsNamed ? startSchool : OTHER) : '');
  const [otherSchool, setOtherSchool] = useState(startSchool && !startIsNamed ? startSchool : '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field | 'general', string>>>({});
  const [saving, setSaving] = useState(false);

  const firstName = (user?.fullName || '').split(' ')[0];
  const university = schoolChoice === OTHER ? otherSchool.trim() : schoolChoice;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: typeof errors = {};
    if (!role) found.role = 'Choose one';
    if (role === 'student' && !university) found.university = 'Choose your school';
    if (phone.replace(/\D/g, '').length < 10) found.phone = 'Enter a valid phone number, e.g. 08012345678';
    if (!acceptedTerms) found.acceptedTerms = 'Accept the Terms of Service and Privacy Policy to continue';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const res = await authService.completeProfile({
        role: role!,
        university: role === 'student' ? university : undefined,
        phone,
        acceptedTerms: true,
      });
      try { sessionStorage.removeItem(SETUP_PREFILL_KEY); } catch { /* fine */ }
      setUser({ ...(user as any), ...res.data, needsProfileSetup: false });
      navigate(takeReturnTo() || '/discover', { replace: true });
    } catch (err) {
      const apiError = getApiError(err, 'Could not save your details. Try again.');
      const field = (apiError as any).details?.[0] as Field | undefined;
      if (apiError.code === 'CONFLICT') {
        // Already set up (another tab or device): just carry on.
        setUser({ ...(user as any), needsProfileSetup: false });
        navigate('/discover', { replace: true });
        return;
      }
      setErrors(field && ['role', 'university', 'phone', 'acceptedTerms'].includes(field)
        ? { [field]: apiError.message }
        : { general: apiError.message });
    } finally {
      setSaving(false);
    }
  };

  const signOut = () => {
    clearAuth();
    navigate('/login', { replace: true });
  };

  return (
    <AppShell hideTabBar>
      <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-y-auto bg-background px-5 pt-10 pb-10">
        <div className="flex items-center gap-3 mb-2">
          {user?.avatar ? (
            <img src={user.avatar} alt="" referrerPolicy="no-referrer" className="w-12 h-12 rounded-full object-cover border border-borderLight" />
          ) : (
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center text-lg font-black">
              {(firstName || '?')[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-textTertiary">Signed in with Google</p>
            <p className="text-sm font-semibold text-textPrimary truncate">{user?.email}</p>
          </div>
        </div>

        <h1 className="mt-4 text-2xl font-black text-textPrimary">
          {firstName ? `Welcome, ${firstName}!` : 'Welcome!'}
        </h1>
        <p className="mt-1 mb-6 text-sm leading-relaxed text-textSecondary">
          A few details to finish setting up your account. This only takes a minute.
        </p>

        {/* Role */}
        <fieldset className="mb-5">
          <legend className="mb-2 text-sm font-semibold text-textPrimary">I am a…</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLE_OPTIONS.map(({ id, title, subtitle, Icon }) => {
              const selected = role === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => { setRole(id); setErrors((x) => ({ ...x, role: undefined })); }}
                  className={clsx(
                    'relative text-left rounded-2xl border-[1.5px] p-3.5 transition-colors',
                    selected ? 'border-[#3E1F0A] bg-[#FFF8E1]' : 'border-borderLight bg-surface'
                  )}
                >
                  {selected && <CheckmarkCircle02Icon size={18} className="absolute top-3 right-3 text-[#3E1F0A]" variant="solid" />}
                  <Icon size={22} className="text-primary mb-2" />
                  <p className="text-sm font-bold text-textPrimary">{title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-textSecondary">{subtitle}</p>
                </button>
              );
            })}
          </div>
          {errors.role && <p className="mt-1.5 text-xs font-medium text-error">{errors.role}</p>}
        </fieldset>

        {/* School */}
        {role === 'student' && (
          <div className="mb-5">
            <label htmlFor="school" className="mb-1.5 block text-sm font-semibold text-textPrimary">Your school</label>
            <div className="relative">
            <select
              id="school"
              value={schoolChoice}
              onChange={(e) => { setSchoolChoice(e.target.value); setErrors((x) => ({ ...x, university: undefined })); }}
              className={clsx(
                'w-full appearance-none rounded-2xl border bg-white pl-4 pr-11 py-3.5 text-sm text-textPrimary outline-none focus:border-primary',
                errors.university ? 'border-error' : 'border-borderLight'
              )}
            >
              <option value="" disabled>Choose your school</option>
              {NAMED_SCHOOLS.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
              <option value={OTHER}>Another school</option>
            </select>
            <ArrowDown01Icon size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-textTertiary" />
            </div>
            {schoolChoice === OTHER && (
              <Input
                containerClassName="mt-3"
                name="other-school"
                placeholder="Type your school's name"
                value={otherSchool}
                onChange={(e) => setOtherSchool(e.target.value)}
              />
            )}
            {errors.university && <p className="mt-1.5 text-xs font-medium text-error">{errors.university}</p>}
          </div>
        )}

        {/* Phone */}
        <div className="mb-5">
          <Input
            label="Phone number"
            type="tel"
            name="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="08012345678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={errors.phone}
          />
          {!errors.phone && (
            <p className="mt-1.5 text-xs text-textTertiary">So agents can reach you about bookings and inspections.</p>
          )}
        </div>

        {/* Terms */}
        <label className={clsx(
          'flex items-start gap-3 rounded-2xl border bg-surface p-4 cursor-pointer',
          errors.acceptedTerms ? 'border-error' : 'border-borderLight'
        )}>
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => { setAcceptedTerms(e.target.checked); setErrors((x) => ({ ...x, acceptedTerms: undefined })); }}
            className="mt-0.5 h-5 w-5 shrink-0 accent-accent cursor-pointer"
          />
          <span className="text-sm leading-5 text-textSecondary">
            I agree to the{' '}
            <a href="https://ilesure.com/terms-of-service" target="_blank" rel="noopener noreferrer" className="font-bold text-accent underline">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="https://ilesure.com/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-bold text-accent underline">
              Privacy Policy
            </a>.
          </span>
        </label>
        {errors.acceptedTerms && <p className="mt-1.5 text-xs font-medium text-error">{errors.acceptedTerms}</p>}

        {errors.general && (
          <p role="alert" className="mt-4 rounded-xl bg-[#FFF5F5] px-4 py-3 text-sm text-error">{errors.general}</p>
        )}

        <Button
          type="submit"
          fullWidth
          disabled={saving}
          className="mt-8 bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90"
        >
          {saving ? 'Saving…' : 'Continue'}
        </Button>

        <button type="button" onClick={signOut} className="mt-4 self-center text-sm font-semibold text-textSecondary">
          Not you? <span className="text-primary">Sign out</span>
        </button>
      </form>
    </AppShell>
  );
}
