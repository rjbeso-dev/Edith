"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, Type, X } from "lucide-react";
import { useEditorStore, type TextComboLine } from "@/lib/store/editorStore";
import { GOOGLE_FONTS, loadGoogleFont } from "@/lib/fonts/googleFonts";

const WEB_SAFE_FONTS = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];
const GOOGLE_FONT_SET: ReadonlySet<string> = new Set(GOOGLE_FONTS);
const ALL_FONTS = [...WEB_SAFE_FONTS, ...GOOGLE_FONTS];

interface TextPreset {
  label: string;
  sampleText: string;
  fontSize: number;
  fontWeight: string;
  previewClassName: string;
}

const PRESETS: TextPreset[] = [
  {
    label: "Add a heading",
    sampleText: "Add a heading",
    fontSize: 48,
    fontWeight: "700",
    previewClassName: "text-xl font-bold",
  },
  {
    label: "Add a subheading",
    sampleText: "Add a subheading",
    fontSize: 32,
    fontWeight: "600",
    previewClassName: "text-base font-semibold",
  },
  {
    label: "Add body text",
    sampleText: "Add a little bit of body text",
    fontSize: 20,
    fontWeight: "400",
    previewClassName: "text-sm",
  },
];

interface FontCombo {
  id: string;
  lines: TextComboLine[];
}

const FONT_COMBOS: FontCombo[] = [
  {
    id: "join-the-team",
    lines: [
      { text: "JOIN OUR", fontFamily: "Oswald", fontWeight: "700", fontSize: 30, fill: "#0F172A" },
      { text: "TEAM", fontFamily: "Oswald", fontWeight: "700", fontSize: 30, fill: "#0F172A" },
    ],
  },
  {
    id: "fire-away",
    lines: [
      { text: "FIRE", fontFamily: "Montserrat", fontWeight: "800", fontSize: 38, fill: "#F97316" },
      { text: "away", fontFamily: "Poppins", fontWeight: "400", fontSize: 24, fill: "#64748B" },
    ],
  },
  {
    id: "golden-hour",
    lines: [{ text: "GOLDEN HOUR", fontFamily: "Playfair Display", fontWeight: "700", fontSize: 30, fill: "#B45309" }],
  },
  {
    id: "plush-pen",
    lines: [{ text: "plush pen", fontFamily: "Poppins", fontWeight: "700", fontSize: 32, fill: "#EC4899" }],
  },
  {
    id: "engaged",
    lines: [
      { text: "charlie & katie are", fontFamily: "Nunito", fontWeight: "400", fontSize: 15, fill: "#334155" },
      { text: "engaged!", fontFamily: "Playfair Display", fontWeight: "700", fontSize: 34, fill: "#0F172A" },
    ],
  },
  {
    id: "happy-birthday",
    lines: [
      { text: "Happy", fontFamily: "Playfair Display", fontWeight: "400", fontSize: 22, fill: "#334155" },
      { text: "BIRTHDAY", fontFamily: "Oswald", fontWeight: "700", fontSize: 32, fill: "#0F172A" },
    ],
  },
  {
    id: "sweet",
    lines: [{ text: "Sweet", fontFamily: "Playfair Display", fontWeight: "700", fontSize: 38, fill: "#DB2777" }],
  },
  {
    id: "welcome-little-one",
    lines: [
      { text: "welcome", fontFamily: "Nunito", fontWeight: "400", fontSize: 19, fill: "#334155" },
      { text: "little one!", fontFamily: "Poppins", fontWeight: "700", fontSize: 26, fill: "#0F172A" },
    ],
  },
];

const FONT_COMBO_FAMILIES = Array.from(
  new Set(FONT_COMBOS.flatMap((combo) => combo.lines.map((line) => line.fontFamily)))
);

export default function TextPanel({ onClose }: { onClose: () => void }) {
  const addText = useEditorStore((state) => state.addText);
  const addTextCombo = useEditorStore((state) => state.addTextCombo);
  const [query, setQuery] = useState("");

  useEffect(() => {
    FONT_COMBO_FAMILIES.forEach((family) => {
      if (GOOGLE_FONT_SET.has(family)) loadGoogleFont(family).catch(() => {});
    });
  }, []);

  const filteredFonts = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return ALL_FONTS.filter((font) => font.toLowerCase().includes(trimmed));
  }, [query]);

  const isSearching = query.trim().length > 0;

  function handleAddPreset(preset: TextPreset) {
    addText();
    const canvas = useEditorStore.getState().canvas;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;

    obj.set({
      text: preset.sampleText,
      fontSize: preset.fontSize,
      fontWeight: preset.fontWeight,
    });
    canvas.viewportCenterObject(obj);
    canvas.requestRenderAll();
  }

  async function handleAddFont(fontFamily: string) {
    if (GOOGLE_FONT_SET.has(fontFamily)) {
      await loadGoogleFont(fontFamily);
    }

    addText();
    const canvas = useEditorStore.getState().canvas;
    const obj = canvas?.getActiveObject();
    if (!canvas || !obj) return;

    obj.set({ fontFamily });
    canvas.viewportCenterObject(obj);
    canvas.requestRenderAll();
  }

  return (
    <div className="flex h-full w-80 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">Text</h2>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          aria-label="Close"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-slate-200 px-4 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search fonts"
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
        {isSearching ? (
          filteredFonts.length > 0 ? (
            <div className="flex flex-col gap-1">
              {filteredFonts.map((font) => (
                <button
                  key={font}
                  type="button"
                  onClick={() => handleAddFont(font)}
                  style={{ fontFamily: GOOGLE_FONT_SET.has(font) ? undefined : font }}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-left text-sm text-slate-800 transition-colors hover:border-violet-300 hover:bg-violet-50"
                >
                  {font}
                </button>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">No fonts found.</p>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={addText}
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-3 py-2.5 text-sm font-medium text-white shadow-md shadow-violet-500/25 transition-opacity hover:opacity-90"
            >
              <Type className="h-4 w-4" />
              Add a text box
            </button>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-slate-500">Default text styles</p>
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleAddPreset(preset)}
                  className={`rounded-xl border border-slate-200 px-3 py-3 text-left text-slate-800 transition-colors hover:border-violet-300 hover:bg-violet-50 ${preset.previewClassName}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-slate-500">Font combinations</p>
              <div className="grid grid-cols-2 gap-2">
                {FONT_COMBOS.map((combo) => (
                  <button
                    key={combo.id}
                    type="button"
                    onClick={() => addTextCombo(combo.lines)}
                    className="flex min-h-[76px] flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 px-2 py-3 text-center transition-colors hover:border-violet-300 hover:bg-violet-50"
                  >
                    {combo.lines.map((line, index) => (
                      <span
                        key={index}
                        style={{
                          fontFamily: `"${line.fontFamily}"`,
                          fontWeight: line.fontWeight,
                          color: line.fill,
                          fontSize: Math.min(line.fontSize, 20),
                          lineHeight: 1.15,
                        }}
                        className="max-w-full truncate"
                      >
                        {line.text}
                      </span>
                    ))}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
