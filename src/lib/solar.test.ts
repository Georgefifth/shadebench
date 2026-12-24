import { describe, expect, it } from 'vitest';
import { formatLocalTime, formatUtcTime, midpointSample, sunAt } from './sun';

const LAT = 34.068285;
const LON = -118.250364;

describe('solar reference values', () => {
  it('matches the 8024 summer solstice sun position', () => {
    const sample = midpointSample('2026-06-21', '16:00', 0);
    const sun = sunAt(sample.instantMs, LAT, LON);
    expect(sample.timeLabel).toBe('16:02:30');
    const utc = new Date(sample.instantMs).toISOString();
    expect(utc).toBe('2026-06-21T23:02:30.000Z');
    expect(formatLocalTime(utc)).toBe('16:02:30');
    expect(formatUtcTime(utc)).toBe('23:02:30');
    expect(sun.altitudeDeg).toBeGreaterThan(47.9);
    expect(sun.altitudeDeg).toBeLessThan(48.0);
    expect(sun.azimuthDeg).toBeGreaterThan(268.07);
    expect(sun.azimuthDeg).toBeLessThan(268.17);
  });

  it('matches the 8024 winter solstice sun position', () => {
    const sample = midpointSample('2026-12-21', '12:00', 0);
    const sun = sunAt(sample.instantMs, LAT, LON);
    expect(sample.timeLabel).toBe('12:02:30');
    const utc = new Date(sample.instantMs).toISOString();
    expect(utc).toBe('2026-12-21T20:02:30.000Z');
    expect(formatLocalTime(utc)).toBe('12:02:30');
    expect(formatUtcTime(utc)).toBe('20:02:30');
    expect(sun.altitudeDeg).toBeGreaterThan(32.38);
    expect(sun.altitudeDeg).toBeLessThan(32.48);
    expect(sun.azimuthDeg).toBeGreaterThan(182.97);
    expect(sun.azimuthDeg).toBeLessThan(183.07);
  });

  it('labels all four morning midpoints', () => {
    const labels = [0, 1, 2, 3].map((i) => midpointSample('2026-06-21', '09:00', i).timeLabel);
    expect(labels).toEqual(['09:02:30', '09:07:30', '09:12:30', '09:17:30']);
  });
});
