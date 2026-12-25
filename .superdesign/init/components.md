# Shared UI Components — Edith

Framework: **Next.js 16.3.4 (App Router)** + React 19.2.8 + TypeScript.
CSS: **Tailwind CSS v4** (CSS-first config via `@theme inline` in `src/app/globals.css`; there is NO `tailwind.config.ts`).
Component library: **none** — every component is hand-written. Icons: `lucide-react`.
Canvas engine: `fabric` v7.4.0. State: `zustand` v5. Persistence: `idb` (IndexedDB).

There is no `src/components/ui/` directory. The reusable primitives below live directly in
`src/components/editor/` alongside the feature panels. All visual styling is inline Tailwind
utility classes — there are no variant helpers, no `cn()`/`clsx` utility, and no CSS modules.

## Primitives

### `src/components/editor/ColorPicker.tsx`

Swatch/inline color picker with hex input and a preset palette. Props: `variant: 'swatch' | 'inline'`, `label`, `value`, `onChange`.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";

const SWATCH_PALETTE: string[] = [
  "#000000", "#404040", "#595959", "#808080", "#A6A6A6", "#D9D9D9", "#FFFFFF",
  "#EF4444", "#F87171", "#EC4899", "#D8B4FE", "#A855F7", "#7C3AED", "#4C1D95",
  "#0D9488", "#38BDF8", "#22D3EE", "#3B82F6", "#4F46E5", "#1E3A8A", "#1800AD",
  "#22C55E", "#84CC16", "#BEF264", "#FACC15", "#FB923C", "#EA580C", "#DC2626",
];

function normalizeHex(input: string): string | null {
  const trimmed = input.trim();
  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) return withHash.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const [r, g, b] = withHash.slice(1).split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

// Most colors this app writes are already hex (every picker here only ever
// emits hex), but a Fabric ActiveSelection can report its own "rgb(...)"
// fill independent of its children's actual colors - display that as hex
// too rather than showing the raw CSS string.
function toDisplayHex(value: string): string {
  const direct = normalizeHex(value);
  if (direct) return direct;
  const rgbMatch = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const [, r, g, b] = rgbMatch;
    const toHex = (n: string) => Number(n).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  }
  return value;
}

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
  variant?: "swatch" | "bar";
}

export default function ColorPicker({ value, onChange, label = "Color", variant = "swatch" }: ColorPickerProps) {
  const displayHex = toDisplayHex(value);
  const [open, setOpen] = useState(false);
  const [hexInput, setHexInput] = useState(displayHex);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nativeInputRef = useRef<HTMLInputElement | null>(null);

  const syncKey = `${displayHex}|${open}`;
  const [lastSyncKey, setLastSyncKey] = useState(syncKey);
  if (syncKey !== lastSyncKey) {
    setLastSyncKey(syncKey);
    setHexInput(displayHex);
  }

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function handleHexInput(raw: string) {
    setHexInput(raw);
    const normalized = normalizeHex(raw);
    if (normalized) onChange(normalized);
  }

  return (
    <div className="relative" ref={containerRef}>
      {variant === "swatch" ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title={label}
          aria-label={label}
          className="h-8 w-8 shrink-0 rounded-full border border-slate-200 shadow-sm"
          style={{ backgroundColor: value }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title={label}
          aria-label={label}
          className="flex h-8 w-full items-center gap-2 rounded-lg border border-slate-200 px-2 text-left transition-colors hover:border-violet-300"
        >
          <span
            className="h-5 w-5 shrink-0 rounded border border-slate-200"
            style={{ backgroundColor: value }}
          />
          <span className="text-sm uppercase text-slate-700">{displayHex}</span>
        </button>
      )}

      {open && (
        <div className="absolute left-0 top-full z-20 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
          <div className="mb-3 flex items-center gap-2">
            <div
              className="h-8 w-8 shrink-0 rounded-lg border border-slate-200"
              style={{ backgroundColor: normalizeHex(hexInput) ?? displayHex }}
            />
            <input
              type="text"
              value={hexInput}
              onChange={(e) => handleHexInput(e.target.value)}
              onBlur={() => setHexInput(displayHex)}
              spellCheck={false}
              placeholder="#000000"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm uppercase text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
            <button
              type="button"
              onClick={() => nativeInputRef.current?.click()}
              title="Custom color"
              aria-label="Custom color"
              className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200"
              style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
            >
              <input
                ref={nativeInputRef}
                type="color"
                value={value}
                onChange={(e) => onChange(e.target.value.toUpperCase())}
                className="absolute -left-1 -top-1 h-10 w-10 cursor-pointer opacity-0"
              />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {SWATCH_PALETTE.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => onChange(swatch)}
                title={swatch}
                aria-label={swatch}
                aria-pressed={value.toUpperCase() === swatch}
                className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                  value.toUpperCase() === swatch ? "border-violet-500 ring-2 ring-violet-200" : "border-slate-200"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

### `src/components/editor/FontSelect.tsx`

Searchable Google-Font dropdown that lazy-loads the font before applying. Props: `value`, `onChange`, `className`.

```tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { GOOGLE_FONTS, loadGoogleFont } from "@/lib/fonts/googleFonts";

const WEB_SAFE_FONTS = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];
const GOOGLE_FONT_SET: ReadonlySet<string> = new Set(GOOGLE_FONTS);

interface FontSelectProps {
  value: string;
  onChange: (fontFamily: string) => void;
  className?: string;
}

export default function FontSelect({ value, onChange, className = "" }: FontSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const trimmed = query.trim().toLowerCase();
  const filteredWebSafe = useMemo(
    () => WEB_SAFE_FONTS.filter((font) => font.toLowerCase().includes(trimmed)),
    [trimmed]
  );
  const filteredGoogle = useMemo(
    () => GOOGLE_FONTS.filter((font) => font.toLowerCase().includes(trimmed)),
    [trimmed]
  );

  function handleSelect(fontFamily: string) {
    onChange(fontFamily);
    setOpen(false);
    setQuery("");
    if (GOOGLE_FONT_SET.has(fontFamily)) {
      loadGoogleFont(fontFamily).then(() => onChange(fontFamily));
    }
  }

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ fontFamily: GOOGLE_FONT_SET.has(value) ? undefined : value }}
        className="flex h-8 w-full items-center justify-between gap-1 rounded-lg border border-slate-200 px-2 text-sm text-slate-700 outline-none transition-colors hover:border-violet-300 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
      >
        <span className="truncate">{value}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 flex max-h-80 w-56 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search fonts"
                className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-1">
            {filteredWebSafe.length === 0 && filteredGoogle.length === 0 && (
              <p className="px-2 py-3 text-center text-xs text-slate-400">No fonts found.</p>
            )}
            {filteredWebSafe.length > 0 && (
              <div className="mb-1">
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Web safe
                </div>
                {filteredWebSafe.map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => handleSelect(font)}
                    style={{ fontFamily: font }}
                    aria-pressed={value === font}
                    className={`flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                      value === font ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            )}
            {filteredGoogle.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Google Fonts
                </div>
                {filteredGoogle.map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => handleSelect(font)}
                    aria-pressed={value === font}
                    className={`flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                      value === font ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
```

### `src/components/editor/ZoomControls.tsx`

Zoom out / range slider / zoom in / percent readout / zoom-to-fit. Lives inside the bottom PageNavigator bar. No props.

```tsx
"use client";

import { Maximize, Minus, Plus } from "lucide-react";
import { useEditorStore, MIN_ZOOM, MAX_ZOOM } from "@/lib/store/editorStore";

export default function ZoomControls() {
  const zoom = useEditorStore((state) => state.zoom);
  const setZoom = useEditorStore((state) => state.setZoom);
  const zoomIn = useEditorStore((state) => state.zoomIn);
  const zoomOut = useEditorStore((state) => state.zoomOut);
  const zoomToFit = useEditorStore((state) => state.zoomToFit);

  const percent = Math.round(zoom * 100);

  return (
    <div className="flex shrink-0 items-center gap-1.5 border-l border-slate-200 px-3">
      <button
        type="button"
        onClick={zoomOut}
        title="Zoom out"
        aria-label="Zoom out"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="range"
        min={Math.round(MIN_ZOOM * 100)}
        max={Math.round(MAX_ZOOM * 100)}
        value={percent}
        onChange={(e) => setZoom(Number(e.target.value) / 100)}
        title={`Zoom: ${percent}%`}
        aria-label="Zoom level"
        className="h-1 w-24 shrink-0 cursor-pointer accent-violet-600"
      />
      <button
        type="button"
        onClick={zoomIn}
        title="Zoom in"
        aria-label="Zoom in"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-500">{percent}%</span>
      <button
        type="button"
        onClick={zoomToFit}
        title="Zoom to fit"
        aria-label="Zoom to fit"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Maximize className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
```

### `src/components/editor/RulerTicks.tsx`

Shared ruler tick renderer + geometry helpers. Exports `RULER_SIZE = 22`, `RulerViewport`, `pickInterval`, `buildTicks`. Renders bare `absolute` divs, so every call site must supply a `relative overflow-hidden` wrapper.

```tsx
// Shared between Canvas.tsx (single-page mode, where the viewport can be
// offset/centered within a padded container) and ContinuousCanvas.tsx
// (continuous-scroll mode, one ruler pair per page, always at offset 0
// since each page's ruler track is sized exactly to its own canvas).
export const RULER_SIZE = 22
export const MIN_LABEL_SPACING_PX = 50
export const NICE_STEPS = [5, 10, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]

export interface RulerViewport {
  scale: number
  offsetX: number
  offsetY: number
  containerWidth: number
  containerHeight: number
}

export function pickInterval(scale: number): number {
  for (const step of NICE_STEPS) {
    if (step * scale >= MIN_LABEL_SPACING_PX) return step
  }
  return NICE_STEPS[NICE_STEPS.length - 1]
}

export function buildTicks(min: number, max: number, interval: number): number[] {
  if (interval <= 0 || max < min) return []
  const start = Math.ceil(min / interval) * interval
  const ticks: number[] = []
  for (let v = start; v <= max; v += interval) {
    ticks.push(v)
  }
  return ticks
}

export function RulerTicks({
  orientation,
  viewport,
}: {
  orientation: 'horizontal' | 'vertical'
  viewport: RulerViewport
}) {
  const { scale } = viewport
  const offset = orientation === 'horizontal' ? viewport.offsetX : viewport.offsetY
  const length = orientation === 'horizontal' ? viewport.containerWidth : viewport.containerHeight

  if (scale <= 0 || length <= 0) return null

  const interval = pickInterval(scale)
  const minorStep = interval / 5
  const minDesign = (0 - offset) / scale
  const maxDesign = (length - offset) / scale
  const majorTicks = buildTicks(minDesign, maxDesign, interval)
  const minorTicks =
    minorStep * scale >= 8
      ? buildTicks(minDesign, maxDesign, minorStep).filter((v) => v % interval !== 0)
      : []

  return (
    <>
      {minorTicks.map((value) => {
        const pos = offset + value * scale
        return (
          <div
            key={`minor-${value}`}
            className="absolute bg-gray-300"
            style={
              orientation === 'horizontal'
                ? { left: pos, width: 1, bottom: 0, height: 6 }
                : { top: pos, height: 1, right: 0, width: 6 }
            }
          />
        )
      })}
      {majorTicks.map((value) => {
        const pos = offset + value * scale
        return (
          <div
            key={`major-${value}`}
            className="absolute bg-gray-400"
            style={
              orientation === 'horizontal'
                ? { left: pos, width: 1, top: 0, bottom: 0 }
                : { top: pos, height: 1, left: 0, right: 0 }
            }
          >
            <span
              className="absolute select-none whitespace-nowrap text-[9px] leading-none text-gray-500"
              style={
                orientation === 'horizontal'
                  ? { left: 3, top: 2 }
                  : {
                      left: 2,
                      top: 3,
                      transform: 'rotate(-90deg)',
                      transformOrigin: 'left top',
                    }
              }
            >
              {value}
            </span>
          </div>
        )
      })}
    </>
  )
}
```
