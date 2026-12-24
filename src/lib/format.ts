export function formatArea(value: number): string {
  const normalized = Math.abs(value) < 0.0000001 ? 0 : value;
  return `${normalized.toFixed(2)} m²`;
}

export function formatNumber2(value: number): string {
  const normalized = Math.abs(value) < 0.0000001 ? 0 : value;
  return normalized.toFixed(2);
}

export function formatSignedArea(value: number): string {
  const normalized = Math.abs(value) < 0.0000001 ? 0 : value;
  const sign = normalized > 0 ? '+' : normalized < 0 ? '-' : '';
  return `${sign}${Math.abs(normalized).toFixed(2)} m²`;
}

export function formatBearing(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}°`;
}

export function optionLabel(option: 'roof' | 'A' | 'B'): string {
  if (option === 'roof') return 'Roof only';
  return `Panel at ${option}`;
}

export function optionShortLabel(option: 'roof' | 'A' | 'B'): string {
  if (option === 'roof') return 'Roof only';
  return `Panel at ${option}`;
}

export function compassLabel(bearingDeg: number): string {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const normalized = ((bearingDeg % 360) + 360) % 360;
  return names[Math.round(normalized / 45) % 8];
}

export function formatCoordinate(value: number): string {
  return value.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

export function formatMeters(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toFixed(2) : rounded.toFixed(2);
}
