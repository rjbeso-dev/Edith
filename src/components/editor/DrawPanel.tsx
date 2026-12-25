"use client";

import { Eraser, Pencil } from "lucide-react";
import PanelShell from "@/components/editor/PanelShell";
import { useEditorStore } from "@/lib/store/editorStore";

const SWATCHES = [
  "#1a1a1f",
  "#5f6068",
  "#ffffff",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0891b2",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#78350f",
];

const SIZES = [2, 4, 8, 16, 32];

export default function DrawPanel({ onClose }: { onClose: () => void }) {
  const isDrawingMode = useEditorStore((state) => state.isDrawingMode);
  const setDrawingMode = useEditorStore((state) => state.setDrawingMode);
  const brushColor = useEditorStore((state) => state.brushColor);
  const brushWidth = useEditorStore((state) => state.brushWidth);
  const setBrush = useEditorStore((state) => state.setBrush);

  return (
    <PanelShell title="Draw" onClose={onClose}>
      <div className="flex flex-col gap-5 px-3 pb-4">
        <button
          type="button"
          onClick={() => setDrawingMode(!isDrawingMode)}
          className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
            isDrawingMode
              ? "bg-brand text-white hover:bg-brand-strong"
              : "border border-hairline text-ink hover:bg-subtle"
          }`}
        >
          {isDrawingMode ? <Eraser className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          {isDrawingMode ? "Stop drawing" : "Start drawing"}
        </button>

        <p className="text-[11px] leading-relaxed text-ink-3">
          {isDrawingMode
            ? "Drag on the canvas to draw. Each stroke becomes its own editable layer."
            : "Turn drawing on, then drag across the canvas. Strokes are vector paths you can recolour and move afterwards."}
        </p>

        <div>
          <div className="mb-2 text-xs font-semibold text-ink-2">Brush colour</div>
          <div className="grid grid-cols-6 gap-2">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setBrush({ color: swatch })}
                title={swatch}
                aria-label={`Brush colour ${swatch}`}
                className={`h-8 w-full rounded-lg border transition-transform hover:scale-105 ${
                  brushColor.toLowerCase() === swatch.toLowerCase()
                    ? "border-brand ring-2 ring-brand/30"
                    : "border-hairline"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-ink-2">
            Custom
            <input
              type="color"
              value={brushColor}
              onChange={(e) => setBrush({ color: e.target.value })}
              aria-label="Custom brush colour"
              className="h-8 w-14 cursor-pointer rounded-lg border border-hairline bg-surface p-0.5"
            />
          </label>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-2">Brush size</span>
            <span className="text-xs tabular-nums text-ink-3">{brushWidth}px</span>
          </div>
          <input
            type="range"
            min={1}
            max={60}
            value={brushWidth}
            onChange={(e) => setBrush({ width: Number(e.target.value) })}
            aria-label="Brush size"
            className="w-full"
          />
          <div className="mt-2 flex items-center gap-2">
            {SIZES.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setBrush({ width: size })}
                title={`${size}px`}
                className={`flex h-9 flex-1 items-center justify-center rounded-lg border transition-colors ${
                  brushWidth === size ? "border-brand bg-brand-tint" : "border-hairline hover:bg-subtle"
                }`}
              >
                <span
                  className="rounded-full"
                  style={{
                    width: Math.min(size, 20),
                    height: Math.min(size, 20),
                    backgroundColor: brushColor,
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </PanelShell>
  );
}
