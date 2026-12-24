import { ChevronDown } from 'lucide-react';
import { EXAMPLE_STOP } from '../lib/presets';
import { formatDateLong, formatPacificWindow, midpointSample } from '../lib/sun';
import { formatCoordinate, formatMeters, compassLabel } from '../lib/format';
import type { SiteInputs } from '../lib/types';

interface ModelAssumptionsProps {
  inputs: SiteInputs;
  isExample: boolean;
}

export function ModelAssumptions({ inputs, isExample }: ModelAssumptionsProps) {
  const sampleCount = Math.round(inputs.duration / 5);
  const firstSample = midpointSample(inputs.date, inputs.start, 0);
  const lastSample = midpointSample(inputs.date, inputs.start, Math.max(0, sampleCount - 1));
  return (
    <details className="assumptions">
      <summary>
        <span>Model assumptions</span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="assumptions-body">
        <dl>
          <div>
            <dt>Date and time</dt>
            <dd>
              {formatDateLong(inputs.date)}, {formatPacificWindow(inputs.start, inputs.duration)},{' '}
              America/Los_Angeles. Five-minute intervals sampled at their midpoints
              {sampleCount === 1
                ? ` (${firstSample.timeLabel}).`
                : ` (${firstSample.timeLabel} to ${lastSample.timeLabel}, ${sampleCount} samples).`}
            </dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>
              {isExample
                ? `${EXAMPLE_STOP.sourceNote} Coordinates ${formatCoordinate(inputs.lat)}, ${formatCoordinate(inputs.lon)}.`
                : `Custom coordinates ${formatCoordinate(inputs.lat)}, ${formatCoordinate(inputs.lon)}. Entered for this comparison, not tied to a surveyed stop.`}
            </dd>
          </div>
          <div>
            <dt>Proposal</dt>
            <dd>
              Waiting rectangle and roof footprint {formatMeters(inputs.length)} × {formatMeters(inputs.depth)} m;
              roof height {formatMeters(inputs.height)} m; gap {formatMeters(inputs.gap)} m from ground to the
              bottom of a full-depth opaque end panel. Direction A to B is{' '}
              {formatBearingDeg(inputs.bearing)}° clockwise from north: B toward{' '}
              {compassLabel(inputs.bearing)}, A toward {compassLabel(inputs.bearing + 180)}.
            </dd>
          </div>
          <div>
            <dt>Model</dt>
            <dd>
              Ground-only geometry. Roof and panel shadows are projected along the sun vector, unioned, then
              clipped to the waiting rectangle. Surrounding buildings and trees excluded. Does not predict
              thermal comfort. Not an engineering, clearance or safety approval.
            </dd>
          </div>
          <div>
            <dt>Method</dt>
            <dd>
              Mean is the arithmetic mean of unrounded midpoint areas. The lowest sample is earliest on ties.
              Means within 0.01 m² of the best are marked Close mean. Solar position uses SunCalc 1.9.0 with
              azimuth converted clockwise from north; polygon clipping uses polygon-clipping 0.15.7.
            </dd>
          </div>
        </dl>
      </div>
    </details>
  );
}

function formatBearingDeg(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
