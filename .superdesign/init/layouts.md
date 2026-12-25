# Layout Components — Edith

Edith is a **single-route application**: the whole product is one editor screen at `/`.
Everything below renders on that one screen, so all of it is "layout".

Shell geometry (from `src/app/page.tsx`):

```
┌─────────────────────────────────────────────────────────────────┐
│ TopBar                                            h-14 (56px)   │
├────────┬───────────────────────────────────────┬────────────────┤
│ Left   │ SelectionToolbar      h-12, only when │ RightSidebar   │
│ rail   │                      something is    │ (Properties)   │
│ w-20   ├───────────────────────────────────────┤ flex-1         │
│ (80px) │ Canvas / ContinuousCanvas            │ w-72 (288px)   │
│        │   22px rulers + .workspace-bg        ├────────────────┤
│ + 320px│   wrapped in p-8                     │ LayersPanel    │
│ flyout │                                       │ h-64 (256px)   │
│        ├───────────────────────────────────────┤                │
│        │ PageNavigator         h-14 (56px)     │                │
└────────┴───────────────────────────────────────┴────────────────┘
```


### `src/app/layout.tsx`

Root layout. Loads the **Poppins** Google font as `--font-poppins`, sets `app-shell-bg` on `<body>`.

```tsx
import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Edith",
  description: "A self-hosted, Canva-style design editor.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col app-shell-bg">{children}</body>
    </html>
  );
}
```

### `src/app/page.tsx`

The editor shell — composes every panel. Holds the `showThumbnails` flag that swaps single-page `Canvas` for `ContinuousCanvas`.

```tsx
"use client";

import { useState } from "react";
import Canvas from "@/components/editor/Canvas";
import ContinuousCanvas from "@/components/editor/ContinuousCanvas";
import LayersPanel from "@/components/editor/LayersPanel";
import LeftSidebar from "@/components/editor/LeftSidebar";
import PageNavigator from "@/components/editor/PageNavigator";
import RightSidebar from "@/components/editor/RightSidebar";
import SelectionToolbar from "@/components/editor/SelectionToolbar";
import TopBar from "@/components/editor/TopBar";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";

export default function EditorPage() {
  const [showThumbnails, setShowThumbnails] = useState(true);

  const handleToggleThumbnails = () => {
    if (showThumbnails) {
      // Entering continuous-scroll mode: designStore.pages only reflects
      // the single active canvas's content as of the last explicit sync
      // (a page switch, save, etc.) - live edits since then only exist on
      // the canvas itself. ContinuousCanvas mounts its own independent
      // canvas per page from designStore.pages, so without this sync it
      // would silently load stale content for whichever page is active.
      const editor = useEditorStore.getState();
      const design = useDesignStore.getState();
      if (editor.canvas) {
        const pages = design.pages.slice();
        pages[design.activePageIndex] = { ...pages[design.activePageIndex], canvasJSON: editor.canvas.toJSON() };
        useDesignStore.setState({ pages });
      }
    }
    setShowThumbnails((v) => !v);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden text-slate-900">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <main className="flex flex-1 flex-col overflow-hidden">
          <SelectionToolbar />
          <div className="flex flex-1 items-center justify-center overflow-hidden p-8">
            <div className="relative h-full w-full">
              {showThumbnails ? <Canvas /> : <ContinuousCanvas />}
            </div>
          </div>
          <PageNavigator showThumbnails={showThumbnails} onToggleThumbnails={handleToggleThumbnails} />
        </main>
        <aside className="flex w-72 shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-sm">
          <RightSidebar />
          <LayersPanel />
        </aside>
      </div>
    </div>
  );
}
```

### `src/components/editor/TopBar.tsx`

Top chrome: gradient 'Edith' wordmark, design name, Resize dropdown (categorised size presets + custom), undo/redo, My Designs, Save, Present, gradient Export button.

```tsx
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
```

### `src/components/editor/LeftSidebar.tsx`

80px icon rail (Templates / Elements / Text / Images) plus the 320px flyout panel it opens.

```tsx
"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { Grid2x2, Image as ImageIcon, LayoutTemplate, Type } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import TemplatesPanel from "@/components/editor/TemplatesPanel";
import StockPhotosPanel from "@/components/editor/StockPhotosPanel";
import StockVideosPanel from "@/components/editor/StockVideosPanel";
import QRCodePanel from "@/components/editor/QRCodePanel";
import ElementsPanel from "@/components/editor/ElementsPanel";
import TextPanel from "@/components/editor/TextPanel";

type PanelId = "templates" | "elements" | "text" | "stock" | "stock-videos" | "qrcode";

interface NavItem {
  label: string;
  icon: LucideIcon;
  panel?: PanelId;
}

export default function LeftSidebar() {
  const addImage = useEditorStore((state) => state.addImage);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [stockInitialQuery, setStockInitialQuery] = useState<string | undefined>(undefined);

  const openStockPanel = (panel: "stock" | "stock-videos", initialQuery?: string) => {
    setStockInitialQuery(initialQuery);
    setActivePanel(panel);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setImageError("Please choose an image file.");
      return;
    }

    setImageError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        setImageError("Could not read that file.");
        return;
      }
      addImage(dataUrl).catch(() => {
        setImageError("Could not add that image.");
      });
    };
    reader.onerror = () => setImageError("Could not read that file.");
    reader.readAsDataURL(file);
  };

  const handleImageClick = () => {
    setImageError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    handleFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDraggingImage(true);
  };

  const handleDragLeave = () => setIsDraggingImage(false);

  const handleDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const togglePanel = (panel: PanelId) => {
    setActivePanel((current) => (current === panel ? null : panel));
  };

  const items: NavItem[] = [
    { label: "Templates", icon: LayoutTemplate, panel: "templates" },
    { label: "Elements", icon: Grid2x2, panel: "elements" },
    { label: "Text", icon: Type, panel: "text" },
    { label: "Images", icon: ImageIcon },
  ];

  return (
    <div className="flex h-full shrink-0">
      <nav className="flex w-20 shrink-0 flex-col items-center gap-1 border-r border-slate-200 bg-white py-3 shadow-sm">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        {items.map(({ label, icon: Icon, panel }) => {
          const isImages = label === "Images";
          const isActive = panel !== undefined && activePanel === panel;
          return (
            <button
              key={label}
              type="button"
              onClick={isImages ? handleImageClick : () => panel && togglePanel(panel)}
              onDragOver={isImages ? handleDragOver : undefined}
              onDragLeave={isImages ? handleDragLeave : undefined}
              onDrop={isImages ? handleDrop : undefined}
              title={label}
              className={`flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-xs font-medium transition-colors ${
                isImages && isDraggingImage
                  ? "bg-violet-50 text-violet-700 ring-2 ring-inset ring-violet-300"
                  : isActive
                    ? "bg-violet-50 text-violet-700"
                    : "text-slate-600 hover:bg-violet-50 hover:text-violet-600 active:bg-violet-100"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          );
        })}
        {imageError && (
          <p className="px-2 text-center text-[10px] leading-tight text-red-500">
            {imageError}
          </p>
        )}
      </nav>
      {activePanel === "templates" && (
        <TemplatesPanel onClose={() => setActivePanel(null)} />
      )}
      {activePanel === "elements" && (
        <ElementsPanel
          onClose={() => setActivePanel(null)}
          onOpenStock={(query) => openStockPanel("stock", query)}
          onOpenStockVideos={(query) => openStockPanel("stock-videos", query)}
          onOpenQrCode={() => setActivePanel("qrcode")}
        />
      )}
      {activePanel === "text" && <TextPanel onClose={() => setActivePanel(null)} />}
      {activePanel === "stock" && (
        <StockPhotosPanel onClose={() => setActivePanel(null)} initialQuery={stockInitialQuery} />
      )}
      {activePanel === "stock-videos" && (
        <StockVideosPanel onClose={() => setActivePanel(null)} initialQuery={stockInitialQuery} />
      )}
      {activePanel === "qrcode" && (
        <QRCodePanel onClose={() => setActivePanel(null)} />
      )}
    </div>
  );
}
```

### `src/components/editor/SelectionToolbar.tsx`

Contextual 48px toolbar above the canvas, rendered only when an object is selected. Font, size, color, B/I/U/S, case, align, list, spacing, transparency, Effects, Position.

```tsx
"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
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
import { useEditorStore, type SelectedObjectSnapshot } from "@/lib/store/editorStore";
import ColorPicker from "@/components/editor/ColorPicker";
import FontSelect from "@/components/editor/FontSelect";

const ALIGN_OPTIONS = [
  { value: "left", icon: AlignLeft },
  { value: "center", icon: AlignCenter },
  { value: "right", icon: AlignRight },
] as const;

const TOGGLE_BUTTON_BASE = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors";
const TOGGLE_BUTTON_ACTIVE = "border-violet-500 bg-violet-600 text-white";
const TOGGLE_BUTTON_INACTIVE =
  "border-transparent text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700";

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

  return (
    <div
      ref={containerRef}
      className="flex h-12 shrink-0 items-center gap-1 overflow-visible border-b border-slate-200 bg-white px-3 shadow-sm"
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
            className="h-8 w-14 shrink-0 rounded-lg border border-slate-200 px-2 text-center text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />

          <div className="mx-1 h-6 w-px shrink-0 bg-slate-200" />
        </>
      )}

      <ColorPicker variant="swatch" label="Color" value={selected.fill ?? "#000000"} onChange={(hex) => updateSelected({ fill: hex })} />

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
            <div className="absolute left-0 top-full z-10 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <div className="grid grid-cols-3 gap-2">
                {TEXT_EFFECT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      updateSelected(preset.apply(selected.fill ?? "#000000"));
                      setOpenPopover(null);
                    }}
                    className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 p-2 transition-colors hover:border-violet-300 hover:bg-violet-50"
                  >
                    <span
                      className="flex h-10 w-full items-center justify-center rounded bg-slate-50 text-lg font-bold"
                      style={preset.previewStyle(selected.fill ?? "#000000")}
                    >
                      Ag
                    </span>
                    <span className="text-[11px] font-medium text-slate-600">{preset.label}</span>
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
```

### `src/components/editor/RightSidebar.tsx`

Properties panel wrapper with a dashed empty state when nothing is selected.

```tsx
"use client";

import { SlidersHorizontal } from "lucide-react";
import PropertiesPanel from "@/components/editor/PropertiesPanel";
import { useEditorStore } from "@/lib/store/editorStore";

export default function RightSidebar() {
  const selected = useEditorStore((state) => state.selected);

  return (
    <div className="flex flex-1 flex-col overflow-y-auto border-b border-slate-200 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-violet-400">
        Properties
      </h2>
      {selected ? (
        <PropertiesPanel />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-50 text-violet-400">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <p className="text-sm text-slate-400">
            Select an element to edit its properties.
          </p>
        </div>
      )}
    </div>
  );
}
```

### `src/components/editor/LayersPanel.tsx`

Fixed 256px layer list at the bottom of the right column: group/ungroup, drag handle, name, visibility, lock, duplicate, delete.

```tsx
"use client";

import { useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  Group,
  GripVertical,
  Layers,
  Lock,
  Trash2,
  Ungroup,
  Unlock,
} from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";

export default function LayersPanel() {
  const layers = useEditorStore((state) => state.layers);
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const toggleLayerVisibility = useEditorStore(
    (state) => state.toggleLayerVisibility,
  );
  const toggleLayerLock = useEditorStore((state) => state.toggleLayerLock);
  const duplicateLayer = useEditorStore((state) => state.duplicateLayer);
  const removeLayer = useEditorStore((state) => state.removeLayer);
  const reorderLayer = useEditorStore((state) => state.reorderLayer);
  const groupSelected = useEditorStore((state) => state.groupSelected);
  const ungroupSelected = useEditorStore((state) => state.ungroupSelected);

  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const displayLayers = [...layers].reverse();

  function displayIndexToStoreIndex(displayIndex: number) {
    return layers.length - 1 - displayIndex;
  }

  function handleDrop(targetDisplayIndex: number) {
    if (!dragId) return;
    const storeIndex = displayIndexToStoreIndex(targetDisplayIndex);
    reorderLayer(dragId, storeIndex);
    setDragId(null);
    setDropIndex(null);
  }

  return (
    <div className="flex h-64 shrink-0 flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-violet-400">
          Layers
        </h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={groupSelected}
            title="Group"
            aria-label="Group"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:bg-violet-100"
          >
            <Group className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={ungroupSelected}
            title="Ungroup"
            aria-label="Ungroup"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:bg-violet-100"
          >
            <Ungroup className="h-4 w-4" />
          </button>
        </div>
      </div>

      {displayLayers.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-50 text-violet-400">
              <Layers className="h-5 w-5" />
            </div>
            <p className="text-sm text-slate-400">No layers yet.</p>
          </div>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto px-2 py-2">
          {displayLayers.map((layer, displayIndex) => {
            const isSelected = layer.id === selectedLayerId;
            const isDropTarget = dropIndex === displayIndex && dragId !== layer.id;

            return (
              <li
                key={layer.id}
                draggable
                onDragStart={() => setDragId(layer.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropIndex(displayIndex);
                }}
                onDragLeave={() => {
                  setDropIndex((current) =>
                    current === displayIndex ? null : current,
                  );
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(displayIndex);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setDropIndex(null);
                }}
                onClick={() => selectLayer(layer.id)}
                className={`group mb-1.5 flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-sm transition-colors ${
                  isSelected
                    ? "border-violet-300 bg-violet-50"
                    : "border-transparent hover:bg-slate-50"
                } ${isDropTarget ? "border-t-2 border-t-violet-500" : ""}`}
              >
                <span className="flex h-6 w-4 shrink-0 cursor-grab items-center justify-center text-slate-300 transition-colors group-hover:text-violet-400 active:cursor-grabbing">
                  <GripVertical className="h-3.5 w-3.5" />
                </span>
                <span
                  className={`flex-1 truncate ${
                    isSelected
                      ? "font-medium text-violet-700"
                      : "text-slate-700"
                  }`}
                  title={layer.name}
                >
                  {layer.name}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleLayerVisibility(layer.id);
                  }}
                  title={layer.visible ? "Hide" : "Show"}
                  aria-label={layer.visible ? "Hide layer" : "Show layer"}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-600"
                >
                  {layer.visible ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleLayerLock(layer.id);
                  }}
                  title={layer.locked ? "Unlock" : "Lock"}
                  aria-label={layer.locked ? "Unlock layer" : "Lock layer"}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-600"
                >
                  {layer.locked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : (
                    <Unlock className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicateLayer(layer.id);
                  }}
                  title="Duplicate"
                  aria-label="Duplicate layer"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-600"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeLayer(layer.id);
                  }}
                  title="Delete"
                  aria-label="Delete layer"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
```

### `src/components/editor/PageNavigator.tsx`

Bottom 56px bar: page thumbnails (drag to reorder, hover-revealed transition/hide/lock/duplicate/delete icons), add-page, thumbnail toggle, grid view, ZoomControls.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Eye, EyeOff, Grid2x2, Lock, PanelBottomClose, PanelBottomOpen, Plus, Trash2, Unlock, Wand2 } from "lucide-react";
import { useDesignStore } from "@/lib/store/designStore";
import type { PageTransitionType } from "@/lib/storage/designsRepo";
import GridView from "@/components/editor/GridView";
import ZoomControls from "@/components/editor/ZoomControls";

const THUMB_HEIGHT = 28;
const THUMB_MAX_WIDTH = 42;

const TRANSITION_OPTIONS: { value: PageTransitionType; label: string }[] = [
  { value: "none", label: "None" },
  { value: "fade", label: "Fade" },
  { value: "slide-left", label: "Slide left" },
  { value: "slide-up", label: "Slide up" },
];

// Renders through a portal, positioned via a measured fixed rect, so the
// popover escapes PageNavigator's horizontally-scrolling strip instead of
// being clipped by it (an `overflow-x` container also computes `overflow-y`
// as non-visible, which would otherwise cut the popover off).
function TransitionPicker({ index, transition }: { index: number; transition: PageTransitionType }) {
  const setPageTransition = useDesignStore((state) => state.setPageTransition);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; bottom: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        popoverRef.current && !popoverRef.current.contains(target) &&
        buttonRef.current && !buttonRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function handleToggle() {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setCoords({ left: rect.left, bottom: window.innerHeight - rect.top + 6 });
    }
    setOpen((o) => !o);
  }

  const currentLabel = TRANSITION_OPTIONS.find((o) => o.value === transition)?.label ?? "None";
  const isActive = transition !== "none";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggle();
        }}
        title={`Transition: ${currentLabel}`}
        aria-label="Page transition"
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-violet-50 hover:text-violet-600 ${
          isActive ? "text-violet-600" : "text-slate-400"
        }`}
      >
        <Wand2 className="h-2.5 w-2.5" />
      </button>
      {open && coords &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: "fixed", left: coords.left, bottom: coords.bottom }}
            className="z-50 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
          >
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Transition
            </div>
            {TRANSITION_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPageTransition(index, option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                  transition === option.value
                    ? "bg-violet-50 text-violet-700"
                    : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}

export default function PageNavigator({
  showThumbnails,
  onToggleThumbnails,
}: {
  showThumbnails: boolean;
  onToggleThumbnails: () => void;
}) {
  const pages = useDesignStore((state) => state.pages);
  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const switchToPage = useDesignStore((state) => state.switchToPage);
  const addPage = useDesignStore((state) => state.addPage);
  const duplicatePage = useDesignStore((state) => state.duplicatePage);
  const removePage = useDesignStore((state) => state.removePage);
  const reorderPage = useDesignStore((state) => state.reorderPage);
  const togglePageHidden = useDesignStore((state) => state.togglePageHidden);
  const togglePageLocked = useDesignStore((state) => state.togglePageLocked);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [gridViewOpen, setGridViewOpen] = useState(false);

  function handleDrop(targetIndex: number) {
    if (dragIndex === null) return;
    reorderPage(dragIndex, targetIndex);
    setDragIndex(null);
    setDropIndex(null);
  }

  return (
    <div className="flex h-14 shrink-0 items-stretch border-t border-slate-200 bg-white">
      {showThumbnails && (
      <div className="flex flex-1 items-center gap-1.5 overflow-x-auto overflow-y-hidden px-3 py-1">
        {pages.map((page, index) => {
          const isActive = index === activePageIndex;
          const isDropTarget = dropIndex === index && dragIndex !== index;
          const aspectRatio = page.canvasSize.width / page.canvasSize.height;
          const thumbWidth = Math.min(THUMB_MAX_WIDTH, THUMB_HEIGHT * aspectRatio);

          return (
            <div
              key={page.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                e.preventDefault();
                setDropIndex(index);
              }}
              onDragLeave={() => {
                setDropIndex((current) => (current === index ? null : current));
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(index);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDropIndex(null);
              }}
              className={`group flex shrink-0 flex-col items-center gap-0.5 rounded-lg border-2 p-0.5 transition-colors ${
                isActive ? "border-violet-500 bg-violet-50" : "border-transparent hover:bg-slate-50"
              } ${isDropTarget ? "border-l-2 border-l-violet-500" : ""}`}
            >
              <button
                type="button"
                onClick={() => switchToPage(index)}
                title={`Page ${index + 1}`}
                aria-label={`Switch to page ${index + 1}`}
                className={`relative flex items-center justify-center rounded-md border border-slate-200 bg-white shadow-sm ${
                  page.hidden ? "opacity-40" : ""
                }`}
                style={{ width: thumbWidth, height: THUMB_HEIGHT }}
              >
                <span className="text-[9px] font-medium text-slate-400">{index + 1}</span>
                {page.locked && (
                  <span className="absolute -right-1 -top-1 flex h-3 w-3 items-center justify-center rounded-full bg-slate-700 text-white">
                    <Lock className="h-1.5 w-1.5" />
                  </span>
                )}
              </button>

              <div
                className={`flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${
                  isActive ? "opacity-100" : ""
                }`}
              >
                {index > 0 && <TransitionPicker index={index} transition={page.transition ?? "none"} />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePageHidden(index);
                  }}
                  title={page.hidden ? "Show page" : "Hide page"}
                  aria-label={page.hidden ? "Show page" : "Hide page"}
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-violet-50 hover:text-violet-600 ${
                    page.hidden ? "text-violet-600" : "text-slate-400"
                  }`}
                >
                  {page.hidden ? <EyeOff className="h-2.5 w-2.5" /> : <Eye className="h-2.5 w-2.5" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePageLocked(index);
                  }}
                  title={page.locked ? "Unlock page" : "Lock page"}
                  aria-label={page.locked ? "Unlock page" : "Lock page"}
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-violet-50 hover:text-violet-600 ${
                    page.locked ? "text-violet-600" : "text-slate-400"
                  }`}
                >
                  {page.locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicatePage(index);
                  }}
                  title="Duplicate page"
                  aria-label="Duplicate page"
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-600"
                >
                  <Copy className="h-2.5 w-2.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removePage(index);
                  }}
                  disabled={pages.length === 1 || page.locked}
                  title="Delete page"
                  aria-label="Delete page"
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={addPage}
          title="Add page"
          aria-label="Add page"
          className="flex h-9 w-7 shrink-0 items-center justify-center rounded-lg border border-dashed border-violet-300 text-violet-400 transition-colors hover:border-violet-400 hover:bg-violet-50 hover:text-violet-600"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      )}

      {!showThumbnails && <div className="flex-1" />}

      <button
        type="button"
        onClick={onToggleThumbnails}
        title={showThumbnails ? "Hide page thumbnails" : "Show page thumbnails"}
        aria-label={showThumbnails ? "Hide page thumbnails" : "Show page thumbnails"}
        className="flex shrink-0 items-center gap-1.5 border-l border-slate-200 px-3 text-sm font-medium text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        {showThumbnails ? <PanelBottomClose className="h-4 w-4" /> : <PanelBottomOpen className="h-4 w-4" />}
      </button>

      <button
        type="button"
        onClick={() => setGridViewOpen(true)}
        title="Grid view"
        aria-label="Grid view"
        className="flex shrink-0 items-center gap-1.5 border-l border-slate-200 px-3 text-sm font-medium text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Grid2x2 className="h-4 w-4" />
      </button>

      <ZoomControls />

      {gridViewOpen && <GridView onClose={() => setGridViewOpen(false)} />}
    </div>
  );
}
```

### `src/components/editor/Canvas.tsx`

Single-page canvas mode. Owns the Fabric canvas, auto-fit zoom, ctrl+wheel zoom, the 22px ruler pair, and drag-from-ruler guides.

```tsx
'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { Canvas as FabricCanvas } from 'fabric'
import { useEditorStore, PLACED_GUIDE_COLOR } from '@/lib/store/editorStore'
import { useDesignStore } from '@/lib/store/designStore'
import { useEditorKeyboardShortcuts } from '@/lib/hooks/useEditorKeyboardShortcuts'
import { RulerTicks, RULER_SIZE, type RulerViewport } from '@/components/editor/RulerTicks'

const FIT_PADDING = 0.92
const GUIDE_HIT_PX = 6

type GuideDrag =
  | { mode: 'create'; orientation: 'horizontal' | 'vertical' }
  | { mode: 'move'; orientation: 'horizontal' | 'vertical'; guideId: string }

type PreviewLine = { orientation: 'horizontal' | 'vertical'; pos: number } | null

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasElRef = useRef<HTMLCanvasElement>(null)
  const fabricCanvasRef = useRef<FabricCanvas | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const hRulerRef = useRef<HTMLDivElement>(null)
  const vRulerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<GuideDrag | null>(null)
  const dragStartRef = useRef<((drag: GuideDrag, e: MouseEvent) => void) | null>(null)
  const setCanvas = useEditorStore((state) => state.setCanvas)
  const canvasSize = useEditorStore((state) => state.canvasSize)
  const zoomOverride = useEditorStore((state) => state.zoomOverride)
  const [viewport, setViewport] = useState<RulerViewport>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    containerWidth: 0,
    containerHeight: 0,
  })
  const [previewLine, setPreviewLine] = useState<PreviewLine>(null)

  // Reads the canvas's actual on-screen position/size directly instead of
  // deriving it from container size and centering math, so the ruler stays
  // correct whether the canvas is centered (fits the container) or has been
  // scrolled/panned after zooming in past the container's bounds.
  const measureViewport = useCallback((scale: number) => {
    const container = containerRef.current
    const canvasEl = canvasElRef.current
    if (!container || !canvasEl) return
    const containerRect = container.getBoundingClientRect()
    const canvasRect = canvasEl.getBoundingClientRect()
    setViewport({
      scale,
      offsetX: canvasRect.left - containerRect.left,
      offsetY: canvasRect.top - containerRect.top,
      containerWidth: container.clientWidth,
      containerHeight: container.clientHeight,
    })
  }, [])

  // Auto-fits to the container unless a manual zoom (slider, +/-, or
  // trackpad pinch) is active, in which case that exact scale is used
  // instead - even if the result overflows the container, relying on
  // native scrolling (see the containerRef element's overflow-auto) to pan.
  const applyZoom = useCallback((width: number, height: number) => {
    const container = containerRef.current
    const fabricCanvas = fabricCanvasRef.current
    if (!container || !fabricCanvas) return

    const availableWidth = container.clientWidth * FIT_PADDING
    const availableHeight = container.clientHeight * FIT_PADDING
    if (availableWidth <= 0 || availableHeight <= 0) return

    const fitScale = Math.min(availableWidth / width, availableHeight / height)
    const { zoomOverride } = useEditorStore.getState()
    const scale = zoomOverride ?? fitScale

    fabricCanvas.setDimensions({
      width: width * scale,
      height: height * scale,
    })
    fabricCanvas.setZoom(scale)
    fabricCanvas.requestRenderAll()

    useEditorStore.getState().reportFitZoom(scale)
    measureViewport(scale)
  }, [measureViewport])

  useEffect(() => {
    if (!canvasElRef.current || !containerRef.current) return

    const { width, height } = useEditorStore.getState().canvasSize
    const fabricCanvas = new FabricCanvas(canvasElRef.current, {
      width,
      height,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
    })

    fabricCanvasRef.current = fabricCanvas
    setCanvas(fabricCanvas)

    // This effect creates a fresh, empty canvas every time it mounts - on
    // first app load that happens to match designStore's own fresh blank
    // page, but remounting after continuous-scroll mode (which independently
    // owns its own live canvases) leaves this new one empty while
    // designStore.pages already holds real content. Reload the currently
    // active page explicitly so returning to single-page mode doesn't blank
    // out whatever was on screen a moment ago.
    //
    // Deferred one tick, checking fabricCanvasRef is still this instance,
    // because React StrictMode's dev-only mount->cleanup->mount double
    //-invoke disposes this canvas synchronously before loadFromJSON (async)
    // resolves - without the check, that leftover call hits Fabric internals
    // on an already-disposed canvas (undefined context).
    const reloadTimer = setTimeout(() => {
      if (fabricCanvasRef.current !== fabricCanvas) return
      const { pages, activePageIndex } = useDesignStore.getState()
      const activePage = pages[activePageIndex]
      if (activePage) {
        void useEditorStore.getState().loadDesign({
          canvasJSON: activePage.canvasJSON,
          canvasSize: activePage.canvasSize,
          locked: activePage.locked,
        })
      }
    }, 0)

    const handleResize = () => {
      const size = useEditorStore.getState().canvasSize
      applyZoom(size.width, size.height)
    }

    handleResize()

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(containerRef.current)
    window.addEventListener('resize', handleResize)

    const getWrapperPoint = (e: MouseEvent) => {
      const wrapper = wrapperRef.current
      if (!wrapper) return { x: 0, y: 0 }
      const rect = wrapper.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }

    const handleDragMove = (e: MouseEvent) => {
      const drag = dragRef.current
      if (!drag) return

      if (drag.mode === 'create') {
        const point = getWrapperPoint(e)
        setPreviewLine({
          orientation: drag.orientation,
          pos: drag.orientation === 'horizontal' ? point.y : point.x,
        })
      } else {
        const scenePoint = fabricCanvas.getScenePoint(e)
        const position = drag.orientation === 'horizontal' ? scenePoint.y : scenePoint.x
        useEditorStore.getState().updateGuidePosition(drag.guideId, position)
      }
    }

    const handleDragEnd = (e: MouseEvent) => {
      const drag = dragRef.current
      dragRef.current = null
      setPreviewLine(null)
      window.removeEventListener('mousemove', handleDragMove)
      window.removeEventListener('mouseup', handleDragEnd)
      if (!drag) return

      const target = e.target as Node | null
      const overCanvas = !!target && !!containerRef.current?.contains(target)
      const overOriginatingRuler =
        !!target &&
        (drag.orientation === 'horizontal'
          ? !!hRulerRef.current?.contains(target)
          : !!vRulerRef.current?.contains(target))

      if (drag.mode === 'create') {
        if (!overCanvas) return
        const scenePoint = fabricCanvas.getScenePoint(e)
        const position = drag.orientation === 'horizontal' ? scenePoint.y : scenePoint.x
        useEditorStore.getState().addGuide(drag.orientation, position)
      } else if (overOriginatingRuler) {
        useEditorStore.getState().removeGuide(drag.guideId)
      }
    }

    const startDrag = (drag: GuideDrag, e: MouseEvent) => {
      dragRef.current = drag
      if (drag.mode === 'create') {
        const point = getWrapperPoint(e)
        setPreviewLine({
          orientation: drag.orientation,
          pos: drag.orientation === 'horizontal' ? point.y : point.x,
        })
      }
      window.addEventListener('mousemove', handleDragMove)
      window.addEventListener('mouseup', handleDragEnd)
    }

    dragStartRef.current = startDrag

    // Fabric registers its own mousedown handler directly on upperCanvasEl
    // inside the Canvas constructor, which runs before this effect body
    // continues - so a listener added here on that same element, even with
    // capture:true, would still fire after Fabric's (same-element listeners
    // run in registration order regardless of capture phase). Attaching to
    // the containerRef ancestor instead means the capture phase genuinely
    // runs first, so stopPropagation here can actually pre-empt Fabric's own
    // target-selection/marquee-select logic when the pointer is on a guide.
    const containerEl = containerRef.current
    const handleCanvasAreaMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      const scenePoint = fabricCanvas.getScenePoint(e)
      const zoom = fabricCanvas.getZoom() || 1
      const threshold = GUIDE_HIT_PX / zoom
      const guides = useEditorStore.getState().guides
      const hit = guides.find((guide) => {
        const guideCoord = guide.orientation === 'horizontal' ? scenePoint.y : scenePoint.x
        return Math.abs(guideCoord - guide.position) <= threshold
      })
      if (!hit) return
      e.preventDefault()
      e.stopPropagation()
      startDrag({ mode: 'move', orientation: hit.orientation, guideId: hit.id }, e)
    }

    containerEl.addEventListener('mousedown', handleCanvasAreaMouseDown, true)

    // Trackpad pinch gestures (and ctrl+wheel on a mouse) arrive as wheel
    // events with ctrlKey set - that's the browser's own signal for "this is
    // a zoom gesture, not a scroll," so a plain two-finger scroll is left
    // alone to pan the now-scrollable container natively.
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()

      const canvasEl = canvasElRef.current
      if (!canvasEl) return

      const store = useEditorStore.getState()
      const oldScale = store.zoom
      const rectBefore = canvasEl.getBoundingClientRect()
      const anchorX = (e.clientX - rectBefore.left) / oldScale
      const anchorY = (e.clientY - rectBefore.top) / oldScale

      store.setZoom(oldScale * Math.exp(-e.deltaY * 0.01))
      const nextScale = useEditorStore.getState().zoom
      const size = useEditorStore.getState().canvasSize
      applyZoom(size.width, size.height)

      // Keep the point under the cursor fixed on screen: measure where it
      // landed after the resize, then scroll by the difference.
      const rectAfter = canvasEl.getBoundingClientRect()
      containerEl.scrollLeft += rectAfter.left + anchorX * nextScale - e.clientX
      containerEl.scrollTop += rectAfter.top + anchorY * nextScale - e.clientY
    }
    containerEl.addEventListener('wheel', handleWheel, { passive: false })

    const handleScroll = () => measureViewport(useEditorStore.getState().zoom)
    containerEl.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      clearTimeout(reloadTimer)
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handleDragMove)
      window.removeEventListener('mouseup', handleDragEnd)
      containerEl.removeEventListener('mousedown', handleCanvasAreaMouseDown, true)
      containerEl.removeEventListener('wheel', handleWheel)
      containerEl.removeEventListener('scroll', handleScroll)
      dragStartRef.current = null
      setCanvas(null)
      fabricCanvasRef.current = null
      fabricCanvas.dispose()
    }
  }, [setCanvas, applyZoom, measureViewport])

  useEffect(() => {
    if (!fabricCanvasRef.current) return
    applyZoom(canvasSize.width, canvasSize.height)
  }, [canvasSize, zoomOverride, applyZoom])

  useEditorKeyboardShortcuts()

  const handleHorizontalRulerMouseDown = (e: ReactMouseEvent) => {
    e.preventDefault()
    dragStartRef.current?.({ mode: 'create', orientation: 'horizontal' }, e.nativeEvent)
  }

  const handleVerticalRulerMouseDown = (e: ReactMouseEvent) => {
    e.preventDefault()
    dragStartRef.current?.({ mode: 'create', orientation: 'vertical' }, e.nativeEvent)
  }

  return (
    <div ref={wrapperRef} className="relative w-full h-full flex flex-col select-none">
      <div className="flex shrink-0" style={{ height: RULER_SIZE }}>
        <div
          className="shrink-0 border-b border-r border-gray-100 bg-white"
          style={{ width: RULER_SIZE, height: RULER_SIZE }}
        />
        <div
          ref={hRulerRef}
          onMouseDown={handleHorizontalRulerMouseDown}
          className="relative flex-1 overflow-hidden border-b border-gray-100 bg-white cursor-ns-resize"
        >
          <RulerTicks orientation="horizontal" viewport={viewport} />
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div
          ref={vRulerRef}
          onMouseDown={handleVerticalRulerMouseDown}
          className="relative shrink-0 overflow-hidden border-r border-gray-100 bg-white cursor-ew-resize"
          style={{ width: RULER_SIZE }}
        >
          <RulerTicks orientation="vertical" viewport={viewport} />
        </div>
        <div
          ref={containerRef}
          className="hide-scrollbar flex-1 h-full flex items-center justify-center overflow-auto workspace-bg relative"
        >
          <canvas ref={canvasElRef} />
        </div>
      </div>

      {previewLine && (
        <div
          className="absolute pointer-events-none z-20"
          style={
            previewLine.orientation === 'horizontal'
              ? {
                  left: RULER_SIZE,
                  right: 0,
                  top: previewLine.pos,
                  borderTop: `1px dashed ${PLACED_GUIDE_COLOR}`,
                }
              : {
                  top: RULER_SIZE,
                  bottom: 0,
                  left: previewLine.pos,
                  borderLeft: `1px dashed ${PLACED_GUIDE_COLOR}`,
                }
          }
        />
      )}
    </div>
  )
}
```

### `src/components/editor/ContinuousCanvas.tsx`

Continuous-scroll canvas mode: one shared pinned horizontal ruler + a per-page vertical ruler, one Fabric canvas per page, scrollbar hidden.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas as FabricCanvas } from "fabric";
import { Plus } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";
import { useEditorKeyboardShortcuts } from "@/lib/hooks/useEditorKeyboardShortcuts";
import { RulerTicks, RULER_SIZE, type RulerViewport } from "@/components/editor/RulerTicks";
import type { PageData } from "@/lib/storage/designsRepo";

const PAGE_GAP = 32;

// One independently-live Fabric canvas per page, all mounted at once so
// every page is directly editable while scrolling past it - unlike single-
// page mode, which reloads one shared canvas's content on every page
// switch. Only whichever page was last clicked into is "focused": that's
// the one editorStore's actions, undo history, and selection panel operate
// on (via designStore.focusPageCanvas, which points editorStore.canvas at
// it). The others stay live and rendered, but untouched by the store, until
// clicked - this reuses the app's existing single-active-canvas machinery
// instead of teaching every store action to be multi-canvas-aware.
function PageCanvasSlot({
  page,
  index,
  isInitiallyActive,
  zoom,
}: {
  page: PageData;
  index: number;
  isInitiallyActive: boolean;
  zoom: number;
}) {
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<FabricCanvas | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!canvasElRef.current) return;

    // Deferred one tick, with fabricCanvas only created inside the timeout:
    // React StrictMode's dev-only mount->cleanup->mount double-invoke would
    // otherwise create a canvas, start an async loadFromJSON, and dispose
    // that same canvas synchronously before the load resolves - Fabric then
    // hits its own internals on an already-disposed canvas (undefined
    // context). Deferring past the synchronous double-invoke means only the
    // surviving (second) mount ever actually creates one.
    let fabricCanvas: FabricCanvas | null = null;
    let cancelled = false;

    const timer = setTimeout(() => {
      if (cancelled || !canvasElRef.current) return;

      const created = new FabricCanvas(canvasElRef.current, {
        width: page.canvasSize.width,
        height: page.canvasSize.height,
        backgroundColor: "#ffffff",
        preserveObjectStacking: true,
      });
      fabricCanvas = created;
      fabricCanvasRef.current = created;

      created.loadFromJSON(page.canvasJSON as Record<string, unknown>).then(() => {
        if (cancelled || fabricCanvasRef.current !== created) return;
        // See the identical fix in editorStore's loadDesign/restore: a page
        // JSON without a `background` field (e.g. a hand-built blank page)
        // makes loadFromJSON clear backgroundColor to undefined.
        created.backgroundColor = "#ffffff";

        const locked = page.locked ?? false;
        for (const obj of created.getObjects()) {
          obj.set({ selectable: !locked, evented: !locked, lockMovementX: locked, lockMovementY: locked });
        }
        created.selection = !locked;

        created.setDimensions({ width: page.canvasSize.width * zoom, height: page.canvasSize.height * zoom });
        created.setZoom(zoom);
        created.requestRenderAll();
        setReady(true);

        if (isInitiallyActive) {
          useDesignStore.getState().focusPageCanvas(index, created);
        }
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (!fabricCanvas) return;

      // If this slot's canvas is still the one editorStore is wired to when
      // it goes away (page removed, or leaving scroll mode entirely), sync
      // its latest content back before disposing it - otherwise whatever
      // was last edited on it would be silently lost.
      if (useEditorStore.getState().canvas === fabricCanvas) {
        const pages = useDesignStore.getState().pages;
        const pageIndex = pages.findIndex((p) => p.id === page.id);
        if (pageIndex !== -1) {
          const nextPages = pages.slice();
          nextPages[pageIndex] = { ...nextPages[pageIndex], canvasJSON: fabricCanvas.toJSON() };
          useDesignStore.setState({ pages: nextPages });
        }
      }
      fabricCanvas.dispose();
      if (fabricCanvasRef.current === fabricCanvas) fabricCanvasRef.current = null;
    };
    // Only re-run this whole setup if the page identity changes - zoom
    // changes are handled by the separate effect below instead of
    // recreating the canvas (which would drop unsaved live edits).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  useEffect(() => {
    const fabricCanvas = fabricCanvasRef.current;
    if (!fabricCanvas || !ready) return;
    fabricCanvas.setDimensions({ width: page.canvasSize.width * zoom, height: page.canvasSize.height * zoom });
    fabricCanvas.setZoom(zoom);
    fabricCanvas.requestRenderAll();
  }, [zoom, ready, page.canvasSize.width, page.canvasSize.height]);

  const handleMouseDownCapture = () => {
    const fabricCanvas = fabricCanvasRef.current;
    if (!fabricCanvas) return;
    // Capture phase, before Fabric's own mousedown handler, so the focus
    // swap (which attaches this canvas's snapping/history listeners) has
    // already happened by the time Fabric starts processing the click.
    useDesignStore.getState().focusPageCanvas(index, fabricCanvas);
  };

  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const isActive = activePageIndex === index;

  const renderedWidth = page.canvasSize.width * zoom;
  const renderedHeight = page.canvasSize.height * zoom;
  // Vertical measurement resets at every page boundary, so unlike the
  // horizontal ruler (one shared bar pinned to the viewport, tracking
  // whichever page is focused) each page keeps its own vertical ruler,
  // scrolling with its own canvas. It sits flush against the left edge of
  // the content column (not next to wherever the canvas happens to be
  // centered) via a two-column grid, matching the horizontal ruler's own
  // left-aligned position above.
  const verticalViewport: RulerViewport = {
    scale: zoom,
    offsetX: 0,
    offsetY: 0,
    containerWidth: RULER_SIZE,
    containerHeight: renderedHeight,
  };

  return (
    <div className="flex w-full flex-col items-center gap-1.5" style={{ paddingBottom: PAGE_GAP }}>
      <span className="text-xs font-medium text-slate-400">Page {index + 1}</span>
      <div className="grid w-full" style={{ gridTemplateColumns: `${RULER_SIZE}px 1fr` }}>
        <div
          className="relative overflow-hidden border-r border-gray-100 bg-white"
          style={{ height: renderedHeight }}
        >
          <RulerTicks orientation="vertical" viewport={verticalViewport} />
        </div>
        <div className="flex justify-center">
          <div
            onMouseDownCapture={handleMouseDownCapture}
            className={`overflow-hidden rounded-sm shadow-md ring-2 transition-shadow ${
              isActive ? "ring-violet-400" : "ring-transparent"
            }`}
            style={{ width: renderedWidth }}
          >
            <canvas ref={canvasElRef} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ContinuousCanvas() {
  useEditorKeyboardShortcuts();

  const pages = useDesignStore((state) => state.pages);
  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const addPageInScrollMode = useDesignStore((state) => state.addPageInScrollMode);
  const zoom = useEditorStore((state) => state.zoom);

  // Only the page active when scroll mode was entered should self-focus on
  // mount - captured once (lazy initializer, never updated) so newly-added
  // pages below don't try to steal focus back.
  const [initialActiveIndex] = useState(activePageIndex);

  // Canva keeps a single horizontal ruler as a fixed chrome row above the
  // scrollable canvas in multi-page view - it doesn't repeat per page or
  // live inside the scrolling gray canvas area. One bar here, tracking
  // whichever page is currently focused (activePageIndex).
  const rulerContentRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [rulerWidth, setRulerWidth] = useState(0);

  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    // Measured off the scroll area itself rather than the ruler bar, so the
    // ticks span exactly the width pages are laid out in.
    const update = () => setRulerWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activePage = pages[activePageIndex];
  const renderedActiveWidth = activePage ? activePage.canvasSize.width * zoom : 0;
  // Each page renders as a [vertical ruler gutter | canvas] row, centered as
  // a whole block - so the canvas itself sits RULER_SIZE/2 right of the
  // block's own center. Account for that gutter here so the shared top
  // ruler's ticks land under the canvas, not under the centered block.
  const rulerViewport: RulerViewport = {
    scale: zoom,
    offsetX: (rulerWidth - renderedActiveWidth + RULER_SIZE) / 2,
    offsetY: 0,
    containerWidth: rulerWidth,
    containerHeight: RULER_SIZE,
  };

  return (
    <div className="flex h-full w-full flex-col">
      {/* A plain chrome row above the scrollable canvas - like Canva's, not
          layered on top of the gray canvas surface itself. Zero horizontal
          padding so it starts flush at x=0, matching single-page mode's ruler
          (Canvas.tsx) exactly - both modes must line up identically. */}
      <div className="shrink-0 overflow-hidden border-b border-gray-100 bg-white" style={{ height: RULER_SIZE }}>
        <div ref={rulerContentRef} className="relative h-full">
          <RulerTicks orientation="horizontal" viewport={rulerViewport} />
        </div>
      </div>
      <div
        ref={scrollAreaRef}
        className="hide-scrollbar flex flex-1 flex-col items-center overflow-x-hidden overflow-y-auto workspace-bg py-8"
      >
        {pages.map((page, index) => (
          <PageCanvasSlot
            key={page.id}
            page={page}
            index={index}
            isInitiallyActive={index === initialActiveIndex}
            zoom={zoom}
          />
        ))}
        <button
          type="button"
          onClick={addPageInScrollMode}
          title="Add page"
          aria-label="Add page"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-violet-300 text-violet-400 transition-colors hover:border-violet-400 hover:bg-violet-50 hover:text-violet-600"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
```
