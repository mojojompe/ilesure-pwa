import React from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { CheckmarkCircle02Icon, CircleIcon } from '@hugeicons/react';

/** Live checklist under a new-password field (sign-up, change password, reset password). */
export function PasswordStrengthMeter({ password, className }: { password: string; className?: string }) {
  const reqs = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: '1 uppercase letter', met: /[A-Z]/.test(password) },
    { label: '1 lowercase letter', met: /[a-z]/.test(password) },
    { label: '1 number', met: /[0-9]/.test(password) },
    { label: '1 special character', met: /[!@#$%^&*(),.?":{}|<>]/.test(password) },
  ];

  const score = reqs.filter((r) => r.met).length;

  let color = '#F0E8E2'; // borderLight
  let text = 'Weak';
  if (score <= 2) { color = '#E53935'; text = 'Weak'; }
  else if (score <= 4) { color = '#E1AD01'; text = 'Good'; }
  else if (score === 5) { color = '#4CAF50'; text = 'Strong'; }

  return (
    <div className={clsx('mt-[-8px] mb-4 px-1', className)}>
      <div className="h-1.5 bg-border-light rounded-full overflow-hidden mb-1.5 flex">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: score === 0 ? 'transparent' : color }}
          initial={{ width: 0 }}
          animate={{ width: `${(score / 5) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
      <div className="mb-2">
        <span
          className="text-xs font-bold tracking-[0.5px]"
          style={{ color: score === 0 ? '#6B4F3A' : color }}
        >
          {score === 0 ? 'Password strength' : text}
        </span>
      </div>
      <div className="flex flex-row flex-wrap gap-2">
        {reqs.map((r, i) => (
          <div key={i} className="flex flex-row items-center gap-1 w-[48%]">
            {r.met ? (
              <CheckmarkCircle02Icon size={14} className="text-[#4CAF50]" />
            ) : (
              <CircleIcon size={14} className="text-text-tertiary" />
            )}
            <span className={`text-[11px] font-medium ${r.met ? 'text-text-primary' : 'text-text-tertiary'}`}>
              {r.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
