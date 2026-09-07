"use client";

import type { ChangeEvent } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { GOOGLE_FONTS, loadGoogleFont } from "@/lib/fonts/googleFonts";

const FONT_FAMILIES = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];
const GOOGLE_FONT_SET: ReadonlySet<string> = new Set(GOOGLE_FONTS);

const ALIGN_OPTIONS = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
] as const;

export default function PropertiesPanel() {
  const selected = useEditorStore((state) => state.selected);
  const updateSelected = useEditorStore((state) => state.updateSelected);

  if (!selected) return null;

  const isBold = selected.fontWeight === "bold" || selected.fontWeight === 700;
  const isItalic = selected.fontStyle === "italic";

  const handleFontChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const fontFamily = e.target.value;
    updateSelected({ fontFamily });

    if (GOOGLE_FONT_SET.has(fontFamily)) {
      loadGoogleFont(fontFamily).then(() => {
        if (useEditorStore.getState().selected?.fontFamily === fontFamily) {
          updateSelected({ fontFamily });
        }
      });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-zinc-500">Fill</label>
        <input
          type="color"
          value={selected.fill ?? "#000000"}
          onChange={(e) => updateSelected({ fill: e.target.value })}
          className="h-8 w-full cursor-pointer rounded-md border border-zinc-200"
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-zinc-500">Opacity</label>
          <span className="text-xs text-zinc-400">
            {Math.round(selected.opacity * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={selected.opacity}
          onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
          className="w-full accent-zinc-900"
        />
      </div>

      {selected.stroke !== undefined && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-zinc-500">Stroke</label>
          <input
            type="color"
            value={selected.stroke ?? "#000000"}
            onChange={(e) => updateSelected({ stroke: e.target.value })}
            className="h-8 w-full cursor-pointer rounded-md border border-zinc-200"
          />
        </div>
      )}

      {selected.strokeWidth !== undefined && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-zinc-500">Stroke width</label>
          <input
            type="number"
            min={0}
            value={selected.strokeWidth}
            onChange={(e) => updateSelected({ strokeWidth: Number(e.target.value) })}
            className="w-full rounded-md border border-zinc-200 px-2 py-1 text-sm text-zinc-700"
          />
        </div>
      )}

      {selected.fontFamily !== undefined && (
        <>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-zinc-500">Font</label>
            <select
              value={selected.fontFamily}
              onChange={handleFontChange}
              className="w-full rounded-md border border-zinc-200 px-2 py-1.5 text-sm text-zinc-700"
            >
              <optgroup label="Web safe">
                {FONT_FAMILIES.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Google Fonts">
                {GOOGLE_FONTS.map((font) => (
                  <option key={font} value={font}>
                    {font}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-zinc-500">Font size</label>
            <input
              type="number"
              min={1}
              value={selected.fontSize}
              onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
              className="w-full rounded-md border border-zinc-200 px-2 py-1 text-sm text-zinc-700"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-zinc-500">Style</label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  updateSelected({ fontWeight: isBold ? "normal" : "bold" })
                }
                aria-pressed={isBold}
                title="Bold"
                className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                  isBold
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSelected({ fontStyle: isItalic ? "normal" : "italic" })
                }
                aria-pressed={isItalic}
                title="Italic"
                className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                  isItalic
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                }`}
              >
                <Italic className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-zinc-500">Align</label>
            <div className="flex items-center gap-1">
              {ALIGN_OPTIONS.map(({ value, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateSelected({ textAlign: value })}
                  aria-pressed={selected.textAlign === value}
                  title={`Align ${value}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                    selected.textAlign === value
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-500">
                Letter spacing
              </label>
              <span className="text-xs text-zinc-400">{selected.charSpacing ?? 0}</span>
            </div>
            <input
              type="range"
              min={-200}
              max={800}
              step={10}
              value={selected.charSpacing ?? 0}
              onChange={(e) => updateSelected({ charSpacing: Number(e.target.value) })}
              className="w-full accent-zinc-900"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-500">Line height</label>
              <span className="text-xs text-zinc-400">
                {(selected.lineHeight ?? 1.16).toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={3}
              step={0.05}
              value={selected.lineHeight ?? 1.16}
              onChange={(e) => updateSelected({ lineHeight: Number(e.target.value) })}
              className="w-full accent-zinc-900"
            />
          </div>
        </>
      )}
    </div>
  );
}
