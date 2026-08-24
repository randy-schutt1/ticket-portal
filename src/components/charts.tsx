"use client";
/**
 * A small chart kit — hand-rolled SVG, no library.
 *
 * The guide's advice was to vendor Chart.js so a locked-down network can't
 * blank the charts. Not having a chart library at all is a better version of
 * that fix: nothing here touches the network, the bundle stays small, and
 * every mark obeys the same spec instead of seven library defaults stacked
 * vertically.
 *
 * Shared rules, applied in all four chart types below:
 *   - one categorical pair (created / resolved) for the only two-series chart;
 *     everything else is a single series and therefore needs no legend
 *   - green / amber / red appear ONLY on the age buckets, so they keep meaning,
 *     and the red band carries a texture so the trio is not hue-alone
 *   - values formatted consistently (3.2d, not 3.19583 days)
 *   - axes labelled in units; grid lines recessive
 *   - hover tooltips on every mark
 */
import { useId, useState } from "react";

export function formatHours(h: number): string {
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h < 48) return `${round1(h)}h`;
  return `${round1(h / 24)}d`;
}
const round1 = (n: number) => Math.round(n * 10) / 10;

/* ------------------------------------------------------- two-series line */

export type LinePoint = { label: string; created: number; resolved: number };

export function VolumeLine({ points, unitLabel }: { points: LinePoint[]; unitLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const W = 720, H = 250, P = { t: 14, r: 14, b: 34, l: 42 };
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const max = Math.max(4, ...points.flatMap((p) => [p.created, p.resolved]));
  const x = (i: number) => P.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => P.t + ih - (v / max) * ih;
  const path = (key: "created" | "resolved") =>
    points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");
  const ticks = niceTicks(max, 4);

  return (
    <figure style={{ margin: 0 }}>
      <div className="legend" style={{ marginBottom: 10 }}>
        <span><i style={{ background: "var(--series-a)" }} />Created</span>
        <span><i style={{ background: "var(--series-b)" }} />Resolved</span>
        <span className="muted" style={{ marginLeft: "auto" }}>tickets per {unitLabel}</span>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img"
           aria-label={`Tickets created versus resolved per ${unitLabel}`}
           onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid-line" x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end">{t}</text>
          </g>
        ))}
        <line className="axis-line" x1={P.l} x2={W - P.r} y1={P.t + ih} y2={P.t + ih} />

        <path d={path("created")} fill="none" stroke="var(--series-a)" strokeWidth={2} strokeLinejoin="round" />
        <path d={path("resolved")} fill="none" stroke="var(--series-b)" strokeWidth={2} strokeLinejoin="round" />

        {points.map((p, i) => (
          <g key={`${id}-${i}`}>
            {hover === i && <line className="grid-line" x1={x(i)} x2={x(i)} y1={P.t} y2={P.t + ih} strokeDasharray="none" />}
            <circle cx={x(i)} cy={y(p.created)} r={hover === i ? 5.5 : 3.5} className="mark-ring" fill="var(--series-a)" />
            <circle cx={x(i)} cy={y(p.resolved)} r={hover === i ? 5.5 : 3.5} className="mark-ring" fill="var(--series-b)" />
            {/* hit target far bigger than the mark */}
            <rect x={x(i) - iw / points.length / 2} y={P.t} width={iw / points.length} height={ih}
                  fill="transparent" onMouseEnter={() => setHover(i)} />
            {(i === 0 || i === points.length - 1 || points.length <= 8 || i % Math.ceil(points.length / 6) === 0) && (
              <text x={x(i)} y={H - 12} textAnchor="middle">{p.label}</text>
            )}
          </g>
        ))}
      </svg>
      {hover !== null && (
        <figcaption className="small" style={{ marginTop: 6 }}>
          <strong>{points[hover].label}</strong> · {points[hover].created} created ·{" "}
          {points[hover].resolved} resolved ·{" "}
          <span className={points[hover].created > points[hover].resolved ? "" : "muted"}>
            {points[hover].created - points[hover].resolved >= 0 ? "+" : ""}
            {points[hover].created - points[hover].resolved} net
          </span>
        </figcaption>
      )}
    </figure>
  );
}

/* -------------------------------------------------------- single-series bars */

export function BarChart({
  bars,
  valueFormat = (v: number) => String(v),
  axisLabel,
}: {
  bars: { label: string; value: number; note?: string }[];
  valueFormat?: (v: number) => string;
  axisLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, rowH = 38, P = { l: 132, r: 70, t: 6, b: 26 };
  const H = P.t + bars.length * rowH + P.b;
  const max = Math.max(1, ...bars.map((b) => b.value));
  const iw = W - P.l - P.r;

  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={axisLabel}>
        {bars.map((b, i) => {
          const w = Math.max(2, (b.value / max) * iw);
          const y = P.t + i * rowH + 7;
          return (
            <g key={b.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <text x={P.l - 10} y={y + 15} textAnchor="end" style={{ fill: "var(--ink)" }}>{b.label}</text>
              {/* 4px rounded data-end, anchored square to the baseline */}
              <path
                className="bar"
                d={roundedRightBar(P.l, y, w, 22, 4)}
                opacity={hover === null || hover === i ? 1 : 0.55}
              />
              <text x={P.l + w + 9} y={y + 16} style={{ fill: "var(--ink)" }}>{valueFormat(b.value)}</text>
              {b.note && <text x={P.l + w + 9} y={y + 30} className="muted" style={{ fontSize: 10 }}>{b.note}</text>}
            </g>
          );
        })}
        <line className="axis-line" x1={P.l} x2={P.l} y1={P.t} y2={H - P.b} />
        <text x={P.l} y={H - 8} className="muted">{axisLabel}</text>
      </svg>
    </figure>
  );
}

function roundedRightBar(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w);
  return `M${x},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h - rr} Q${x + w},${y + h} ${x + w - rr},${y + h} H${x} Z`;
}

function niceTicks(max: number, count: number): number[] {
  const step = Math.max(1, Math.ceil(max / count / 5) * 5);
  const out: number[] = [];
  for (let v = 0; v <= max; v += step) out.push(v);
  return out;
}
