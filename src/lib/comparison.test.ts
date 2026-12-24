import { describe, expect, it } from 'vitest';
import { compareMeans, computeComparison, NO_EXTRA_SHADE_MESSAGE } from './comparison';
import { EXAMPLE_INPUTS } from './presets';
import type { SiteInputs } from './types';

function expectOk(inputs: SiteInputs) {
  const outcome = computeComparison(inputs);
  if (outcome.status !== 'ok') throw new Error('Expected a computed comparison');
  return outcome.result;
}

describe('example comparison', () => {
  it('matches the contract means and weakest midpoint for stop 8024', () => {
    const result = expectOk(EXAMPLE_INPUTS);
    expect(result.footprintArea).toBeCloseTo(6, 6);
    expect(result.stats.roof.mean).toBeCloseTo(1.21, 2);
    expect(result.stats.A.mean).toBeCloseTo(4.98, 2);
    expect(result.stats.B.mean).toBeCloseTo(1.21, 2);
    expect(result.comparison.defaultOption).toBe('A');
    expect(result.comparison.bestPanel).toBe('A');
    expect(result.stats.A.min).toBeCloseTo(4.96, 2);
    expect(result.stats.A.minTimeLabel).toBe('16:02:30');
    expect(result.samples.map((s) => s.timeLabel)).toEqual([
      '16:02:30',
      '16:07:30',
      '16:12:30',
      '16:17:30',
    ]);
  });

  it('matches the 45 degree orientation reference', () => {
    const result = expectOk({ ...EXAMPLE_INPUTS, bearing: 45 });
    expect(result.stats.roof.mean).toBeCloseTo(0.44, 2);
    expect(result.stats.A.mean).toBeCloseTo(1.81, 2);
    expect(result.stats.B.mean).toBeCloseTo(0.44, 2);
  });
});

describe('representative custom case', () => {
  const base: SiteInputs = {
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

  it('returns 4.32 m² total, roof and A near zero, B above 2.70 m²', () => {
    const result = expectOk(base);
    expect(result.footprintArea).toBeCloseTo(4.32, 6);
    expect(result.stats.roof.mean).toBeLessThanOrEqual(0.02);
    expect(result.stats.A.mean).toBeLessThanOrEqual(0.02);
    expect(result.stats.B.mean).toBeGreaterThan(2.7);
    expect(result.comparison.defaultOption).toBe('B');
    expect(result.samples.map((s) => s.timeLabel)).toEqual([
      '09:02:30',
      '09:07:30',
      '09:12:30',
      '09:17:30',
    ]);
  });

  it('favors A in the afternoon by more than 2.5 m²', () => {
    const afternoon = expectOk({ ...base, start: '16:00' });
    expect(afternoon.stats.A.mean - afternoon.stats.B.mean).toBeGreaterThan(2.5);
    expect(afternoon.comparison.defaultOption).toBe('A');
  });

  it('swaps the preferred panel when bearing rotates from 90° to 270°', () => {
    const morning = expectOk(base);
    const rotated = expectOk({ ...base, bearing: 270 });
    expect(morning.comparison.defaultOption).toBe('B');
    expect(rotated.comparison.defaultOption).toBe('A');
    const morningB = morning.stats.B.mean;
    const rotatedA = rotated.stats.A.mean;
    expect(Math.abs(morningB - rotatedA)).toBeLessThan(0.01);
  });
});

describe('daylight guard', () => {
  it('blocks the whole window when any sample is at or below the horizon', () => {
    const outcome = computeComparison({
      lat: 34.068088,
      lon: -118.249987,
      length: 2.4,
      depth: 1.8,
      height: 2.5,
      gap: 0.5,
      bearing: 90,
      date: '2026-12-21',
      start: '05:00',
      duration: 20,
    });
    expect(outcome.status).toBe('blocked');
  });

  it('restores results at noon', () => {
    const outcome = computeComparison({
      lat: 34.068088,
      lon: -118.249987,
      length: 2.4,
      depth: 1.8,
      height: 2.5,
      gap: 0.5,
      bearing: 90,
      date: '2026-12-21',
      start: '12:00',
      duration: 20,
    });
    expect(outcome.status).toBe('ok');
  });
});

describe('mean comparison tolerance', () => {
  it('selects the larger mean by default', () => {
    const comparison = compareMeans(1.21, 4.98, 1.21);
    expect(comparison.defaultOption).toBe('A');
    expect(comparison.bestPanel).toBe('A');
    expect(comparison.tiedBest).toEqual(['A']);
    expect(comparison.noExtraShade).toBe(false);
  });

  it('states no extra shade for injected means 4, 4.009, 4 without recommending a panel', () => {
    const comparison = compareMeans(4, 4.009, 4);
    expect(comparison.noExtraShade).toBe(true);
    expect(comparison.bestPanel).toBeNull();
    expect(comparison.message).toBe(NO_EXTRA_SHADE_MESSAGE);
    expect(comparison.defaultOption).toBe('roof');
    expect(comparison.tiedBest).toContain('roof');
    expect(comparison.tiedBest).toContain('A');
  });

  it('marks an A/B tie explicitly', () => {
    const comparison = compareMeans(1, 4, 4.005);
    expect(comparison.noExtraShade).toBe(false);
    expect(comparison.tiedBest).toEqual(['A', 'B']);
    expect(comparison.bestPanel).toBeNull();
    expect(comparison.message).toContain('Panel at A and Panel at B');
  });
});
