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
