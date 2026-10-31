import { describe, expect, it } from 'vitest';
import { SKILL_LEVELS, normalizeSkillLevel } from '../src/lib/profile/levels';
import { formatIndianPhone, indianPhoneDigits, sanitizePhoneInput } from '../src/lib/profile/phone';

describe('profile compatibility', () => {
  it('offers exactly three skill levels and reads older profiles', () => {
    expect(SKILL_LEVELS.map((level) => level.label)).toEqual(['Beginner', 'Intermediate', 'Advanced']);
    expect(normalizeSkillLevel('amateur')).toBe('beginner');
    expect(normalizeSkillLevel('professional')).toBe('advanced');
    expect(normalizeSkillLevel('advanced')).toBe('advanced');
    expect(normalizeSkillLevel(null)).toBe('intermediate');
  });

  it('loads and pastes Indian numbers without duplicating the country code', () => {
    expect(indianPhoneDigits('+91 98765 43210')).toBe('9876543210');
    expect(sanitizePhoneInput('+91 98765 43210')).toBe('9876543210');
    expect(sanitizePhoneInput('919876543210')).toBe('9876543210');
    expect(sanitizePhoneInput('9123456789')).toBe('9123456789');
    expect(sanitizePhoneInput('+44 1234567890')).toBe('');
    expect(sanitizePhoneInput('ab12.34-56')).toBe('123456');
  });

  it('stores only +91 followed by ten digits, or an empty optional number', () => {
    expect(formatIndianPhone('9876543210')).toBe('+919876543210');
    expect(formatIndianPhone('')).toBeNull();
    for (const invalid of ['123', '12345678901', '98765.4321', '+919876543210', '98765abc10']) {
      expect(() => formatIndianPhone(invalid)).toThrow('10-digit');
    }
  });
});
