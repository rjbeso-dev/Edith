"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Download, FolderOpen, Loader2, Redo2, Save, Undo2 } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";
import DesignGallery from "@/components/editor/DesignGallery";
import ExportModal from "@/components/editor/ExportModal";

const SAVED_FLASH_MS = 1500;

interface SizePreset {
  label: string;
  width: number;
  height: number;
}

const SIZE_PRESETS: SizePreset[] = [
  { label: "Instagram Post", width: 1080, height: 1080 },
  { label: "Instagram Story", width: 1080, height: 1920 },
  { label: "A4", width: 794, height: 1123 },
  { label: "Widescreen", width: 1920, height: 1080 },
];

export default function TopBar() {
  const addText = useEditorStore((state) => state.addText);
  const addRectangle = useEditorStore((state) => state.addRectangle);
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
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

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
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold tracking-tight text-zinc-900">
            Edith
          </span>
          <span className="text-zinc-300">/</span>
          <span
            title={currentDesignName}
            className="max-w-[16rem] truncate text-sm text-zinc-500"
          >
            {currentDesignName}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addText}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100"
          >
            Add Text
          </button>
          <button
            type="button"
            onClick={addRectangle}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100"
          >
            Add Rectangle
          </button>
        </div>
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 active:bg-zinc-100"
          >
            {sizeLabel}
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          </button>
          {menuOpen && (
            <div className="absolute left-0 top-full z-10 mt-1 w-56 rounded-md border border-zinc-200 bg-white p-1 shadow-lg">
              {!customMode ? (
                <>
                  {SIZE_PRESETS.map((preset) => {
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
                        className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-sm transition-colors ${
                          isActive
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-zinc-700 hover:bg-zinc-50"
                        }`}
                      >
                        <span>{preset.label}</span>
                        <span className="text-xs text-zinc-400">
                          {preset.width}×{preset.height}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={openCustom}
                    className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-sm transition-colors ${
                      !activePreset
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    Custom
                  </button>
                </>
              ) : (
                <div className="p-2">
                  <div className="mb-2 flex items-center gap-2">
                    <label className="flex-1 text-xs text-zinc-500">
                      Width
                      <input
                        type="number"
                        min={1}
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none"
                      />
                    </label>
                    <label className="flex-1 text-xs text-zinc-500">
                      Height
                      <input
                        type="number"
                        min={1}
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        className="mt-1 w-full rounded border border-zinc-200 px-2 py-1 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomMode(false)}
                      className="flex-1 rounded-md border border-zinc-200 px-2.5 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={applyCustomSize}
                      className="flex-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500"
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
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            canUndo
              ? "text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200"
              : "cursor-not-allowed text-zinc-300"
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
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors ${
            canRedo
              ? "text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200"
              : "cursor-not-allowed text-zinc-300"
          }`}
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <div className="mx-2 h-5 w-px bg-zinc-200" />
        <button
          type="button"
          onClick={() => setGalleryOpen(true)}
          title="My Designs"
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 active:bg-zinc-200"
        >
          <FolderOpen className="h-4 w-4" />
          My Designs
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saveState === "saving"}
          title="Save"
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            saveState === "saved"
              ? "text-emerald-600"
              : "text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200"
          } ${saveState === "saving" ? "cursor-not-allowed text-zinc-400" : ""}`}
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
          onClick={() => setExportOpen(true)}
          title="Export"
          className="flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 active:bg-indigo-700"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>
      {galleryOpen && <DesignGallery onClose={() => setGalleryOpen(false)} />}
      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
    </header>
  );
}
