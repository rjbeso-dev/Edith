"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  FilePlus2,
  FolderOpen,
  Loader2,
  Maximize2,
  Play,
  Redo2,
  Replace,
  Save,
  Search,
  Undo2,
} from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";
import DesignGallery from "@/components/editor/DesignGallery";
import ExportModal from "@/components/editor/ExportModal";
import FindReplaceModal from "@/components/editor/FindReplaceModal";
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
  const setCurrentDesignName = useDesignStore((state) => state.setCurrentDesignName);
  const startNewDesign = useDesignStore((state) => state.startNewDesign);

  const [sizeMenuOpen, setSizeMenuOpen] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customWidth, setCustomWidth] = useState(String(canvasSize.width));
  const [customHeight, setCustomHeight] = useState(String(canvasSize.height));
  const [sizeQuery, setSizeQuery] = useState("");
  const sizeMenuRef = useRef<HTMLDivElement | null>(null);

  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const fileMenuRef = useRef<HTMLDivElement | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [lastDesignName, setLastDesignName] = useState(currentDesignName);
  const [nameDraft, setNameDraft] = useState(currentDesignName);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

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
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);

  const activePreset = SIZE_PRESETS.find(
    (preset) => preset.width === canvasSize.width && preset.height === canvasSize.height,
  );
  const sizeLabel = activePreset ? activePreset.label : "Custom size";

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (sizeMenuRef.current && !sizeMenuRef.current.contains(target)) {
        setSizeMenuOpen(false);
        setCustomMode(false);
      }
      if (fileMenuRef.current && !fileMenuRef.current.contains(target)) {
        setFileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // The name can change from outside the top bar (opening a saved design,
  // starting a new one), so the draft has to follow it whenever we are not
  // mid-edit - otherwise clicking rename would reopen the previous name.
  if (!renaming && currentDesignName !== lastDesignName) {
    setLastDesignName(currentDesignName);
    setNameDraft(currentDesignName);
  }

  function beginRename() {
    setNameDraft(currentDesignName);
    setRenaming(true);
    // Focus after the input exists.
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
      nameInputRef.current?.select();
    });
  }

  function commitRename() {
    const trimmed = nameDraft.trim();
    if (trimmed) setCurrentDesignName(trimmed);
    setRenaming(false);
  }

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
    setSizeMenuOpen(false);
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
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-hairline bg-surface px-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="pl-1 text-lg font-semibold tracking-tight text-ink">Edith</span>
        <div className="h-5 w-px shrink-0 bg-hairline" />

        <div className="relative flex min-w-0 items-center" ref={fileMenuRef}>
          {renaming ? (
            <input
              ref={nameInputRef}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setRenaming(false);
              }}
              aria-label="Design name"
              className="h-8 w-56 rounded-lg border border-brand bg-surface px-2 text-sm text-ink outline-none ring-2 ring-brand/15"
            />
          ) : (
            <button
              type="button"
              onClick={beginRename}
              title="Rename design"
              className="flex h-8 min-w-0 items-center rounded-lg px-2 text-sm text-ink transition-colors hover:bg-subtle"
            >
              <span className="max-w-[14rem] truncate">{currentDesignName}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setFileMenuOpen((open) => !open)}
            title="File menu"
            aria-label="File menu"
            aria-expanded={fileMenuOpen}
            className="flex h-8 w-6 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {fileMenuOpen && (
            <div className="popover absolute left-0 top-full z-20 mt-1.5 w-52 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  beginRename();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink transition-colors hover:bg-subtle"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  startNewDesign();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink transition-colors hover:bg-subtle"
              >
                <FilePlus2 className="h-4 w-4 text-ink-3" />
                New design
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  setGalleryOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink transition-colors hover:bg-subtle"
              >
                <FolderOpen className="h-4 w-4 text-ink-3" />
                My designs
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  setFindReplaceOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink transition-colors hover:bg-subtle"
              >
                <Replace className="h-4 w-4 text-ink-3" />
                Find and replace
              </button>
              <div className="my-1 h-px bg-hairline" />
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  void handleSave();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink transition-colors hover:bg-subtle"
              >
                <Save className="h-4 w-4 text-ink-3" />
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  setExportOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink transition-colors hover:bg-subtle"
              >
                <Download className="h-4 w-4 text-ink-3" />
                Export
              </button>
            </div>
          )}
        </div>

        <div className="relative shrink-0" ref={sizeMenuRef}>
          <button
            type="button"
            onClick={() => setSizeMenuOpen((open) => !open)}
            title={`${sizeLabel} - click to resize`}
            aria-expanded={sizeMenuOpen}
            className="btn-outline"
          >
            <Maximize2 className="h-3.5 w-3.5 text-ink-3" />
            {canvasSize.width} × {canvasSize.height}
          </button>
          {sizeMenuOpen && (
            <div className="popover absolute left-0 top-full z-20 mt-1.5 w-64 p-1.5">
              {!customMode ? (
                <>
                  <div className="px-1.5 pb-1.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
                      <input
                        type="text"
                        value={sizeQuery}
                        onChange={(e) => setSizeQuery(e.target.value)}
                        placeholder="Search sizes"
                        className="field pl-8"
                      />
                    </div>
                  </div>
                  <div className="px-2.5 pb-1 text-xs text-ink-3">{sizeLabel}</div>
                  <div className="thin-scrollbar max-h-72 overflow-y-auto">
                    {filteredCategories.length === 0 && (
                      <p className="px-2.5 py-3 text-center text-xs text-ink-3">No sizes found.</p>
                    )}
                    {filteredCategories.map((category) => (
                      <div key={category.label} className="mb-1">
                        <div className="px-2.5 py-1 text-[11px] font-semibold text-ink-3">
                          {category.label}
                        </div>
                        {category.presets.map((preset) => {
                          const isActive =
                            preset.width === canvasSize.width && preset.height === canvasSize.height;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setCanvasSize(preset.width, preset.height);
                                setSizeMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                                isActive
                                  ? "bg-brand-tint font-medium text-brand"
                                  : "text-ink hover:bg-subtle"
                              }`}
                            >
                              <span>{preset.label}</span>
                              <span className="text-xs tabular-nums text-ink-3">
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
                    className={`mt-1 flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                      !activePreset ? "bg-brand-tint font-medium text-brand" : "text-ink hover:bg-subtle"
                    }`}
                  >
                    Custom size
                  </button>
                </>
              ) : (
                <div className="p-2">
                  <div className="mb-2 flex items-center gap-2">
                    <label className="flex-1 text-xs text-ink-2">
                      Width
                      <input
                        type="number"
                        min={1}
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        className="field mt-1"
                      />
                    </label>
                    <label className="flex-1 text-xs text-ink-2">
                      Height
                      <input
                        type="number"
                        min={1}
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        className="field mt-1"
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomMode(false)}
                      className="btn-outline flex-1 justify-center"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={applyCustomSize}
                      className="btn-primary h-8 flex-1 justify-center px-2.5"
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

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo"
          aria-label="Undo"
          className="btn-icon"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo"
          aria-label="Redo"
          className="btn-icon"
        >
          <Redo2 className="h-4 w-4" />
        </button>
        <div className="mx-1.5 h-5 w-px bg-hairline" />
        <button
          type="button"
          onClick={() => setGalleryOpen(true)}
          title="My designs"
          aria-label="My designs"
          className="btn-icon"
        >
          <FolderOpen className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saveState === "saving"}
          title={saveState === "saved" ? "Saved" : "Save"}
          aria-label="Save"
          className={`btn-icon ${saveState === "saved" ? "text-emerald-600 hover:text-emerald-600" : ""}`}
        >
          {saveState === "saving" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saveState === "saved" ? (
            <Check className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setPresentOpen(true)}
          title="Present full screen"
          aria-label="Present full screen"
          className="btn-icon"
        >
          <Play className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setExportOpen(true)}
          title="Export"
          className="btn-primary ml-2"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      {galleryOpen && <DesignGallery onClose={() => setGalleryOpen(false)} />}
      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
      {findReplaceOpen && <FindReplaceModal onClose={() => setFindReplaceOpen(false)} />}
      {presentOpen && <PresentMode onClose={() => setPresentOpen(false)} />}
    </header>
  );
}
