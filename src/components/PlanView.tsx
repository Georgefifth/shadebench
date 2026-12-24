import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { computeAnnotations, computePlanTransform, drawPlanCanvas } from '../lib/planDrawing';
import { buildSiteGeometry } from '../lib/geometry';
import type { ShadeGeometry } from '../lib/geometry';
import type { OptionKey, SiteInputs, Vec2 } from '../lib/types';
import { optionLabel } from '../lib/format';

interface PlanViewProps {
  inputs: SiteInputs;
  shade: ShadeGeometry | null;
  option: OptionKey;
  sampleTimeLabel: string | null;
  sampleArea: number | null;
  caption: string;
}

interface ScreenPoint {
  x: number;
  y: number;
}

function DimensionLine({
  p1,
  p2,
  label,
  tr,
}: {
  p1: Vec2;
  p2: Vec2;
  label: string;
  tr: ReturnType<typeof computePlanTransform>;
}) {
  const [x1, y1] = tr.worldToScreen(p1);
  const [x2, y2] = tr.worldToScreen(p2);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  const nx = -uy;
  const ny = ux;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const chipW = Math.max(48, label.length * 7.3 + 18);
  const chipH = 21;
  const gap = chipW / 2 + 5;
  const slashX = (ux + nx) * 5.2;
  const slashY = (uy + ny) * 5.2;
  const leftEnd: ScreenPoint = { x: cx - ux * gap, y: cy - uy * gap };
  const rightStart: ScreenPoint = { x: cx + ux * gap, y: cy + uy * gap };
  return (
    <g className="dimension-line">
      <line x1={x1} y1={y1} x2={leftEnd.x} y2={leftEnd.y} />
      <line x1={rightStart.x} y1={rightStart.y} x2={x2} y2={y2} />
      <line x1={x1 - slashX} y1={y1 - slashY} x2={x1 + slashX} y2={y1 + slashY} />
      <line x1={x2 - slashX} y1={y2 - slashY} x2={x2 + slashX} y2={y2 + slashY} />
      <g className="dimension-chip">
        <rect x={cx - chipW / 2} y={cy - chipH / 2} width={chipW} height={chipH} rx={6} />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central">
          {label}
        </text>
      </g>
    </g>
  );
}

function WitnessLine({ a, b, tr }: { a: Vec2; b: Vec2; tr: ReturnType<typeof computePlanTransform> }) {
  const [x1, y1] = tr.worldToScreen(a);
  const [x2, y2] = tr.worldToScreen(b);
  return <line className="witness-line" x1={x1} y1={y1} x2={x2} y2={y2} />;
}

function niceScaleMeters(scale: number): number {
  const candidates = [0.25, 0.5, 1, 2, 3, 5];
  let chosen = 0.25;
  for (const candidate of candidates) {
    if (scale * candidate <= 96) chosen = candidate;
  }
  return chosen;
}

export function PlanView({
  inputs,
  shade,
  option,
  sampleTimeLabel,
  sampleArea,
  caption,
}: PlanViewProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const geom = useMemo(() => buildSiteGeometry(inputs), [inputs]);
  const annotations = useMemo(() => computeAnnotations(inputs, geom), [inputs, geom]);
  const tr = useMemo(
    () => computePlanTransform(size.width, size.height, inputs, geom, shade),
    [size.width, size.height, inputs, geom, shade],
  );

  useLayoutEffect(() => {
    const element = wrapRef.current;
    if (!element) return undefined;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || size.width <= 0 || size.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    drawPlanCanvas(canvas, size.width, size.height, dpr, {
      inputs,
      geom,
      shade,
      option,
    });
  }, [size, inputs, geom, shade, option]);

  const hasSize = size.width > 0 && size.height > 0;
  const selectedInstant =
    shade && sampleTimeLabel && sampleArea !== null
      ? `${sampleTimeLabel} · ${optionLabel(option)} · ${sampleArea.toFixed(2)} m²`
      : null;

  const scaleMeters = hasSize ? niceScaleMeters(tr.scale) : 2;
  const barPx = hasSize ? tr.scale * scaleMeters : 80;
  const scaleCardW = barPx + 26;
  const scaleCardX = 12;
  const scaleCardY = size.height - 12 - 34;

  let instantWidth = 0;
  if (selectedInstant) {
    instantWidth = Math.min(size.width - 12 - 58 - 8, selectedInstant.length * 7.0 + 44);
  }

  const tagFor = (key: 'A' | 'B') => {
    const point = key === 'A' ? annotations.aTag : annotations.bTag;
    const [sx, sy] = tr.worldToScreen(point);
    const active = option === key;
    return (
      <g transform={`translate(${sx} ${sy})`} className={`end-tag ${active ? 'is-active' : ''}`}>
        <rect x={-13} y={-12} width={26} height={24} rx={7} />
        <text x={0} y={0} textAnchor="middle" dominantBaseline="central">
          {key}
        </text>
      </g>
    );
  };

  return (
    <div className="plan-canvas-wrap" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="plan-canvas"
        role="img"
        aria-label={caption}
        style={{ width: '100%', height: '100%' }}
      >
        {caption}
      </canvas>
      {hasSize && (
        <svg
          className="plan-overlay"
          viewBox={`0 0 ${size.width} ${size.height}`}
          width={size.width}
          height={size.height}
          aria-hidden="true"
          focusable="false"
        >
          <WitnessLine a={annotations.lengthWitnessA[0]} b={annotations.lengthWitnessA[1]} tr={tr} />
          <WitnessLine a={annotations.lengthWitnessB[0]} b={annotations.lengthWitnessB[1]} tr={tr} />
          <WitnessLine a={annotations.depthWitnessA[0]} b={annotations.depthWitnessA[1]} tr={tr} />
          <WitnessLine a={annotations.depthWitnessB[0]} b={annotations.depthWitnessB[1]} tr={tr} />
          <DimensionLine
            p1={annotations.lengthDimStart}
            p2={annotations.lengthDimEnd}
            label={`${inputs.length.toFixed(2)} m`}
            tr={tr}
          />
          <DimensionLine
            p1={annotations.depthDimStart}
            p2={annotations.depthDimEnd}
            label={`${inputs.depth.toFixed(2)} m`}
            tr={tr}
          />
          {tagFor('A')}
          {tagFor('B')}

          {selectedInstant && (
            <g className="plan-instant-badge">
              <rect x={12} y={10} width={instantWidth} height={26} rx={13} />
              <circle cx={25} cy={23} r={3.3} />
              <text x={34} y={23} dominantBaseline="central">
                {selectedInstant}
              </text>
            </g>
          )}

          <g className="north-badge" transform={`translate(${size.width - 12 - 46} 10)`}>
            <rect x={0} y={0} width={46} height={26} rx={13} />
            <polygon points="12,5.5 7.5,14 12,11.8 16.5,14" />
            <line x1={12} y1={11.5} x2={12} y2={20} />
            <text x={23} y={13} dominantBaseline="central">
              N
            </text>
          </g>

          <g className="scale-bar" transform={`translate(${scaleCardX} ${scaleCardY})`}>
            <rect className="scale-card" x={0} y={0} width={scaleCardW} height={34} rx={8} />
            <rect className="scale-fill" x={13} y={8} width={barPx / 2} height={6} />
            <rect
              className="scale-empty"
              x={13 + barPx / 2}
              y={8}
              width={barPx / 2}
              height={6}
            />
            <line className="scale-tick" x1={13} y1={6} x2={13} y2={16} />
            <line className="scale-tick" x1={13 + barPx / 2} y1={6} x2={13 + barPx / 2} y2={16} />
            <line className="scale-tick" x1={13 + barPx} y1={6} x2={13 + barPx} y2={16} />
            <text className="scale-text" x={13} y={27} textAnchor="start">
              0
            </text>
            <text className="scale-text" x={13 + barPx} y={27} textAnchor="end">
              {scaleMeters} m
            </text>
          </g>
        </svg>
      )}
    </div>
  );
}
