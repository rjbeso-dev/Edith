/**
 * Chart elements, built as plain SVG so they travel through the editor's
 * existing SVG-graphic pipeline: Fabric parses them into real vector objects
 * the user can recolour, ungroup and export at any resolution. Nothing here
 * touches the DOM or a charting library.
 *
 * Only presentation attributes are used - Fabric's SVG parser does not apply
 * CSS rules from a <style> block.
 */

export type ChartType = "bar" | "bar-horizontal" | "line" | "area" | "pie" | "donut";

export interface ChartDatum {
  label: string;
  value: number;
}

export interface ChartSpec {
  type: ChartType;
  data: ChartDatum[];
  palette: string[];
  showValues: boolean;
  showLabels: boolean;
}

export const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: "bar", label: "Bar" },
  { id: "bar-horizontal", label: "Horizontal bar" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "pie", label: "Pie" },
  { id: "donut", label: "Donut" },
];

export const CHART_PALETTES: { id: string; label: string; colors: string[] }[] = [
  { id: "violet", label: "Violet", colors: ["#7c3aed", "#a78bfa", "#c4b5fd", "#ddd6fe", "#ede9fe"] },
  { id: "ocean", label: "Ocean", colors: ["#0e7490", "#0891b2", "#22d3ee", "#67e8f9", "#a5f3fc"] },
  { id: "sunset", label: "Sunset", colors: ["#c2410c", "#ea580c", "#f97316", "#fb923c", "#fdba74"] },
  { id: "forest", label: "Forest", colors: ["#166534", "#16a34a", "#4ade80", "#86efac", "#bbf7d0"] },
  { id: "mono", label: "Mono", colors: ["#1a1a1f", "#4b4b55", "#7a7a85", "#a9a9b4", "#d4d4da"] },
];

export const DEFAULT_CHART_DATA: ChartDatum[] = [
  { label: "Jan", value: 42 },
  { label: "Feb", value: 68 },
  { label: "Mar", value: 55 },
  { label: "Apr", value: 83 },
  { label: "May", value: 71 },
];

const CARTESIAN_WIDTH = 640;
const CARTESIAN_HEIGHT = 420;
const RADIAL_SIZE = 460;
const AXIS_COLOR = "#c9cad1";
const LABEL_COLOR = "#5f6068";
const VALUE_COLOR = "#1a1a1f";
const FONT = "Poppins, sans-serif";
const PAD_LEFT = 56;
const PAD_RIGHT = 24;
const PAD_TOP = 28;
const PAD_BOTTOM = 48;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function text(
  content: string,
  x: number,
  y: number,
  options: { size?: number; fill?: string; anchor?: "start" | "middle" | "end"; weight?: number } = {},
): string {
  const { size = 13, fill = LABEL_COLOR, anchor = "middle", weight = 400 } = options;
  return (
    `<text x="${round(x)}" y="${round(y)}" font-family="${FONT}" font-size="${size}" ` +
    `font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escapeXml(content)}</text>`
  );
}

function paletteColor(palette: string[], index: number): string {
  return palette[index % palette.length];
}

// A "nice" axis maximum so gridlines land on round numbers instead of on
// whatever the tallest bar happens to be.
function niceMax(maxValue: number): number {
  if (maxValue <= 0) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function gridlines(max: number, plotTop: number, plotBottom: number, plotLeft: number, plotRight: number): string {
  const lines: string[] = [];
  const steps = 4;
  for (let i = 0; i <= steps; i += 1) {
    const value = (max / steps) * i;
    const y = plotBottom - ((plotBottom - plotTop) * i) / steps;
    lines.push(
      `<line x1="${plotLeft}" y1="${round(y)}" x2="${plotRight}" y2="${round(y)}" ` +
        `stroke="${AXIS_COLOR}" stroke-width="1" />`,
    );
    lines.push(text(String(Math.round(value)), plotLeft - 10, round(y) + 4, { size: 12, anchor: "end" }));
  }
  return lines.join("");
}

function buildBar(spec: ChartSpec, horizontal: boolean): string {
  const { data, palette, showValues, showLabels } = spec;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const parts: string[] = [];

  if (horizontal) {
    const plotLeft = PAD_LEFT + 28;
    const plotRight = CARTESIAN_WIDTH - PAD_RIGHT;
    const plotTop = PAD_TOP;
    const plotBottom = CARTESIAN_HEIGHT - PAD_BOTTOM;
    const band = (plotBottom - plotTop) / data.length;
    const barHeight = band * 0.62;

    parts.push(
      `<line x1="${plotLeft}" y1="${plotTop}" x2="${plotLeft}" y2="${plotBottom}" stroke="${AXIS_COLOR}" stroke-width="1" />`,
    );

    data.forEach((datum, index) => {
      const width = max === 0 ? 0 : ((plotRight - plotLeft) * datum.value) / max;
      const y = plotTop + band * index + (band - barHeight) / 2;
      parts.push(
        `<rect x="${plotLeft}" y="${round(y)}" width="${round(width)}" height="${round(barHeight)}" ` +
          `rx="4" fill="${paletteColor(palette, index)}" />`,
      );
      if (showLabels) {
        parts.push(text(datum.label, plotLeft - 10, round(y + barHeight / 2 + 4), { anchor: "end" }));
      }
      if (showValues) {
        parts.push(
          text(String(datum.value), round(plotLeft + width + 8), round(y + barHeight / 2 + 4), {
            anchor: "start",
            fill: VALUE_COLOR,
            weight: 500,
          }),
        );
      }
    });
    return parts.join("");
  }

  const plotLeft = PAD_LEFT;
  const plotRight = CARTESIAN_WIDTH - PAD_RIGHT;
  const plotTop = PAD_TOP;
  const plotBottom = CARTESIAN_HEIGHT - PAD_BOTTOM;
  const band = (plotRight - plotLeft) / data.length;
  const barWidth = band * 0.58;

  parts.push(gridlines(max, plotTop, plotBottom, plotLeft, plotRight));

  data.forEach((datum, index) => {
    const height = max === 0 ? 0 : ((plotBottom - plotTop) * datum.value) / max;
    const x = plotLeft + band * index + (band - barWidth) / 2;
    const y = plotBottom - height;
    parts.push(
      `<rect x="${round(x)}" y="${round(y)}" width="${round(barWidth)}" height="${round(height)}" ` +
        `rx="4" fill="${paletteColor(palette, index)}" />`,
    );
    if (showLabels) {
      parts.push(text(datum.label, round(x + barWidth / 2), plotBottom + 22));
    }
    if (showValues) {
      parts.push(
        text(String(datum.value), round(x + barWidth / 2), round(y - 8), {
          fill: VALUE_COLOR,
          weight: 500,
        }),
      );
    }
  });
  return parts.join("");
}

function buildLine(spec: ChartSpec, filled: boolean): string {
  const { data, palette, showValues, showLabels } = spec;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const plotLeft = PAD_LEFT;
  const plotRight = CARTESIAN_WIDTH - PAD_RIGHT;
  const plotTop = PAD_TOP;
  const plotBottom = CARTESIAN_HEIGHT - PAD_BOTTOM;
  // A single point has no span to divide, so pin it to the middle instead of
  // dividing by zero.
  const step = data.length > 1 ? (plotRight - plotLeft) / (data.length - 1) : 0;
  const color = paletteColor(palette, 0);

  const points = data.map((datum, index) => {
    const x = data.length > 1 ? plotLeft + step * index : (plotLeft + plotRight) / 2;
    const y = plotBottom - (max === 0 ? 0 : ((plotBottom - plotTop) * datum.value) / max);
    return { x, y, datum };
  });

  const parts: string[] = [gridlines(max, plotTop, plotBottom, plotLeft, plotRight)];

  if (filled) {
    const area =
      `M ${round(points[0].x)} ${round(plotBottom)} ` +
      points.map((p) => `L ${round(p.x)} ${round(p.y)}`).join(" ") +
      ` L ${round(points[points.length - 1].x)} ${round(plotBottom)} Z`;
    parts.push(`<path d="${area}" fill="${color}" fill-opacity="0.18" stroke="none" />`);
  }

  parts.push(
    `<polyline points="${points.map((p) => `${round(p.x)},${round(p.y)}`).join(" ")}" ` +
      `fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />`,
  );

  points.forEach((point, index) => {
    parts.push(
      `<circle cx="${round(point.x)}" cy="${round(point.y)}" r="5" fill="#ffffff" stroke="${color}" stroke-width="3" />`,
    );
    if (showLabels) parts.push(text(point.datum.label, round(point.x), plotBottom + 22));
    if (showValues) {
      parts.push(
        text(String(point.datum.value), round(point.x), round(point.y - 14), {
          fill: VALUE_COLOR,
          weight: 500,
        }),
      );
    }
    void index;
  });

  return parts.join("");
}

function arcPath(cx: number, cy: number, outer: number, inner: number, start: number, end: number): string {
  const largeArc = end - start > Math.PI ? 1 : 0;
  const x1 = cx + outer * Math.cos(start);
  const y1 = cy + outer * Math.sin(start);
  const x2 = cx + outer * Math.cos(end);
  const y2 = cy + outer * Math.sin(end);

  if (inner <= 0) {
    return `M ${cx} ${cy} L ${round(x1)} ${round(y1)} A ${outer} ${outer} 0 ${largeArc} 1 ${round(x2)} ${round(y2)} Z`;
  }

  const x3 = cx + inner * Math.cos(end);
  const y3 = cy + inner * Math.sin(end);
  const x4 = cx + inner * Math.cos(start);
  const y4 = cy + inner * Math.sin(start);
  return (
    `M ${round(x1)} ${round(y1)} A ${outer} ${outer} 0 ${largeArc} 1 ${round(x2)} ${round(y2)} ` +
    `L ${round(x3)} ${round(y3)} A ${inner} ${inner} 0 ${largeArc} 0 ${round(x4)} ${round(y4)} Z`
  );
}

function buildRadial(spec: ChartSpec, donut: boolean): string {
  const { data, palette, showValues, showLabels } = spec;
  const total = data.reduce((sum, datum) => sum + Math.max(datum.value, 0), 0);
  const cx = RADIAL_SIZE / 2;
  const cy = RADIAL_SIZE / 2;
  const outer = RADIAL_SIZE / 2 - 56;
  const inner = donut ? outer * 0.58 : 0;
  const parts: string[] = [];

  // Every slice of a zero-total chart would be degenerate; show the ring
  // outline instead of emitting invalid paths.
  if (total <= 0) {
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${outer}" fill="none" stroke="${AXIS_COLOR}" stroke-width="2" />`,
    );
    return parts.join("");
  }

  let angle = -Math.PI / 2;
  data.forEach((datum, index) => {
    const share = Math.max(datum.value, 0) / total;
    const sweep = share * Math.PI * 2;
    const end = angle + sweep;
    parts.push(
      `<path d="${arcPath(cx, cy, outer, inner, angle, end)}" fill="${paletteColor(palette, index)}" ` +
        `stroke="#ffffff" stroke-width="2" />`,
    );

    const mid = angle + sweep / 2;
    const labelRadius = donut ? (outer + inner) / 2 : outer * 0.66;
    if (showValues && share > 0.04) {
      parts.push(
        text(`${Math.round(share * 100)}%`, cx + labelRadius * Math.cos(mid), cy + labelRadius * Math.sin(mid) + 4, {
          fill: "#ffffff",
          weight: 600,
        }),
      );
    }
    if (showLabels) {
      const outside = outer + 22;
      const lx = cx + outside * Math.cos(mid);
      const ly = cy + outside * Math.sin(mid) + 4;
      parts.push(text(datum.label, lx, ly, { size: 12, anchor: Math.cos(mid) < -0.1 ? "end" : Math.cos(mid) > 0.1 ? "start" : "middle" }));
    }
    angle = end;
  });

  if (donut) {
    parts.push(text(String(Math.round(total)), cx, cy + 6, { size: 26, fill: VALUE_COLOR, weight: 600 }));
  }

  return parts.join("");
}

export function buildChartSvg(spec: ChartSpec): string {
  const radial = spec.type === "pie" || spec.type === "donut";
  const width = radial ? RADIAL_SIZE : CARTESIAN_WIDTH;
  const height = radial ? RADIAL_SIZE : CARTESIAN_HEIGHT;

  let body: string;
  switch (spec.type) {
    case "bar-horizontal":
      body = buildBar(spec, true);
      break;
    case "line":
      body = buildLine(spec, false);
      break;
    case "area":
      body = buildLine(spec, true);
      break;
    case "pie":
      body = buildRadial(spec, false);
      break;
    case "donut":
      body = buildRadial(spec, true);
      break;
    case "bar":
    default:
      body = buildBar(spec, false);
      break;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}">${body}</svg>`
  );
}

/** Parses the panel's textarea ("Label, value" per line) into chart data. */
export function parseChartData(raw: string): ChartDatum[] {
  const rows: ChartDatum[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const separator = trimmed.lastIndexOf(",");
    if (separator === -1) continue;
    const label = trimmed.slice(0, separator).trim();
    const value = Number(trimmed.slice(separator + 1).trim());
    if (!label || !Number.isFinite(value)) continue;
    rows.push({ label, value });
  }
  return rows;
}

export function serializeChartData(data: ChartDatum[]): string {
  return data.map((datum) => `${datum.label}, ${datum.value}`).join("\n");
}
