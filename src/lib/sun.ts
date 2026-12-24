import SunCalc from 'suncalc';
import { Temporal } from '@js-temporal/polyfill';
import type { SunVector } from './types';

export const TIME_ZONE = 'America/Los_Angeles';
export const PACIFIC_LABEL = 'Pacific';

/**
 * SunCalc reports azimuth in radians measured from south, positive toward west.
 * ShadeBench uses a compass azimuth measured clockwise from north.
 */
export function sunAt(instantMs: number, lat: number, lon: number): SunVector {
  const position = SunCalc.getPosition(new Date(instantMs), lat, lon);
  const altitude = position.altitude;
  const altitudeDeg = (altitude * 180) / Math.PI;
  const azimuthDeg = (((position.azimuth * 180) / Math.PI + 180) % 360 + 360) % 360;
  const azimuthRad = (azimuthDeg * Math.PI) / 180;
  const cosAltitude = Math.cos(altitude);
  return {
    east: cosAltitude * Math.sin(azimuthRad),
    north: cosAltitude * Math.cos(azimuthRad),
    up: Math.sin(altitude),
    altitudeDeg,
    azimuthDeg,
  };
}

export function parseDateParts(date: string): [number, number, number] {
  const [year, month, day] = date.split('-').map(Number);
  return [year, month, day];
}

export function parseTimeParts(time: string): [number, number] {
  const [hour, minute] = time.split(':').map(Number);
  return [hour, minute];
}

export function zonedStart(date: string, start: string): Temporal.ZonedDateTime {
  const [year, month, day] = parseDateParts(date);
  const [hour, minute] = parseTimeParts(start);
  return Temporal.ZonedDateTime.from(
    { timeZone: TIME_ZONE, year, month, day, hour, minute, second: 0 },
    { disambiguation: 'compatible' },
  );
}

export function sampleZonedDateTime(
  date: string,
  start: string,
  index: number,
): Temporal.ZonedDateTime {
  return zonedStart(date, start).add({ seconds: 150 + index * 300 });
}

export interface MidpointSample {
  index: number;
  offsetMinutes: number;
  instantMs: number;
  timeLabel: string;
  zoned: Temporal.ZonedDateTime;
}

export function midpointSample(date: string, start: string, index: number): MidpointSample {
  const offsetMinutes = 2.5 + index * 5;
  const zoned = sampleZonedDateTime(date, start, index);
  const two = (n: number) => String(n).padStart(2, '0');
  const timeLabel = `${two(zoned.hour)}:${two(zoned.minute)}:${two(zoned.second)}`;
  return {
    index,
    offsetMinutes,
    instantMs: zoned.epochMilliseconds,
    timeLabel,
    zoned,
  };
}

export function formatLocalTime(isoInstant: string): string {
  const zdt = Temporal.Instant.from(isoInstant).toZonedDateTimeISO(TIME_ZONE);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(zdt.hour)}:${two(zdt.minute)}:${two(zdt.second)}`;
}

export function formatUtcTime(isoInstant: string): string {
  const zdt = Temporal.Instant.from(isoInstant).toZonedDateTimeISO('UTC');
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(zdt.hour)}:${two(zdt.minute)}:${two(zdt.second)}`;
}

export function formatDateLong(date: string): string {
  const [year, month, day] = parseDateParts(date);
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return `${months[month - 1]} ${day}, ${year}`;
}

export function addMinutesToTime(start: string, minutes: number): string {
  const [hour, minute] = parseTimeParts(start);
  const total = hour * 60 + minute + minutes;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(h)}:${two(m)}`;
}

export function formatPacificWindow(start: string, duration: number): string {
  const end = addMinutesToTime(start, duration);
  const [sh, sm] = parseTimeParts(start);
  const [eh, em] = parseTimeParts(end);
  if (sh === eh && sm === em) return `${start} ${PACIFIC_LABEL}`;
  return `${start}\u2013${end} ${PACIFIC_LABEL}`;
}
