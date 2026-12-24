import { describe, expect, it } from 'vitest';
import { EXAMPLE_INPUTS } from './presets';
import { buildShareUrl, decodeShareFragment, encodeShareFragment } from './share';

const morning = {
  lat: 34.068088,
  lon: -118.249987,
  length: 2.4,
  depth: 1.8,
  height: 2.5,
  gap: 0.5,
  bearing: 90,
  date: '2026-06-21',
  start: '09:00',
  duration: 20,
};

const allowedKeys = [
  'bearing',
  'date',
  'depth',
  'duration',
  'gap',
  'height',
  'lat',
  'length',
  'lon',
  'option',
  'sample',
  'start',
  'v',
];

describe('share fragment', () => {
  it('round-trips validated settings, option and sample', () => {
    const payload = { inputs: morning, selection: { option: 'B' as const, sampleIndex: 2 } };
    const fragment = encodeShareFragment(payload);
    const decoded = decodeShareFragment(`#${fragment}`);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.payload.inputs).toEqual(morning);
    expect(decoded.payload.selection).toEqual({ option: 'B', sampleIndex: 2 });
  });

  it('carries only version and spec fields', () => {
    const fragment = encodeShareFragment({
      inputs: EXAMPLE_INPUTS,
      selection: { option: 'A', sampleIndex: 0 },
    });
    const keys = Array.from(new URLSearchParams(fragment).keys()).sort();
    expect(keys).toEqual(allowedKeys);
  });

  it('builds an absolute comparison URL', () => {
    const url = buildShareUrl('https://example.test', '/', {
      inputs: EXAMPLE_INPUTS,
      selection: { option: 'A', sampleIndex: 0 },
    });
    expect(url.startsWith('https://example.test/#v=1&')).toBe(true);
  });

  it('rejects malformed, unsupported and out-of-range fragments', () => {
    expect(decodeShareFragment('#').ok).toBe(false);
    expect(decodeShareFragment('#v=2&lat=34').ok).toBe(false);
    expect(decodeShareFragment('#v=1&name=Ada').ok).toBe(false);
    const valid = new URLSearchParams(encodeShareFragment({ inputs: morning, selection: { option: 'A', sampleIndex: 0 } }));
    const missing = new URLSearchParams(valid);
    missing.delete('length');
    expect(decodeShareFragment(`#${missing.toString()}`).ok).toBe(false);
    const badSample = new URLSearchParams(valid);
    badSample.set('sample', '4');
    expect(decodeShareFragment(`#${badSample.toString()}`).ok).toBe(false);
    const badOption = new URLSearchParams(valid);
    badOption.set('option', 'C');
    expect(decodeShareFragment(`#${badOption.toString()}`).ok).toBe(false);
    const badTime = new URLSearchParams(valid);
    badTime.set('start', '09:01');
    expect(decodeShareFragment(`#${badTime.toString()}`).ok).toBe(false);
  });
});
