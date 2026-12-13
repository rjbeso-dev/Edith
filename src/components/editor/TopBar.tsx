"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Download, FolderOpen, Loader2, Maximize2, Play, Redo2, Save, Search, Undo2 } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";
import DesignGallery from "@/components/editor/DesignGallery";
import ExportModal from "@/components/editor/ExportModal";
import PresentMode from "@/components/editor/PresentMode";

const SAVED_FLASH_MS = 1500;

interface SizePreset {
  label: string;
  width: number;
  height: number;
}

interface SizeCategory {
  label: string;
  presets: SizePreset[];
}

const SIZE_CATEGORIES: SizeCategory[] = [
  {
    label: "Social media",
    presets: [
      { label: "Instagram Post", width: 1080, height: 1080 },
      { label: "Instagram Story", width: 1080, height: 1920 },
      { label: "Facebook Post", width: 1200, height: 630 },
      { label: "Facebook Cover", width: 820, height: 312 },
      { label: "X (Twitter) Post", width: 1600, height: 900 },
      { label: "LinkedIn Post", width: 1200, height: 1200 },
      { label: "Pinterest Pin", width: 1000, height: 1500 },
      { label: "YouTube Thumbnail", width: 1280, height: 720 },
    ],
  },
  {
    label: "Documents",
    presets: [
      { label: "A4", width: 794, height: 1123 },
      { label: "Letter", width: 816, height: 1056 },
      { label: "Legal", width: 816, height: 1344 },
    ],
  },
  {
    label: "Print & branding",
    presets: [
      { label: "Business Card", width: 336, height: 192 },
      { label: "Poster", width: 1728, height: 2304 },
      { label: "Logo", width: 500, height: 500 },
    ],
  },
  {
    label: "Presentation",
    presets: [{ label: "Widescreen", width: 1920, height: 1080 }],
  },
];

const SIZE_PRESETS: SizePreset[] = SIZE_CATEGORIES.flatMap((category) => category.presets);

export default function TopBar() {
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const setCanvasSize = useEditorStore((state) => state.setCanvasSize);

  const saveCurrentDesign = useDesignStore((state) => state.saveCurrentDesign);
  const currentDesignName = useDesignStore((state) => state.currentDesignName);

  const [menuOpen, setMenuOpen] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customWidth, setCustomWidth] = useState(String(canvasSize.width));
  const [customHeight, setCustomHeight] = useState(String(canvasSize.height));
  const [sizeQuery, setSizeQuery] = useState("");
  const menuRef = useRef<HTMLDivElement | null>(null);

  const filteredCategories = useMemo(() => {
    const trimmed = sizeQuery.trim().toLowerCase();
    if (!trimmed) return SIZE_CATEGORIES;
    return SIZE_CATEGORIES.map((category) => ({
      ...category,
      presets: category.presets.filter((preset) => preset.label.toLowerCase().includes(trimmed)),
    })).filter((category) => category.presets.length > 0);
  }, [sizeQuery]);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);

  const activePreset = SIZE_PRESETS.find(
    (preset) =>
      preset.width === canvasSize.width && preset.height === canvasSize.height,
  );
  const sizeLabel = activePreset
    ? activePreset.label
    : `Custom (${canvasSize.width}×${canvasSize.height})`;

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
        setCustomMode(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function openCustom() {
    setCustomWidth(String(canvasSize.width));
    setCustomHeight(String(canvasSize.height));
    setCustomMode(true);
  }

  function applyCustomSize() {
    const width = Math.round(Number(customWidth));
    const height = Math.round(Number(customHeight));
    if (!Number.isFinite(width) || !Number.isFinite(height)) return;
    if (width <= 0 || height <= 0) return;
    setCanvasSize(width, height);
    setMenuOpen(false);
    setCustomMode(false);
  }

  async function handleSave() {
    if (saveState === "saving") return;
    setSaveState("saving");
    try {
      await saveCurrentDesign();
      setSaveState("saved");
      setTimeout(() => setSaveState("idle"), SAVED_FLASH_MS);
    } catch {
      setSaveState("idle");
    }
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-sm">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-xl font-bold tracking-tight text-transparent">
            Edith
          </span>
          <span className="text-slate-300">/</span>
          <span
            title={currentDesignName}
            className="max-w-[16rem] truncate text-sm text-slate-500"
          >
            {currentDesignName}
          </span>
        </div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            title={sizeLabel}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:bg-violet-100"
          >
            <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
            Resize
          </button>
          {menuOpen && (
            <div className="absolute left-0 top-full z-10 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              {!customMode ? (
                <>
                  <div className="px-1.5 pb-1.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={sizeQuery}
                        onChange={(e) => setSizeQuery(e.target.value)}
                        placeholder="Search sizes"
                        className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                      />
                    </div>
                  </div>
                  <div className="px-2.5 pb-1 text-xs text-slate-400">
                    {sizeLabel} · {canvasSize.width}×{canvasSize.height}
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {filteredCategories.length === 0 && (
                      <p className="px-2.5 py-3 text-center text-xs text-slate-400">No sizes found.</p>
                    )}
                    {filteredCategories.map((category) => (
                      <div key={category.label} className="mb-1">
                        <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          {category.label}
                        </div>
                        {category.presets.map((preset) => {
                          const isActive =
                            preset.width === canvasSize.width &&
                            preset.height === canvasSize.height;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setCanvasSize(preset.width, preset.height);
                                setMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                                isActive
                                  ? "bg-violet-50 text-violet-700"
                                  : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                              }`}
                            >
                              <span>{preset.label}</span>
                              <span className="text-xs text-slate-400">
                                {preset.width}×{preset.height}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={openCustom}
                    className={`mt-1 flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                      !activePreset
                        ? "bg-violet-50 text-violet-700"
                        : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    Custom
                  </button>
                </>
              ) : (
                <div className="p-2">
                  <div className="mb-2 flex items-center gap-2">
                    <label className="flex-1 text-xs text-slate-500">
                      Width
                      <input
                        type="number"
                        min={1}
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                      />
                    </label>
                    <label className="flex-1 text-xs text-slate-500">
                      Height
                      <input
                        type="number"
                        min={1}
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomMode(false)}
                      className="flex-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={applyCustomSize}
                      className="flex-1 rounded-xl bg-violet-600 px-2.5 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-violet-700"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo"
          aria-label="Undo"
          className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
            canUndo
              ? "text-slate-700 hover:bg-violet-50 hover:text-violet-600 active:bg-violet-100"
              : "cursor-not-allowed text-slate-300"
          }`}
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo"
          aria-label="Redo"
          className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
            canRedo
              ? "text-slate-700 hover:bg-violet-50 hover:text-violet-600 active:bg-violet-100"
              : "cursor-not-allowed text-slate-300"
          }`}
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <div className="mx-2 h-5 w-px bg-slate-200" />
        <button
          type="button"
          onClick={() => setGalleryOpen(true)}
          title="My Designs"
          className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700 active:bg-violet-100"
        >
          <FolderOpen className="h-4 w-4" />
          My Designs
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saveState === "saving"}
          title="Save"
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-colors ${
            saveState === "saved"
              ? "text-emerald-600"
              : "text-slate-700 hover:bg-violet-50 hover:text-violet-700 active:bg-violet-100"
          } ${saveState === "saving" ? "cursor-not-allowed text-slate-400" : ""}`}
        >
          {saveState === "saving" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saveState === "saved" ? (
            <Check className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saveState === "saving" ? "Saving..." : saveState === "saved" ? "Saved" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setPresentOpen(true)}
          title="Present full screen"
          className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-violet-50 hover:text-violet-700 active:bg-violet-100"
        >
          <Play className="h-4 w-4" />
          Present
        </button>
        <button
          type="button"
          onClick={() => setExportOpen(true)}
          title="Export"
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-3 py-1.5 text-sm font-medium text-white shadow-md shadow-violet-500/25 transition-all hover:from-violet-500 hover:to-fuchsia-400 active:shadow-sm"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>
      {galleryOpen && <DesignGallery onClose={() => setGalleryOpen(false)} />}
      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
      {presentOpen && <PresentMode onClose={() => setPresentOpen(false)} />}
    </header>
  );
}
