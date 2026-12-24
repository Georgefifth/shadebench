import type { FieldKey, FormStrings, SiteInputs } from './types';
import { FIELD_ORDER } from './types';

export interface FieldLimit {
  min: number;
  max: number;
  unit: string;
  label: string;
}

export const NUMERIC_LIMITS: Record<
  Exclude<FieldKey, 'date' | 'start'>,
  FieldLimit
> = {
  lat: { min: 33.7, max: 34.4, unit: '°', label: 'latitude' },
  lon: { min: -118.7, max: -118.1, unit: '°', label: 'longitude' },
  length: { min: 1, max: 6, unit: 'm', label: 'roof length' },
  depth: { min: 1, max: 6, unit: 'm', label: 'roof depth' },
  height: { min: 2, max: 4, unit: 'm', label: 'roof height' },
  gap: { min: 0, max: 1, unit: 'm', label: 'panel gap' },
  bearing: { min: 0, max: 359, unit: '°', label: 'direction' },
  duration: { min: 5, max: 60, unit: 'minutes', label: 'minutes waiting' },
};

export const DATE_MIN = '2025-01-01';
export const DATE_MAX = '2030-12-31';
export const START_MIN_MINUTES = 5 * 60;
export const START_MAX_MINUTES = 19 * 60;

const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)$/;

function parseNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !NUMBER_RE.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function isValidDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `Enter a date from ${DATE_MIN} to ${DATE_MAX}.`;
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  const valid =
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d;
  if (!valid || trimmed < DATE_MIN || trimmed > DATE_MAX) {
    return `Enter a date from ${DATE_MIN} to ${DATE_MAX}.`;
  }
  return null;
}

function parseStartMinutes(raw: string): number | null {
  const trimmed = raw.trim();
  const match = /^(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function isValidStart(raw: string): string | null {
  const minutes = parseStartMinutes(raw);
  if (
    minutes === null ||
    minutes < START_MIN_MINUTES ||
    minutes > START_MAX_MINUTES ||
    minutes % 5 !== 0
  ) {
    return 'Enter a start time from 05:00 to 19:00, on a 5-minute step.';
  }
  return null;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<FieldKey, string>>;
  firstError: FieldKey | null;
  inputs?: SiteInputs;
}

export function validateForm(form: FormStrings): ValidationResult {
  const errors: Partial<Record<FieldKey, string>> = {};
  const values: Partial<Record<FieldKey, number>> = {};

  for (const key of FIELD_ORDER) {
    const raw = form[key] ?? '';
    if (key === 'date') {
      const error = isValidDate(raw);
      if (error) errors.date = error;
      continue;
    }
    if (key === 'start') {
      const error = isValidStart(raw);
      if (error) errors.start = error;
      continue;
    }
    const limit = NUMERIC_LIMITS[key];
    const value = parseNumber(raw);
    if (value === null) {
      errors[key] = `Enter ${limit.label} from ${limit.min} to ${limit.max}${limit.unit === '°' ? '°' : ` ${limit.unit}`}.`;
      continue;
    }
    if (value < limit.min || value > limit.max) {
      errors[key] = `Enter ${limit.label} from ${limit.min} to ${limit.max}${limit.unit === '°' ? '°' : ` ${limit.unit}`}.`;
      continue;
    }
    if (key === 'duration' && !Number.isInteger(value)) {
      errors.duration = 'Enter minutes waiting from 5 to 60, in 5-minute steps.';
      continue;
    }
    if (key === 'duration' && value % 5 !== 0) {
      errors.duration = 'Enter minutes waiting from 5 to 60, in 5-minute steps.';
      continue;
    }
    values[key] = value;
  }

  const firstError = FIELD_ORDER.find((key) => errors[key]) ?? null;
  if (firstError) {
    return { valid: false, errors, firstError };
  }

  const inputs: SiteInputs = {
    lat: values.lat as number,
    lon: values.lon as number,
    length: values.length as number,
    depth: values.depth as number,
    height: values.height as number,
    gap: values.gap as number,
    bearing: values.bearing as number,
    date: form.date.trim(),
    start: form.start.trim(),
    duration: values.duration as number,
  };
  return { valid: true, errors: {}, firstError: null, inputs };
}
