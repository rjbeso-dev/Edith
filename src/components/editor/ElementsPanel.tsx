"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  Circle,
  Diamond,
  Grid3x3,
  Hexagon,
  Loader2,
  MessageSquare,
  Minus,
  Pentagon,
  Plus,
  QrCode,
  Search,
  Shapes,
  Sparkles,
  Square,
  Star,
  Triangle,
  Video,
  X,
} from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { GRAPHIC_ICONS } from "@/lib/graphics/icons";
import { isUnsplashConfigured, searchStockPhotos, type UnsplashPhoto } from "@/lib/stock/unsplash";
import { isPexelsConfigured, searchStockVideos, type PexelsVideo } from "@/lib/stock/pexels";

const SEARCH_DEBOUNCE_MS = 400;
const INLINE_STOCK_RESULT_LIMIT = 6;

interface Category {
  id: "shapes" | "graphics" | "tables" | "stock" | "stock-videos" | "qrcode";
  label: string;
  icon: LucideIcon;
  swatch: string;
}

const CATEGORIES: Category[] = [
  { id: "shapes", label: "Shapes", icon: Shapes, swatch: "bg-violet-100 text-violet-600" },
  { id: "graphics", label: "Graphics", icon: Sparkles, swatch: "bg-amber-100 text-amber-600" },
  { id: "tables", label: "Tables", icon: Grid3x3, swatch: "bg-emerald-100 text-emerald-600" },
  { id: "stock", label: "Stock photos", icon: Sparkles, swatch: "bg-fuchsia-100 text-fuchsia-600" },
  { id: "stock-videos", label: "Stock videos", icon: Video, swatch: "bg-sky-100 text-sky-600" },
  { id: "qrcode", label: "QR code", icon: QrCode, swatch: "bg-indigo-100 text-indigo-600" },
];

function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const TABLE_SIZES: { rows: number; cols: number; label: string }[] = [
  { rows: 2, cols: 2, label: "2 x 2" },
  { rows: 3, cols: 3, label: "3 x 3" },
  { rows: 4, cols: 3, label: "4 x 3" },
  { rows: 2, cols: 4, label: "2 x 4" },
];

type ShapeSection = "Lines" | "Basic shapes" | "Polygons" | "Stars" | "Arrows" | "Callouts";

interface SearchableItem {
  id: string;
  label: string;
  icon: LucideIcon;
  swatch: string;
  section?: ShapeSection;
  action:
    | "addRectangle"
    | "addCircle"
    | "addLine"
    | "addTriangle"
    | "addStar"
    | "addDiamond"
    | "addPentagon"
    | "addHexagon"
    | "addArrow"
    | "addSpeechBubble"
    | "addCross"
    | "openStock"
    | "openQrCode";
}

const SEARCHABLE_ITEMS: SearchableItem[] = [
  { id: "line", label: "Line", icon: Minus, swatch: "bg-violet-100 text-violet-600", section: "Lines", action: "addLine" },
  { id: "rectangle", label: "Rectangle", icon: Square, swatch: "bg-violet-100 text-violet-600", section: "Basic shapes", action: "addRectangle" },
  { id: "circle", label: "Circle", icon: Circle, swatch: "bg-violet-100 text-violet-600", section: "Basic shapes", action: "addCircle" },
  { id: "triangle", label: "Triangle", icon: Triangle, swatch: "bg-violet-100 text-violet-600", section: "Basic shapes", action: "addTriangle" },
  { id: "diamond", label: "Diamond", icon: Diamond, swatch: "bg-violet-100 text-violet-600", section: "Polygons", action: "addDiamond" },
  { id: "pentagon", label: "Pentagon", icon: Pentagon, swatch: "bg-violet-100 text-violet-600", section: "Polygons", action: "addPentagon" },
  { id: "hexagon", label: "Hexagon", icon: Hexagon, swatch: "bg-violet-100 text-violet-600", section: "Polygons", action: "addHexagon" },
  { id: "star", label: "Star", icon: Star, swatch: "bg-violet-100 text-violet-600", section: "Stars", action: "addStar" },
  { id: "arrow", label: "Arrow", icon: ArrowRight, swatch: "bg-violet-100 text-violet-600", section: "Arrows", action: "addArrow" },
  { id: "speech-bubble", label: "Speech bubble", icon: MessageSquare, swatch: "bg-violet-100 text-violet-600", section: "Callouts", action: "addSpeechBubble" },
  { id: "cross", label: "Cross", icon: Plus, swatch: "bg-violet-100 text-violet-600", section: "Callouts", action: "addCross" },
  { id: "stock", label: "Stock photos", icon: Sparkles, swatch: "bg-fuchsia-100 text-fuchsia-600", action: "openStock" },
  { id: "qrcode", label: "QR code", icon: QrCode, swatch: "bg-indigo-100 text-indigo-600", action: "openQrCode" },
];

const SHAPE_SECTION_ORDER: ShapeSection[] = ["Lines", "Basic shapes", "Polygons", "Stars", "Arrows", "Callouts"];

interface ElementsPanelProps {
  onClose: () => void;
  onOpenStock: (initialQuery?: string) => void;
  onOpenStockVideos: (initialQuery?: string) => void;
  onOpenQrCode: () => void;
}

export default function ElementsPanel({ onClose, onOpenStock, onOpenStockVideos, onOpenQrCode }: ElementsPanelProps) {
  const [activeCategory, setActiveCategory] = useState<Category["id"] | null>(null);
  const [query, setQuery] = useState("");
  const [customRows, setCustomRows] = useState("3");
  const [customCols, setCustomCols] = useState("3");
  const [photoResults, setPhotoResults] = useState<UnsplashPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [videoResults, setVideoResults] = useState<PexelsVideo[]>([]);
  const [videosLoading, setVideosLoading] = useState(false);
  const addRectangle = useEditorStore((state) => state.addRectangle);
  const addCircle = useEditorStore((state) => state.addCircle);
  const addLine = useEditorStore((state) => state.addLine);
  const addTriangle = useEditorStore((state) => state.addTriangle);
  const addStar = useEditorStore((state) => state.addStar);
  const addDiamond = useEditorStore((state) => state.addDiamond);
  const addPentagon = useEditorStore((state) => state.addPentagon);
  const addHexagon = useEditorStore((state) => state.addHexagon);
  const addArrow = useEditorStore((state) => state.addArrow);
  const addSpeechBubble = useEditorStore((state) => state.addSpeechBubble);
  const addCross = useEditorStore((state) => state.addCross);
  const addSvgGraphic = useEditorStore((state) => state.addSvgGraphic);
  const addTable = useEditorStore((state) => state.addTable);
  const addImage = useEditorStore((state) => state.addImage);

  const isSearching = query.trim().length > 0;
  const trimmedQuery = query.trim().toLowerCase();

  useEffect(() => {
    if (!trimmedQuery || !isUnsplashConfigured()) {
      const clear = setTimeout(() => setPhotoResults([]), 0);
      return () => clearTimeout(clear);
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setPhotosLoading(true);
      searchStockPhotos(trimmedQuery)
        .then((results) => {
          if (!cancelled) setPhotoResults(results);
        })
        .catch(() => {
          if (!cancelled) setPhotoResults([]);
        })
        .finally(() => {
          if (!cancelled) setPhotosLoading(false);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);

  useEffect(() => {
    if (!trimmedQuery || !isPexelsConfigured()) {
      const clear = setTimeout(() => setVideoResults([]), 0);
      return () => clearTimeout(clear);
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setVideosLoading(true);
      searchStockVideos(trimmedQuery)
        .then((results) => {
          if (!cancelled) setVideoResults(results);
        })
        .catch(() => {
          if (!cancelled) setVideoResults([]);
        })
        .finally(() => {
          if (!cancelled) setVideosLoading(false);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmedQuery]);
  const filteredShapes = useMemo(() => {
    if (!trimmedQuery) return [];
    return SEARCHABLE_ITEMS.filter((item) => item.section && item.label.toLowerCase().includes(trimmedQuery));
  }, [trimmedQuery]);
  const filteredGraphics = useMemo(() => {
    if (!trimmedQuery) return [];
    return GRAPHIC_ICONS.filter((icon) => icon.label.toLowerCase().includes(trimmedQuery));
  }, [trimmedQuery]);
  const filteredTables = useMemo(() => {
    if (!trimmedQuery || !"tables".includes(trimmedQuery)) return [];
    return TABLE_SIZES;
  }, [trimmedQuery]);
  const filteredTools = useMemo(() => {
    if (!trimmedQuery) return [];
    return SEARCHABLE_ITEMS.filter((item) => !item.section && item.label.toLowerCase().includes(trimmedQuery));
  }, [trimmedQuery]);
  const hasSearchResults =
    filteredShapes.length > 0 ||
    filteredGraphics.length > 0 ||
    filteredTables.length > 0 ||
    filteredTools.length > 0 ||
    photoResults.length > 0 ||
    videoResults.length > 0 ||
    photosLoading ||
    videosLoading;
  const shapeSections = useMemo(() => {
    return SHAPE_SECTION_ORDER.map((section) => ({
      section,
      items: SEARCHABLE_ITEMS.filter((item) => item.section === section),
    })).filter((group) => group.items.length > 0);
  }, []);

  const handleSelectCategory = (id: Category["id"]) => {
    if (id === "stock") {
      onOpenStock();
      return;
    }
    if (id === "stock-videos") {
      onOpenStockVideos();
      return;
    }
    if (id === "qrcode") {
      onOpenQrCode();
      return;
    }
    setActiveCategory(id);
  };

  const handleSearchItem = (item: SearchableItem) => {
    switch (item.action) {
      case "addRectangle":
        addRectangle();
        return;
      case "addCircle":
        addCircle();
        return;
      case "addTriangle":
        addTriangle();
        return;
      case "addStar":
        addStar();
        return;
      case "addDiamond":
        addDiamond();
        return;
      case "addPentagon":
        addPentagon();
        return;
      case "addHexagon":
        addHexagon();
        return;
      case "addArrow":
        addArrow();
        return;
      case "addSpeechBubble":
        addSpeechBubble();
        return;
      case "addCross":
        addCross();
        return;
      case "addLine":
        addLine();
        return;
      case "openStock":
        onOpenStock();
        return;
      case "openQrCode":
        onOpenQrCode();
        return;
    }
  };

  const shapeButtonClass =
    "flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center transition-all hover:border-violet-300 hover:shadow-md";
  const swatchClass = "flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-600";

  return (
    <div className="flex h-full w-80 shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
        {activeCategory && !isSearching && (
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            title="Back to categories"
            aria-label="Back to categories"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <h2 className="flex-1 text-sm font-semibold text-slate-900">
          {!isSearching && activeCategory
            ? CATEGORIES.find((c) => c.id === activeCategory)?.label
            : "Elements"}
        </h2>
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
            placeholder="Search elements"
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {isSearching ? (
          hasSearchResults ? (
            <div className="flex flex-col gap-5">
              {filteredShapes.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-slate-500">Shapes</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredShapes.map((item) => (
                      <button key={item.id} type="button" onClick={() => handleSearchItem(item)} className={shapeButtonClass}>
                        <div className={`flex h-12 w-12 items-center justify-center rounded-full ${item.swatch}`}>
                          <item.icon className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-medium text-slate-700">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredGraphics.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-slate-500">Graphics</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredGraphics.map((icon) => (
                      <button key={icon.id} type="button" onClick={() => addSvgGraphic(icon.svg)} className={shapeButtonClass}>
                        <div
                          className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600"
                          dangerouslySetInnerHTML={{ __html: icon.svg }}
                          style={{ padding: 12 }}
                        />
                        <span className="text-xs font-medium text-slate-700">{icon.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isUnsplashConfigured() && (photosLoading || photoResults.length > 0) && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-500">Photos</h3>
                    {photoResults.length > INLINE_STOCK_RESULT_LIMIT && (
                      <button
                        type="button"
                        onClick={() => onOpenStock(query.trim())}
                        className="text-xs font-medium text-violet-600 hover:underline"
                      >
                        See all
                      </button>
                    )}
                  </div>
                  {photosLoading ? (
                    <div className="flex items-center justify-center py-6 text-xs text-slate-400">
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Searching photos...
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3">
                      {photoResults.slice(0, INLINE_STOCK_RESULT_LIMIT).map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => addImage(photo.regularUrl)}
                          title={photo.description}
                          className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition-all hover:border-violet-300 hover:shadow-md"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.thumbUrl}
                            alt={photo.description}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isPexelsConfigured() && (videosLoading || videoResults.length > 0) && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-500">Videos</h3>
                    {videoResults.length > INLINE_STOCK_RESULT_LIMIT && (
                      <button
                        type="button"
                        onClick={() => onOpenStockVideos(query.trim())}
                        className="text-xs font-medium text-violet-600 hover:underline"
                      >
                        See all
                      </button>
                    )}
                  </div>
                  {videosLoading ? (
                    <div className="flex items-center justify-center py-6 text-xs text-slate-400">
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Searching videos...
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-3">
                      {videoResults.slice(0, INLINE_STOCK_RESULT_LIMIT).map((video) => (
                        <button
                          key={video.id}
                          type="button"
                          onClick={() => addImage(video.thumbnailUrl)}
                          title={video.description}
                          className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition-all hover:border-violet-300 hover:shadow-md"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnailUrl}
                            alt={video.description}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute bottom-1 right-1 rounded-md bg-slate-900/70 px-1 py-0.5 text-[9px] font-medium text-white">
                            {formatDuration(video.durationSeconds)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {filteredTables.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-slate-500">Tables</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredTables.map(({ rows, cols, label }) => (
                      <button key={label} type="button" onClick={() => addTable(rows, cols)} className={shapeButtonClass}>
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                          <Grid3x3 className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-medium text-slate-700">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredTools.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-slate-500">More</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredTools.map((item) => (
                      <button key={item.id} type="button" onClick={() => handleSearchItem(item)} className={shapeButtonClass}>
                        <div className={`flex h-12 w-12 items-center justify-center rounded-full ${item.swatch}`}>
                          <item.icon className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-medium text-slate-700">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">No elements found.</p>
          )
        ) : (
          <>
            {activeCategory === null && (
              <div className="grid grid-cols-2 gap-3">
                {CATEGORIES.map(({ id, label, icon: Icon, swatch }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectCategory(id)}
                    className={shapeButtonClass}
                  >
                    <div className={`flex h-12 w-12 items-center justify-center rounded-full ${swatch}`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="text-xs font-medium text-slate-700">{label}</span>
                  </button>
                ))}
              </div>
            )}

            {activeCategory === "shapes" && (
              <div className="flex flex-col gap-5">
                {shapeSections.map(({ section, items }) => (
                  <div key={section}>
                    <h3 className="mb-2 text-xs font-semibold text-slate-500">{section}</h3>
                    <div className="grid grid-cols-3 gap-3">
                      {items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSearchItem(item)}
                          title={item.label}
                          className={shapeButtonClass}
                        >
                          <div className={swatchClass}>
                            <item.icon className="h-6 w-6" />
                          </div>
                          <span className="text-xs font-medium text-slate-700">{item.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeCategory === "graphics" && (
              <div className="grid grid-cols-3 gap-3">
                {GRAPHIC_ICONS.map((icon) => (
                  <button
                    key={icon.id}
                    type="button"
                    onClick={() => addSvgGraphic(icon.svg)}
                    title={icon.label}
                    className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-center transition-all hover:border-violet-300 hover:shadow-md"
                  >
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-600"
                      dangerouslySetInnerHTML={{ __html: icon.svg }}
                      style={{ padding: 10 }}
                    />
                    <span className="truncate text-[11px] font-medium text-slate-700">{icon.label}</span>
                  </button>
                ))}
              </div>
            )}

            {activeCategory === "tables" && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                  {TABLE_SIZES.map(({ rows, cols, label }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => addTable(rows, cols)}
                      className={shapeButtonClass}
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                        <Grid3x3 className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-medium text-slate-700">{label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3">
                  <p className="text-xs font-medium text-slate-500">Custom size</p>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 text-xs text-slate-500">
                      Rows
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={customRows}
                        onChange={(e) => setCustomRows(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                      />
                    </label>
                    <label className="flex-1 text-xs text-slate-500">
                      Columns
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={customCols}
                        onChange={(e) => setCustomCols(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const rows = Math.min(20, Math.max(1, Math.round(Number(customRows)) || 1));
                      const cols = Math.min(20, Math.max(1, Math.round(Number(customCols)) || 1));
                      addTable(rows, cols);
                    }}
                    className="mt-1 flex h-9 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-sm font-medium text-white shadow-md shadow-violet-500/25 transition-opacity hover:opacity-90"
                  >
                    Insert table
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
