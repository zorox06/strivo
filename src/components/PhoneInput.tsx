'use client';

import { sanitizePhoneInput } from '@/lib/profile/phone';

interface PhoneInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

export default function PhoneInput({ id, value, onChange }: PhoneInputProps) {
  return (
    <div className="phone-input flex items-center rounded-xl bg-[var(--surface-raised)] border border-[var(--hairline)] focus-within:border-[var(--accent-lime)]">
      <span className="pl-3 pr-2 text-xs font-semibold text-[var(--text-main)]" aria-hidden="true">+91</span>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        aria-label="Indian phone number, country code +91"
        pattern="[0-9]{10}"
        maxLength={10}
        value={value}
        onChange={(event) => onChange(sanitizePhoneInput(event.target.value))}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData('text');
          if (/^\s*\+91/.test(pasted) || pasted.replace(/[^0-9]/g, '').length === 12) {
            event.preventDefault();
            onChange(sanitizePhoneInput(pasted));
          }
        }}
        placeholder="10-digit number"
        className="w-full min-w-0 tap-target pr-3 py-2 rounded-r-xl bg-transparent text-xs font-mono text-[var(--text-main)] focus:outline-none"
      />
    </div>
  );
}
