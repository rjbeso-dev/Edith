"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalSpaceAround,
  Bold,
  BringToFront,
  CaseSensitive,
  Droplet,
  Italic,
  Layers,
  List,
  MoveDown,
  MoveUp,
  SendToBack,
  Sparkles,
  Strikethrough,
  Underline,
} from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { GOOGLE_FONTS, loadGoogleFont } from "@/lib/fonts/googleFonts";

const FONT_FAMILIES = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];
const GOOGLE_FONT_SET: ReadonlySet<string> = new Set(GOOGLE_FONTS);

const ALIGN_OPTIONS = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
] as const;

const TOGGLE_BUTTON_BASE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors";
const TOGGLE_BUTTON_ACTIVE = "border-violet-500 bg-violet-600 text-white";
const TOGGLE_BUTTON_INACTIVE =
  "border-transparent text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700";

type PopoverId = "spacing" | "opacity" | "case" | "position";

export default function SelectionToolbar() {
  const selected = useEditorStore((state) => state.selected);
  const updateSelected = useEditorStore((state) => state.updateSelected);
  const setTextCase = useEditorStore((state) => state.setTextCase);
  const toggleBulletList = useEditorStore((state) => state.toggleBulletList);
  const bringForward = useEditorStore((state) => state.bringForward);
  const sendBackward = useEditorStore((state) => state.sendBackward);
  const bringToFront = useEditorStore((state) => state.bringToFront);
  const sendToBack = useEditorStore((state) => state.sendToBack);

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
    <div
      ref={containerRef}
      className="flex h-12 shrink-0 items-center gap-1 overflow-visible border-b border-slate-200 bg-white px-3 shadow-sm"
    >
      {isText && (
        <>
          <select
            value={selected.fontFamily}
            onChange={handleFontChange}
            className="h-8 shrink-0 rounded-lg border border-slate-200 px-2 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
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

          <input
            type="number"
            min={1}
            value={selected.fontSize}
            onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
            className="h-8 w-14 shrink-0 rounded-lg border border-slate-200 px-2 text-center text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />

          <div className="mx-1 h-6 w-px shrink-0 bg-slate-200" />
        </>
      )}

      <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-slate-200">
        <input
          type="color"
          value={selected.fill ?? "#000000"}
          onChange={(e) => updateSelected({ fill: e.target.value })}
          title="Color"
          className="absolute -left-1 -top-1 h-10 w-10 cursor-pointer"
        />
      </div>

      {isText && (
        <>
          <div className="mx-1 h-6 w-px shrink-0 bg-slate-200" />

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
              <div className="absolute left-0 top-full z-10 mt-2 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                {(["uppercase", "lowercase", "capitalize"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setTextCase(mode);
                      setOpenPopover(null);
                    }}
                    className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm capitalize text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700"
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
              <div className="absolute left-0 top-full z-10 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Letter spacing</span>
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
                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Line height</span>
                    <span className="text-xs text-slate-400">{(selected.lineHeight ?? 1.16).toFixed(2)}</span>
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
              </div>
            )}
          </div>
        </>
      )}

      <div className="mx-1 h-6 w-px shrink-0 bg-slate-200" />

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
          <div className="absolute left-0 top-full z-10 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">Opacity</span>
              <span className="text-xs text-slate-400">{Math.round(selected.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={selected.opacity}
              onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
              className="mt-2 w-full accent-violet-600"
            />
          </div>
        )}
      </div>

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

      <div className="relative">
        <button
          type="button"
          onClick={() => togglePopover("position")}
          title="Position"
          className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors ${
            openPopover === "position" ? TOGGLE_BUTTON_ACTIVE : TOGGLE_BUTTON_INACTIVE
          }`}
        >
          <Layers className="h-4 w-4" />
          Position
        </button>
        {openPopover === "position" && (
          <div className="absolute right-0 top-full z-10 mt-2 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
            <button
              type="button"
              onClick={() => {
                bringToFront();
                setOpenPopover(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700"
            >
              <BringToFront className="h-4 w-4" />
              Bring to front
            </button>
            <button
              type="button"
              onClick={() => {
                bringForward();
                setOpenPopover(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700"
            >
              <MoveUp className="h-4 w-4" />
              Forward
            </button>
            <button
              type="button"
              onClick={() => {
                sendBackward();
                setOpenPopover(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700"
            >
              <MoveDown className="h-4 w-4" />
              Backward
            </button>
            <button
              type="button"
              onClick={() => {
                sendToBack();
                setOpenPopover(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700"
            >
              <SendToBack className="h-4 w-4" />
              Send to back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
