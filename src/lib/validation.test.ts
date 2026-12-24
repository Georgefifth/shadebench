import { describe, expect, it } from 'vitest';
import { exampleForm } from './presets';
import { validateForm } from './validation';
import type { FieldKey, FormStrings } from './types';

function withField(field: FieldKey, value: string): FormStrings {
  return { ...exampleForm(), [field]: value };
}

describe('validation endpoints', () => {
  const endpoints: Array<[FieldKey, number, number]> = [
    ['lat', 33.7, 34.4],
    ['lon', -118.7, -118.1],
    ['length', 1, 6],
    ['depth', 1, 6],
    ['height', 2, 4],
    ['gap', 0, 1],
    ['bearing', 0, 359],
    ['duration', 5, 60],
  ];

  for (const [field, min, max] of endpoints) {
    it(`accepts inclusive limits and rejects both sides for ${field}`, () => {
      expect(validateForm(withField(field, String(min))).valid).toBe(true);
      expect(validateForm(withField(field, String(max))).valid).toBe(true);
      expect(validateForm(withField(field, String(min - 0.001))).valid).toBe(false);
      expect(validateForm(withField(field, String(max + 0.001))).valid).toBe(false);
    });
  }

  it('accepts decimals inside ranges', () => {
    expect(validateForm(withField('lat', '33.705')).valid).toBe(true);
    expect(validateForm(withField('bearing', '90.5')).valid).toBe(true);
    expect(validateForm(withField('gap', '0.25')).valid).toBe(true);
  });

  it('validates dates inclusively from 2025 to 2030', () => {
    expect(validateForm(withField('date', '2025-01-01')).valid).toBe(true);
    expect(validateForm(withField('date', '2030-12-31')).valid).toBe(true);
    expect(validateForm(withField('date', '2024-12-31')).valid).toBe(false);
    expect(validateForm(withField('date', '2031-01-01')).valid).toBe(false);
    expect(validateForm(withField('date', '2026-02-30')).valid).toBe(false);
  });

  it('validates local start times on five-minute steps', () => {
    expect(validateForm(withField('start', '05:00')).valid).toBe(true);
    expect(validateForm(withField('start', '19:00')).valid).toBe(true);
    expect(validateForm(withField('start', '04:55')).valid).toBe(false);
    expect(validateForm(withField('start', '19:05')).valid).toBe(false);
    expect(validateForm(withField('start', '16:02')).valid).toBe(false);
    expect(validateForm(withField('start', '16:00:00')).valid).toBe(false);
  });

  it('rejects off-step durations and decimals', () => {
    expect(validateForm(withField('duration', '5')).valid).toBe(true);
    expect(validateForm(withField('duration', '60')).valid).toBe(true);
    expect(validateForm(withField('duration', '7')).valid).toBe(false);
    expect(validateForm(withField('duration', '12.5')).valid).toBe(false);
    expect(validateForm(withField('duration', '0')).valid).toBe(false);
    expect(validateForm(withField('duration', '65')).valid).toBe(false);
  });

  it('focuses the first invalid field and explains its range with units', () => {
    const form = { ...exampleForm(), length: '', depth: '9', lat: '40' };
    const result = validateForm(form);
    expect(result.valid).toBe(false);
    expect(result.firstError).toBe('lat');
    expect(validateForm({ ...exampleForm(), length: '', depth: '9' }).firstError).toBe('length');
    expect(result.errors.lat).toContain('33.7');
    expect(result.errors.lat).toContain('°');
    expect(validateForm(withField('length', '')).errors.length).toContain('1 to 6 m');
    expect(validateForm(withField('depth', '9')).errors.depth).toContain('1 to 6 m');
  });
});
