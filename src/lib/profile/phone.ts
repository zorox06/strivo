export function indianPhoneDigits(value: string): string {
  const digits = value.replace(/[^0-9]/g, '');
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

export function sanitizePhoneInput(value: string): string {
  if (/^\s*\+/.test(value) && !/^\s*\+91/.test(value)) return '';
  return indianPhoneDigits(value).slice(0, 10);
}

export function formatIndianPhone(value: string): string | null {
  if (!value) return null;
  if (!/^[0-9]{10}$/.test(value)) {
    throw new Error('Enter a 10-digit phone number.');
  }
  return `+91${value}`;
}
