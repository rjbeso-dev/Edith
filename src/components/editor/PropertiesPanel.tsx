"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Circle, Italic, Loader2, Scissors, Square, Triangle } from "lucide-react";
import type { FabricImage } from "fabric";
import { useEditorStore } from "@/lib/store/editorStore";
import { GOOGLE_FONTS, loadGoogleFont } from "@/lib/fonts/googleFonts";
import { removeBackgroundFromActiveImage } from "@/lib/image/backgroundRemoval";
import {
  applyImageAdjustments,
  DEFAULT_IMAGE_ADJUSTMENTS,
  getImageAdjustments,
  type ImageAdjustments,
} from "@/lib/image/filters";
import { getImageClipShape, setImageClipShape, type ImageClipShape } from "@/lib/image/crop";

const FONT_FAMILIES = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];
const GOOGLE_FONT_SET: ReadonlySet<string> = new Set(GOOGLE_FONTS);

const ALIGN_OPTIONS = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
] as const;

const ADJUSTMENT_FIELDS: { key: keyof ImageAdjustments; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Brightness", min: -1, max: 1 },
  { key: "contrast", label: "Contrast", min: -1, max: 1 },
  { key: "saturation", label: "Saturation", min: -1, max: 1 },
  { key: "blur", label: "Blur", min: 0, max: 1 },
];

const ADJUSTMENT_COMMIT_DELAY_MS = 120;

const CROP_SHAPE_OPTIONS: { value: ImageClipShape; label: string; icon?: typeof Circle }[] = [
  { value: "none", label: "None" },
  { value: "circle", label: "Circle", icon: Circle },
  { value: "rounded-rect", label: "Rounded", icon: Square },
  { value: "triangle", label: "Triangle", icon: Triangle },
];

const TOGGLE_BUTTON_BASE =
  "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors";
const TOGGLE_BUTTON_ACTIVE = "border-violet-500 bg-violet-600 text-white";
const TOGGLE_BUTTON_INACTIVE =
  "border-slate-200 text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700";

export default function PropertiesPanel() {
  const selected = useEditorStore((state) => state.selected);
  const updateSelected = useEditorStore((state) => state.updateSelected);
  const canvas = useEditorStore((state) => state.canvas);

  const [isRemovingBackground, setIsRemovingBackground] = useState(false);
  const [backgroundRemovalError, setBackgroundRemovalError] = useState<string | null>(null);
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_IMAGE_ADJUSTMENTS);
  const [clipShape, setClipShape] = useState<ImageClipShape>("none");
  const commitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loadedSelectionKey, setLoadedSelectionKey] = useState<string | null>(null);

  const isImage = selected?.type === "image";
  const selectionKey = isImage ? (selected?.id ?? null) : null;

  useEffect(() => {
    return () => {
      if (commitTimeoutRef.current) {
        clearTimeout(commitTimeoutRef.current);
        commitTimeoutRef.current = null;
      }
    };
  }, [selectionKey]);

  if (selectionKey !== loadedSelectionKey) {
    setLoadedSelectionKey(selectionKey);
    setBackgroundRemovalError(null);

    const activeObject = selectionKey && canvas ? canvas.getActiveObject() : null;
    if (activeObject && activeObject.type === "image") {
      const image = activeObject as FabricImage;
      setAdjustments(getImageAdjustments(image));
      setClipShape(getImageClipShape(image));
    } else {
      setAdjustments(DEFAULT_IMAGE_ADJUSTMENTS);
      setClipShape("none");
    }
  }

  if (!selected) return null;

  const isBold = selected.fontWeight === "bold" || selected.fontWeight === 700;
  const isItalic = selected.fontStyle === "italic";

  const handleRemoveBackground = async () => {
    setBackgroundRemovalError(null);
    setIsRemovingBackground(true);
    try {
      await removeBackgroundFromActiveImage();
    } catch (error) {
      setBackgroundRemovalError(
        error instanceof Error ? error.message : "Background removal failed"
      );
    } finally {
      setIsRemovingBackground(false);
    }
  };

  const handleAdjustmentChange = (key: keyof ImageAdjustments, value: number) => {
    const next = { ...adjustments, [key]: value };
    setAdjustments(next);

    if (commitTimeoutRef.current) clearTimeout(commitTimeoutRef.current);
    commitTimeoutRef.current = setTimeout(() => {
      commitTimeoutRef.current = null;
      applyImageAdjustments(next).catch(() => {});
    }, ADJUSTMENT_COMMIT_DELAY_MS);
  };

  const handleClipShapeChange = (shape: ImageClipShape) => {
    setClipShape(shape);
    setImageClipShape(shape).catch(() => {});
  };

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
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-500">Fill</label>
          {selected.fillType !== undefined && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => updateSelected({ fillType: "solid" })}
                aria-pressed={selected.fillType === "solid"}
                className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                  selected.fillType === "solid" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
                }`}
              >
                Solid
              </button>
              <button
                type="button"
                onClick={() => updateSelected({ fillType: "gradient" })}
                aria-pressed={selected.fillType === "gradient"}
                className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                  selected.fillType === "gradient" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
                }`}
              >
                Gradient
              </button>
            </div>
          )}
        </div>

        {selected.fillType === "gradient" ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={selected.gradientStops?.[0] ?? "#000000"}
                onChange={(e) =>
                  updateSelected({
                    gradientStops: [e.target.value, selected.gradientStops?.[1] ?? "#ffffff"],
                  })
                }
                className="h-8 w-full cursor-pointer rounded-lg border border-slate-200"
              />
              <input
                type="color"
                value={selected.gradientStops?.[1] ?? "#ffffff"}
                onChange={(e) =>
                  updateSelected({
                    gradientStops: [selected.gradientStops?.[0] ?? "#000000", e.target.value],
                  })
                }
                className="h-8 w-full cursor-pointer rounded-lg border border-slate-200"
              />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Angle</span>
                <span className="text-xs text-slate-400">{selected.gradientAngle ?? 0}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={selected.gradientAngle ?? 0}
                onChange={(e) => updateSelected({ gradientAngle: Number(e.target.value) })}
                className="w-full accent-violet-600"
              />
            </div>
          </div>
        ) : (
          <input
            type="color"
            value={selected.fill ?? "#000000"}
            onChange={(e) => updateSelected({ fill: e.target.value })}
            className="h-8 w-full cursor-pointer rounded-lg border border-slate-200"
          />
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-500">Opacity</label>
          <span className="text-xs text-slate-400">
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
          className="w-full accent-violet-600"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-slate-500">Outline</label>
        <input
          type="color"
          value={selected.stroke}
          onChange={(e) => updateSelected({ stroke: e.target.value })}
          className="h-8 w-full cursor-pointer rounded-lg border border-slate-200"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-slate-500">Outline width</label>
        <input
          type="number"
          min={0}
          value={selected.strokeWidth}
          onChange={(e) => updateSelected({ strokeWidth: Number(e.target.value) })}
          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-500">Shadow</label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => updateSelected({ shadow: null })}
              aria-pressed={selected.shadow === null}
              className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                selected.shadow === null ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
              }`}
            >
              Off
            </button>
            <button
              type="button"
              onClick={() =>
                updateSelected({
                  shadow: { color: "#000000", blur: 10, offsetX: 5, offsetY: 5 },
                })
              }
              aria-pressed={selected.shadow !== null}
              className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                selected.shadow !== null ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
              }`}
            >
              On
            </button>
          </div>
        </div>

        {selected.shadow &&
          (() => {
            const shadow = selected.shadow;
            return (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-medium text-slate-500">Shadow color</label>
                  <input
                    type="color"
                    value={shadow.color}
                    onChange={(e) => updateSelected({ shadow: { ...shadow, color: e.target.value } })}
                    className="h-8 w-full cursor-pointer rounded-lg border border-slate-200"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Blur</span>
                    <span className="text-xs text-slate-400">{shadow.blur}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={shadow.blur}
                    onChange={(e) =>
                      updateSelected({ shadow: { ...shadow, blur: Number(e.target.value) } })
                    }
                    className="w-full accent-violet-600"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Offset X</span>
                    <span className="text-xs text-slate-400">{shadow.offsetX}</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={shadow.offsetX}
                    onChange={(e) =>
                      updateSelected({ shadow: { ...shadow, offsetX: Number(e.target.value) } })
                    }
                    className="w-full accent-violet-600"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Offset Y</span>
                    <span className="text-xs text-slate-400">{shadow.offsetY}</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    step={1}
                    value={shadow.offsetY}
                    onChange={(e) =>
                      updateSelected({ shadow: { ...shadow, offsetY: Number(e.target.value) } })
                    }
                    className="w-full accent-violet-600"
                  />
                </div>
              </>
            );
          })()}
      </div>

      {selected.fontFamily !== undefined && (
        <>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-slate-500">Font</label>
            <select
              value={selected.fontFamily}
              onChange={handleFontChange}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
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
            <label className="text-xs font-medium text-slate-500">Font size</label>
            <input
              type="number"
              min={1}
              value={selected.fontSize}
              onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-slate-500">Style</label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  updateSelected({ fontWeight: isBold ? "normal" : "bold" })
                }
                aria-pressed={isBold}
                title="Bold"
                className={`${TOGGLE_BUTTON_BASE} ${isBold ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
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
                className={`${TOGGLE_BUTTON_BASE} ${isItalic ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
              >
                <Italic className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-slate-500">Align</label>
            <div className="flex items-center gap-1">
              {ALIGN_OPTIONS.map(({ value, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updateSelected({ textAlign: value })}
                  aria-pressed={selected.textAlign === value}
                  title={`Align ${value}`}
                  className={`${TOGGLE_BUTTON_BASE} ${
                    selected.textAlign === value ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-500">
                Letter spacing
              </label>
              <span className="text-xs text-slate-400">{selected.charSpacing ?? 0}</span>
            </div>
            <input
              type="range"
              min={-200}
              max={800}
              step={10}
              value={selected.charSpacing ?? 0}
              onChange={(e) => updateSelected({ charSpacing: Number(e.target.value) })}
              className="w-full accent-violet-600"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-500">Line height</label>
              <span className="text-xs text-slate-400">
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
              className="w-full accent-violet-600"
            />
          </div>
        </>
      )}

      {isImage && (
        <>
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
            <label className="text-xs font-medium text-slate-500">Background</label>
            <button
              type="button"
              onClick={handleRemoveBackground}
              disabled={isRemovingBackground}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-slate-200 disabled:hover:bg-transparent disabled:hover:text-slate-700"
            >
              {isRemovingBackground ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
                  Removing background...
                </>
              ) : (
                <>
                  <Scissors className="h-4 w-4" />
                  Remove background
                </>
              )}
            </button>
            {backgroundRemovalError && (
              <p className="text-xs text-red-500">{backgroundRemovalError}</p>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <label className="text-xs font-medium text-slate-500">Adjust</label>
            {ADJUSTMENT_FIELDS.map(({ key, label, min, max }) => (
              <div key={key} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{label}</span>
                  <span className="text-xs text-slate-400">{adjustments[key].toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={0.01}
                  value={adjustments[key]}
                  onChange={(e) => handleAdjustmentChange(key, Number(e.target.value))}
                  className="w-full accent-violet-600"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-slate-500">Crop to shape</label>
            <div className="flex items-center gap-1">
              {CROP_SHAPE_OPTIONS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleClipShapeChange(value)}
                  aria-pressed={clipShape === value}
                  title={label}
                  className={`flex h-8 items-center justify-center rounded-lg border px-2 transition-colors ${
                    Icon ? "w-8" : "flex-1"
                  } ${clipShape === value ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
                >
                  {Icon ? <Icon className="h-4 w-4" /> : <span className="text-xs">{label}</span>}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
