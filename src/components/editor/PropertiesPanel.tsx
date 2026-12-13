"use client";

import { useEffect, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Check, Circle, Crop, Italic, Loader2, Minus, Plus, Scissors, Square, Triangle, X } from "lucide-react";
import type { FabricImage } from "fabric";
import { useEditorStore } from "@/lib/store/editorStore";
import { removeBackgroundFromActiveImage } from "@/lib/image/backgroundRemoval";
import {
  applyImageAdjustments,
  DEFAULT_IMAGE_ADJUSTMENTS,
  getImageAdjustments,
  type ImageAdjustments,
} from "@/lib/image/filters";
import { getImageClipShape, setImageClipShape, type ImageClipShape } from "@/lib/image/crop";
import ColorPicker from "@/components/editor/ColorPicker";
import FontSelect from "@/components/editor/FontSelect";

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

function TableControls({ rows, cols }: { rows: number; cols: number }) {
  const addTableRow = useEditorStore((state) => state.addTableRow);
  const removeTableRow = useEditorStore((state) => state.removeTableRow);
  const addTableColumn = useEditorStore((state) => state.addTableColumn);
  const removeTableColumn = useEditorStore((state) => state.removeTableColumn);

  const stepperButtonClass =
    "flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-slate-200 disabled:hover:bg-transparent disabled:hover:text-slate-600";

  return (
    <div className="flex flex-col gap-4 border-b border-slate-100 pb-4">
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-slate-500">Rows</label>
        <div className="flex items-center gap-2">
          <button type="button" onClick={removeTableRow} disabled={rows <= 1} title="Remove row" className={stepperButtonClass}>
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-6 text-center text-sm text-slate-700">{rows}</span>
          <button type="button" onClick={addTableRow} title="Add row" className={stepperButtonClass}>
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-slate-500">Columns</label>
        <div className="flex items-center gap-2">
          <button type="button" onClick={removeTableColumn} disabled={cols <= 1} title="Remove column" className={stepperButtonClass}>
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-6 text-center text-sm text-slate-700">{cols}</span>
          <button type="button" onClick={addTableColumn} title="Add column" className={stepperButtonClass}>
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PropertiesPanel() {
  const selected = useEditorStore((state) => state.selected);
  const updateSelected = useEditorStore((state) => state.updateSelected);
  const canvas = useEditorStore((state) => state.canvas);
  const isCropping = useEditorStore((state) => state.isCropping);
  const beginImageCrop = useEditorStore((state) => state.beginImageCrop);
  const applyImageCrop = useEditorStore((state) => state.applyImageCrop);
  const cancelImageCrop = useEditorStore((state) => state.cancelImageCrop);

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
  const isTable = selected.elementKind === "table";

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

  return (
    <div className="flex flex-col gap-5">
      {isTable && <TableControls rows={selected.tableRows ?? 0} cols={selected.tableCols ?? 0} />}

      {!isTable && (
      <>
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
              <div className="flex-1">
                <ColorPicker
                  variant="bar"
                  label="Gradient start"
                  value={selected.gradientStops?.[0] ?? "#000000"}
                  onChange={(hex) =>
                    updateSelected({
                      gradientStops: [hex, selected.gradientStops?.[1] ?? "#FFFFFF"],
                    })
                  }
                />
              </div>
              <div className="flex-1">
                <ColorPicker
                  variant="bar"
                  label="Gradient end"
                  value={selected.gradientStops?.[1] ?? "#FFFFFF"}
                  onChange={(hex) =>
                    updateSelected({
                      gradientStops: [selected.gradientStops?.[0] ?? "#000000", hex],
                    })
                  }
                />
              </div>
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
          <ColorPicker
            variant="bar"
            label="Fill"
            value={selected.fill ?? "#000000"}
            onChange={(hex) => updateSelected({ fill: hex })}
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
        <ColorPicker variant="bar" label="Outline" value={selected.stroke} onChange={(hex) => updateSelected({ stroke: hex })} />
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
                  <ColorPicker
                    variant="bar"
                    label="Shadow color"
                    value={shadow.color}
                    onChange={(hex) => updateSelected({ shadow: { ...shadow, color: hex } })}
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
      </>
      )}

      {selected.fontFamily !== undefined && (
        <>
          <div className="flex flex-col gap-2">
            <label className="text-xs font-medium text-slate-500">Font</label>
            <FontSelect value={selected.fontFamily} onChange={(fontFamily) => updateSelected({ fontFamily })} />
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
            <label className="text-xs font-medium text-slate-500">Crop</label>
            {isCropping ? (
              <>
                <p className="text-xs text-slate-400">Drag the handles, then apply or cancel.</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={cancelImageCrop}
                    className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={applyImageCrop}
                    className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-sm font-medium text-white shadow-md shadow-violet-500/25 transition-opacity hover:opacity-90"
                  >
                    <Check className="h-4 w-4" />
                    Apply crop
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={beginImageCrop}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
              >
                <Crop className="h-4 w-4" />
                Crop image
              </button>
            )}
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
