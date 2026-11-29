import React, { useRef } from 'react';
import { clsx } from 'clsx';

/**
 * Six one-digit boxes for an emailed code. Typing moves forward, Backspace moves back, and a
 * pasted code (or the phone's one-time-code autofill) fills every box at once.
 */
export function OtpInput({
  value,
  onChange,
  length = 6,
  hasError,
  autoFocus,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  length?: number;
  hasError?: boolean;
  autoFocus?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const firstEmpty = value.findIndex((d) => !d);

  const fill = (digits: string, from: number) => {
    const next = [...value];
    for (let i = 0; i < digits.length && from + i < length; i++) next[from + i] = digits[i];
    onChange(next);
    refs.current[Math.min(from + digits.length, length - 1)]?.focus();
  };

  return (
    <div className="flex justify-between gap-2 w-full">
      {value.map((digit, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={digit}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of ${length}`}
          maxLength={length}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            if (digits.length > 1) { fill(digits, i); return; } // autofill / paste into one box
            const next = [...value];
            next[i] = digits;
            onChange(next);
            if (digits && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Backspace' || value[i]) return;
            if (i > 0) {
              const next = [...value];
              next[i - 1] = '';
              onChange(next);
              refs.current[i - 1]?.focus();
              e.preventDefault();
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
            if (digits) fill(digits, 0);
          }}
          className={clsx(
            'w-full max-w-[52px] h-[56px] rounded-xl border-[1.5px] text-center text-xl font-black text-textPrimary outline-none transition-colors',
            hasError
              ? 'border-error bg-[#FFF5F5]'
              : digit
                ? 'bg-[#FFF8E1] border-accent'
                : i === firstEmpty
                  ? 'bg-[#FFFDF5] border-accent'
                  : 'bg-surfaceLight border-borderLight',
            'focus:border-primary'
          )}
        />
      ))}
    </div>
  );
}
