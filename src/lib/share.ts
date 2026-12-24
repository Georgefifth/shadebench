import type { FormStrings, OptionKey, Selection, SiteInputs } from './types';
import { FIELD_ORDER, OPTION_KEYS } from './types';
import { validateForm } from './validation';

export const SHARE_VERSION = '1';

const ALLOWED_KEYS = new Set([
  'v',
  'lat',
  'lon',
  'length',
  'depth',
  'height',
  'gap',
  'bearing',
  'date',
  'start',
  'duration',
  'option',
  'sample',
]);

export interface SharePayload {
  inputs: SiteInputs;
  selection: Selection;
}

export interface ShareDecodeSuccess {
  ok: true;
  payload: SharePayload;
}

export interface ShareDecodeFailure {
  ok: false;
  message: string;
}

export type ShareDecodeResult = ShareDecodeSuccess | ShareDecodeFailure;

export function encodeShareFragment(payload: SharePayload): string {
  const params = new URLSearchParams();
  params.set('v', SHARE_VERSION);
  const form = inputsToShareForm(payload.inputs);
  for (const key of FIELD_ORDER) {
    params.set(key, form[key]);
  }
  params.set('option', payload.selection.option);
  params.set('sample', String(payload.selection.sampleIndex));
  return params.toString();
}

function inputsToShareForm(inputs: SiteInputs): FormStrings {
  return {
    lat: String(inputs.lat),
    lon: String(inputs.lon),
    length: String(inputs.length),
    depth: String(inputs.depth),
    height: String(inputs.height),
    gap: String(inputs.gap),
    bearing: String(inputs.bearing),
    date: inputs.date,
    start: inputs.start,
    duration: String(inputs.duration),
  };
}

export function buildShareUrl(origin: string, pathname: string, payload: SharePayload): string {
  return `${origin}${pathname}#${encodeShareFragment(payload)}`;
}

export function decodeShareFragment(fragment: string): ShareDecodeResult {
  const raw = fragment.startsWith('#') ? fragment.slice(1) : fragment;
  if (!raw) return { ok: false, message: 'This link does not contain comparison settings.' };

  const params = new URLSearchParams(raw);
  const keys = Array.from(params.keys());
  for (const key of keys) {
    if (!ALLOWED_KEYS.has(key)) {
      return {
        ok: false,
        message: 'This link contains fields ShadeBench does not recognize.',
      };
    }
  }
  if (params.get('v') !== SHARE_VERSION) {
    return {
      ok: false,
      message: 'This comparison link uses an unsupported version.',
    };
  }

  const form = {} as FormStrings;
  for (const key of FIELD_ORDER) {
    const value = params.get(key);
    if (value === null) {
      return {
        ok: false,
        message: 'This comparison link is missing site settings.',
      };
    }
    form[key] = value;
  }

  const validation = validateForm(form);
  if (!validation.valid || !validation.inputs) {
    const first = validation.firstError;
    return {
      ok: false,
      message: first
        ? `This comparison link has an invalid setting. ${validation.errors[first]}`
        : 'This comparison link has an invalid setting.',
    };
  }

  const option = params.get('option');
  if (!option || !OPTION_KEYS.includes(option as OptionKey)) {
    return { ok: false, message: 'This comparison link has an unrecognized panel option.' };
  }

  const sampleRaw = params.get('sample');
  if (sampleRaw === null || !/^\d+$/.test(sampleRaw)) {
    return { ok: false, message: 'This comparison link has an invalid sample time.' };
  }
  const sampleIndex = Number(sampleRaw);
  const sampleCount = validation.inputs.duration / 5;
  if (!Number.isInteger(sampleIndex) || sampleIndex < 0 || sampleIndex >= sampleCount) {
    return { ok: false, message: 'This comparison link has an invalid sample time.' };
  }

  return {
    ok: true,
    payload: {
      inputs: validation.inputs,
      selection: { option: option as OptionKey, sampleIndex },
    },
  };
}
