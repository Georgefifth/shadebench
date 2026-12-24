import { useLayoutEffect, useRef } from "react";
import { buildSiteGeometry, shadeForOption } from "../lib/geometry";
import { midpointSample, sunAt } from "../lib/sun";
import type { SiteInputs, Vec2 } from "../lib/types";

type Vertex = [number, number, number];

function render(canvas: HTMLCanvasElement, site: SiteInputs) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { clientWidth: w, clientHeight: h } = canvas;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  ctx.scale(ratio, ratio);
  const { length: l, depth: d, height: z } = site;
  const scale = Math.min(
    w / (l + d * 0.65 + 4.4),
    h / (z + 0.28 * l + 0.48 * d + 1.25),
  );
  const point = ([x, y, alt]: Vertex): Vec2 => [
    w * 0.44 + scale * (x - 0.65 * y),
    h * 0.49 + scale * (0.28 * x + 0.48 * y + 0.5 * z - alt),
  ];
  const shape = (vertices: Vertex[], color: string, stroke = "") => {
    ctx.beginPath();
    vertices.forEach((v) => ctx.lineTo(...point(v)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  };
  function box(
    x: number,
    y: number,
    base: number,
    a: number,
    b: number,
    c: number,
    colors: string[],
  ) {
    const top = base + c;
    shape(
      [
        [x + a, y, base],
        [x + a, y + b, base],
        [x + a, y + b, top],
        [x + a, y, top],
      ],
      colors[1],
    );
    shape(
      [
        [x, y + b, base],
        [x + a, y + b, base],
        [x + a, y + b, top],
        [x, y + b, top],
      ],
      colors[2],
    );
    shape(
      [
        [x, y, top],
        [x + a, y, top],
        [x + a, y + b, top],
        [x, y + b, top],
      ],
      colors[0],
    );
  }
  ctx.fillStyle = "#f6f9fc";
  ctx.fillRect(0, 0, w, h);
  const radius = Math.ceil((w + h) / scale);
  for (let i = -radius; i <= radius; i++) {
    shape(
      [
        [i, -radius, 0],
        [i, radius, 0],
      ],
      "transparent",
      "#dce6ef",
    );
    shape(
      [
        [-radius, i, 0],
        [radius, i, 0],
      ],
      "transparent",
      "#dce6ef",
    );
  }
  const x = -l / 2,
    y = -d / 2;
  const steel = ["#8096aa", "#324e66", "#17324c"];
  const silver = ["#fbfdff", "#b5c7d6", "#8da4b8"];
  const copper = ["#ffbe83", "#b34620", "#e17940"];
  box(x - 1, y - 0.55, -0.18, l + 2.2, d + 1.25, 0.18, silver);
  for (let i = 1; i < 8; i++) {
    const s = x - 1 + ((l + 2.2) * i) / 8;
    shape(
      [
        [s, y - 0.55, 0],
        [s, -y + 0.7, 0],
      ],
      "transparent",
      "#dae3eb",
    );
  }
  const geom = buildSiteGeometry(site);
  const sample = midpointSample(site.date, site.start, 0);
  const sun = sunAt(sample.instantMs, site.lat, site.lon);
  const local = ([east, north]: Vec2): Vertex => [
    east * geom.u[0] + north * geom.u[1],
    east * geom.v[0] + north * geom.v[1],
    0,
  ];
  shape(geom.waitingRing.map(local), "#e1ecf6", "#68849d");
  if (sun.up > 0) {
    const shade = shadeForOption(geom, site, "roof", sun);
    for (const polygon of shade.unionShadow)
      shape(polygon[0].map(local), "#4e82b56b", "#517ba4");
    for (const polygon of shade.overlap) {
      shape(polygon[0].map(local), "#84afd3");
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "#244f77";
      ctx.beginPath();
      for (let i = -h; i < w; i += 6) {
        ctx.moveTo(i, h);
        ctx.lineTo(i + h, 0);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const end of [x, -x]) {
    box(end - 0.055, y, 0, 0.11, 0.1, z, steel);
    box(end - 0.055, y, 0.03, 0.11, d, 0.04, silver);
  }
  const bench = Math.min(l * 0.75, 2.1);
  for (const leg of [-bench * 0.36, bench * 0.36])
    box(leg, y + 0.15, 0, 0.07, 0.34, 0.42, steel);
  for (let j = 0; j < 4; j++)
    box(-bench / 2, y + 0.12 + j * 0.115, 0.42, bench, 0.098, 0.06, copper);
  for (const end of [x, -x]) box(end - 0.055, -y - 0.1, 0, 0.11, 0.1, z, steel);
  box(x, y, z, l, d, 0.1, steel);
  box(x, y, z + 0.1, l, d, 0.035, ["#7095ac", "#3c5e78", "#253e55"]);
  for (let j = 1; j < 10; j++)
    box(x + (l * j) / 10, y, z + 0.135, 0.014, d, 0.012, ["#adc6d5", "#4f7289", "#435969"]);
  box(x, -y, z, 0.35 * l, 0.095, 0.1, copper);
  for (const end of [x, -x]) {
    const [px, py] = point([end, -y, z * 0.55]);
    ctx.fillStyle = "#17324c";
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "white";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(end === x ? "A" : "B", px, py + 5);
  }
}

export function Shelter({ site }: { site: SiteInputs }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => render(canvas, site));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [site]);
  return (
    <div className="plan-canvas-wrap">
      <canvas
        className="plan-canvas shelter-preview"
        ref={ref}
        role="img"
        aria-label="Illustrative shelter with roof shadow. A and B mark the possible panel positions."
      />
    </div>
  );
}
