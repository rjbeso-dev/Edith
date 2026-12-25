"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalSpaceAround,
  Bold,
  CaseSensitive,
  Droplet,
  Italic,
  Layers,
  List,
  Sparkles,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useEditorStore, type SelectedObjectSnapshot } from "@/lib/store/editorStore";
import ColorPicker from "@/components/editor/ColorPicker";
import FontSelect from "@/components/editor/FontSelect";
import PositionPanel from "@/components/editor/PositionPanel";

const ALIGN_OPTIONS = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
] as const;

const TOGGLE_BUTTON_BASE =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors";
const TOGGLE_BUTTON_ACTIVE = "bg-brand-tint text-brand";
const TOGGLE_BUTTON_INACTIVE = "text-ink-2 hover:bg-subtle hover:text-ink active:bg-pressed";

// Only presets achievable with a single Fabric Textbox's own properties
// (fill/stroke/shadow/textBackgroundColor) made the cut, since anything
// needing layered duplicate copies of the text (echo, splice, a glitch RGB
// split) would mean wrapping it in a Group - which is exactly what breaks
// double-click editing, per the font-combo fix earlier.
const TEXT_EFFECT_PRESETS: {
  id: string;
  label: string;
  previewStyle: (fill: string) => CSSProperties;
  apply: (fill: string) => Partial<SelectedObjectSnapshot>;
}[] = [
  {
    id: "none",
    label: "None",
    previewStyle: (fill) => ({ color: fill }),
    apply: () => ({ shadow: null, strokeWidth: 0, textBackgroundColor: "" }),
  },
  {
    id: "drop",
    label: "Drop",
    previewStyle: (fill) => ({ color: fill, textShadow: "2px 2px 4px rgba(0,0,0,0.45)" }),
    apply: () => ({ shadow: { color: "#000000", blur: 6, offsetX: 3, offsetY: 3 }, strokeWidth: 0, textBackgroundColor: "" }),
  },
  {
    id: "glow",
    label: "Glow",
    previewStyle: (fill) => ({ color: fill, textShadow: `0 0 10px ${fill}` }),
    apply: (fill) => ({ shadow: { color: fill, blur: 20, offsetX: 0, offsetY: 0 }, strokeWidth: 0, textBackgroundColor: "" }),
  },
  {
    id: "outline",
    label: "Outline",
    previewStyle: (fill) => ({ color: "#FFFFFF", WebkitTextStroke: `1.5px ${fill}` }) as CSSProperties,
    apply: (fill) => ({ stroke: fill, strokeWidth: 2, shadow: null, textBackgroundColor: "" }),
  },
  {
    id: "hollow",
    label: "Hollow",
    previewStyle: (fill) => ({ color: "transparent", WebkitTextStroke: `1.5px ${fill}` }) as CSSProperties,
    apply: (fill) => ({ fill: "transparent", stroke: fill, strokeWidth: 2, shadow: null, textBackgroundColor: "" }),
  },
  {
    id: "background",
    label: "Background",
    previewStyle: (fill) => ({ color: fill, backgroundColor: "#EDE9FE", padding: "1px 5px", borderRadius: 4 }),
    apply: () => ({ textBackgroundColor: "#EDE9FE", shadow: null, strokeWidth: 0 }),
  },
  {
    id: "neon",
    label: "Neon",
    previewStyle: (fill) =>
      ({ color: "#FFFFFF", WebkitTextStroke: `1px ${fill}`, textShadow: `0 0 6px ${fill}, 0 0 14px ${fill}` }) as CSSProperties,
    apply: (fill) => ({
      fill: "#FFFFFF",
      stroke: fill,
      strokeWidth: 1.5,
      shadow: { color: fill, blur: 20, offsetX: 0, offsetY: 0 },
      textBackgroundColor: "",
    }),
  },
];

type PopoverId = "spacing" | "opacity" | "case" | "position" | "effects";

export default function SelectionToolbar() {
  const selected = useEditorStore((state) => state.selected);
  const updateSelected = useEditorStore((state) => state.updateSelected);
  const setTextCase = useEditorStore((state) => state.setTextCase);
  const toggleBulletList = useEditorStore((state) => state.toggleBulletList);

  const [openPopover, setOpenPopover] = useState<PopoverId | null>(null);
  const [lastSelectedId, setLastSelectedId] = useState(selected?.id);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (selected?.id !== lastSelectedId) {
    setLastSelectedId(selected?.id);
    setOpenPopover(null);
  }

  if (!selected) return null;

  const isText = selected.fontFamily !== undefined;
  const isBold = selected.fontWeight === "bold" || selected.fontWeight === 700;
  const isItalic = selected.fontStyle === "italic";
  const togglePopover = (id: PopoverId) => setOpenPopover((current) => (current === id ? null : id));

  return (
    <div
      ref={containerRef}
      className="thin-scrollbar flex h-12 shrink-0 items-center gap-1.5 overflow-x-auto overflow-y-visible border-b border-hairline bg-surface px-3"
    >
      {isText && (
        <>
          <FontSelect
            className="w-40"
            value={selected.fontFamily ?? ""}
            onChange={(fontFamily) => updateSelected({ fontFamily })}
          />

          <input
            type="number"
            min={1}
            value={selected.fontSize}
            onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
            className="h-8 w-14 shrink-0 rounded-lg border border-hairline px-2 text-center text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />

          <div className="mx-1 h-6 w-px shrink-0 bg-hairline" />
        </>
      )}

      <ColorPicker variant="swatch" label="Color" value={selected.fill ?? "#000000"} onChange={(hex) => updateSelected({ fill: hex })} />

      {isText && (
        <>
          <div className="mx-1 h-6 w-px shrink-0 bg-hairline" />

          <button
            type="button"
            onClick={() => updateSelected({ fontWeight: isBold ? "normal" : "bold" })}
            aria-pressed={isBold}
            title="Bold"
            className={`${TOGGLE_BUTTON_BASE} ${isBold ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => updateSelected({ fontStyle: isItalic ? "normal" : "italic" })}
            aria-pressed={isItalic}
            title="Italic"
            className={`${TOGGLE_BUTTON_BASE} ${isItalic ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => updateSelected({ underline: !selected.underline })}
            aria-pressed={!!selected.underline}
            title="Underline"
            className={`${TOGGLE_BUTTON_BASE} ${selected.underline ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
          >
            <Underline className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => updateSelected({ linethrough: !selected.linethrough })}
            aria-pressed={!!selected.linethrough}
            title="Strikethrough"
            className={`${TOGGLE_BUTTON_BASE} ${selected.linethrough ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
          >
            <Strikethrough className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => togglePopover("case")}
              title="Letter case"
              className={`${TOGGLE_BUTTON_BASE} ${openPopover === "case" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
            >
              <CaseSensitive className="h-4 w-4" />
            </button>
            {openPopover === "case" && (
              <div className="absolute left-0 top-full z-10 mt-2 w-36 rounded-xl border border-hairline bg-white p-1 shadow-lg">
                {(["uppercase", "lowercase", "capitalize"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setTextCase(mode);
                      setOpenPopover(null);
                    }}
                    className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm capitalize text-ink transition-colors hover:bg-subtle hover:text-ink"
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}
          </div>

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

          <button
            type="button"
            onClick={toggleBulletList}
            title="Bulleted list"
            className={`${TOGGLE_BUTTON_BASE} ${TOGGLE_BUTTON_INACTIVE}`}
          >
            <List className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => togglePopover("spacing")}
              title="Spacing"
              className={`${TOGGLE_BUTTON_BASE} ${openPopover === "spacing" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
            >
              <AlignVerticalSpaceAround className="h-4 w-4" />
            </button>
            {openPopover === "spacing" && (
              <div className="absolute left-0 top-full z-10 mt-2 w-56 rounded-xl border border-hairline bg-white p-3 shadow-lg">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-ink-2">Letter spacing</span>
                    <span className="text-xs text-ink-3">{selected.charSpacing ?? 0}</span>
                  </div>
                  <input
                    type="range"
                    min={-200}
                    max={800}
                    step={10}
                    value={selected.charSpacing ?? 0}
                    onChange={(e) => updateSelected({ charSpacing: Number(e.target.value) })}
                    className="w-full accent-brand"
                  />
                </div>
                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-ink-2">Line height</span>
                    <span className="text-xs text-ink-3">{(selected.lineHeight ?? 1.16).toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.05}
                    value={selected.lineHeight ?? 1.16}
                    onChange={(e) => updateSelected({ lineHeight: Number(e.target.value) })}
                    className="w-full accent-brand"
                  />
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <div className="mx-1 h-6 w-px shrink-0 bg-hairline" />

      <div className="relative">
        <button
          type="button"
          onClick={() => togglePopover("opacity")}
          title="Transparency"
          className={`${TOGGLE_BUTTON_BASE} ${openPopover === "opacity" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE}`}
        >
          <Droplet className="h-4 w-4" />
        </button>
        {openPopover === "opacity" && (
          <div className="absolute left-0 top-full z-10 mt-2 w-52 rounded-xl border border-hairline bg-white p-3 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-2">Opacity</span>
              <span className="text-xs text-ink-3">{Math.round(selected.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={selected.opacity}
              onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
              className="mt-2 w-full accent-brand"
            />
          </div>
        )}
      </div>

      {isText ? (
        <div className="relative">
          <button
            type="button"
            onClick={() => togglePopover("effects")}
            title="Effects"
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors ${
              openPopover === "effects" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Effects
          </button>
          {openPopover === "effects" && (
            <div className="absolute left-0 top-full z-10 mt-2 w-60 rounded-xl border border-hairline bg-white p-3 shadow-lg">
              <div className="grid grid-cols-3 gap-2">
                {TEXT_EFFECT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      updateSelected(preset.apply(selected.fill ?? "#000000"));
                      setOpenPopover(null);
                    }}
                    className="flex flex-col items-center gap-1.5 rounded-lg border border-hairline p-2 transition-colors hover:border-brand hover:bg-subtle"
                  >
                    <span
                      className="flex h-10 w-full items-center justify-center rounded bg-subtle text-lg font-bold"
                      style={preset.previewStyle(selected.fill ?? "#000000")}
                    >
                      Ag
                    </span>
                    <span className="text-[11px] font-medium text-ink-2">{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => updateSelected({ shadow: selected.shadow ? null : { color: "#000000", blur: 10, offsetX: 5, offsetY: 5 } })}
          aria-pressed={selected.shadow !== null}
          title="Effects"
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors ${
            selected.shadow !== null ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Effects
        </button>
      )}

      <div className="relative">
        <button
          type="button"
          onClick={() => togglePopover("position")}
          title="Position"
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors ${
            openPopover === "position" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
          }`}
        >
          <Layers className="h-4 w-4" />
          Position
        </button>
        {openPopover === "position" && (
          <div className="popover absolute right-0 top-full z-20 mt-2 w-64 p-3">
            <PositionPanel />
          </div>
        )}
      </div>

    </div>
  );
}
