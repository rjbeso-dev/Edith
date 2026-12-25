"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  ChevronRight,
  Circle,
  Diamond,
  Frame,
  Grid3x3,
  Hexagon,
  Image as ImageIcon,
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
  id:
    | "shapes"
    | "graphics"
    | "frames"
    | "charts"
    | "tables"
    | "stock"
    | "stock-videos"
    | "qrcode";
  label: string;
  description: string;
  icon: LucideIcon;
}

const CATEGORIES: Category[] = [
  { id: "shapes", label: "Shapes", description: "Lines, polygons, arrows", icon: Shapes },
  { id: "graphics", label: "Graphics", description: "Icons and illustrations", icon: Sparkles },
  { id: "frames", label: "Frames", description: "Crop photos to a shape", icon: Frame },
  { id: "charts", label: "Charts", description: "Bar, line, pie and donut", icon: BarChart3 },
  { id: "tables", label: "Tables", description: "Rows and columns", icon: Grid3x3 },
  { id: "stock", label: "Stock photos", description: "Free library photos", icon: ImageIcon },
  { id: "stock-videos", label: "Stock videos", description: "Free library clips", icon: Video },
  { id: "qrcode", label: "QR code", description: "Generate from a link", icon: QrCode },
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
  { id: "line", label: "Line", icon: Minus, section: "Lines", action: "addLine" },
  { id: "rectangle", label: "Rectangle", icon: Square, section: "Basic shapes", action: "addRectangle" },
  { id: "circle", label: "Circle", icon: Circle, section: "Basic shapes", action: "addCircle" },
  { id: "triangle", label: "Triangle", icon: Triangle, section: "Basic shapes", action: "addTriangle" },
  { id: "diamond", label: "Diamond", icon: Diamond, section: "Polygons", action: "addDiamond" },
  { id: "pentagon", label: "Pentagon", icon: Pentagon, section: "Polygons", action: "addPentagon" },
  { id: "hexagon", label: "Hexagon", icon: Hexagon, section: "Polygons", action: "addHexagon" },
  { id: "star", label: "Star", icon: Star, section: "Stars", action: "addStar" },
  { id: "arrow", label: "Arrow", icon: ArrowRight, section: "Arrows", action: "addArrow" },
  { id: "speech-bubble", label: "Speech bubble", icon: MessageSquare, section: "Callouts", action: "addSpeechBubble" },
  { id: "cross", label: "Cross", icon: Plus, section: "Callouts", action: "addCross" },
  { id: "stock", label: "Stock photos", icon: Sparkles, action: "openStock" },
  { id: "qrcode", label: "QR code", icon: QrCode, action: "openQrCode" },
];

const SHAPE_SECTION_ORDER: ShapeSection[] = ["Lines", "Basic shapes", "Polygons", "Stars", "Arrows", "Callouts"];

interface ElementsPanelProps {
  onClose: () => void;
  onOpenStock: (initialQuery?: string) => void;
  onOpenStockVideos: (initialQuery?: string) => void;
  onOpenQrCode: () => void;
  onOpenFrames: () => void;
  onOpenCharts: () => void;
}

export default function ElementsPanel({
  onClose,
  onOpenStock,
  onOpenStockVideos,
  onOpenQrCode,
  onOpenFrames,
  onOpenCharts,
}: ElementsPanelProps) {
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
    if (id === "frames") {
      onOpenFrames();
      return;
    }
    if (id === "charts") {
      onOpenCharts();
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
    "flex flex-col items-center gap-2 rounded-lg border border-hairline bg-surface p-3 text-center transition-colors hover:bg-subtle";
  const swatchClass = "flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-ink-2";

  return (
    <div className="flex h-full w-80 shrink-0 flex-col overflow-hidden border-r border-hairline bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-hairline px-4 py-3">
        {activeCategory && !isSearching && (
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            title="Back to categories"
            aria-label="Back to categories"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-subtle hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <h2 className="flex-1 text-sm font-semibold text-ink">
          {!isSearching && activeCategory
            ? CATEGORIES.find((c) => c.id === activeCategory)?.label
            : "Elements"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          aria-label="Close"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-subtle hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="border-b border-hairline px-4 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search elements"
            className="w-full rounded-xl border border-hairline py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {isSearching ? (
          hasSearchResults ? (
            <div className="flex flex-col gap-5">
              {filteredShapes.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-ink-2">Shapes</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredShapes.map((item) => (
                      <button key={item.id} type="button" onClick={() => handleSearchItem(item)} className={shapeButtonClass}>
                        <div className={swatchClass}>
                          <item.icon className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-medium text-ink">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredGraphics.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-ink-2">Graphics</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredGraphics.map((icon) => (
                      <button key={icon.id} type="button" onClick={() => addSvgGraphic(icon.svg)} className={shapeButtonClass}>
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-ink-2"
                          dangerouslySetInnerHTML={{ __html: icon.svg }}
                          style={{ padding: 12 }}
                        />
                        <span className="text-xs font-medium text-ink">{icon.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isUnsplashConfigured() && (photosLoading || photoResults.length > 0) && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-ink-2">Photos</h3>
                    {photoResults.length > INLINE_STOCK_RESULT_LIMIT && (
                      <button
                        type="button"
                        onClick={() => onOpenStock(query.trim())}
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        See all
                      </button>
                    )}
                  </div>
                  {photosLoading ? (
                    <div className="flex items-center justify-center py-6 text-xs text-ink-3">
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
                          className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-hairline bg-subtle transition-all hover:border-brand hover:shadow-md"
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
                    <h3 className="text-xs font-semibold text-ink-2">Videos</h3>
                    {videoResults.length > INLINE_STOCK_RESULT_LIMIT && (
                      <button
                        type="button"
                        onClick={() => onOpenStockVideos(query.trim())}
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        See all
                      </button>
                    )}
                  </div>
                  {videosLoading ? (
                    <div className="flex items-center justify-center py-6 text-xs text-ink-3">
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
                          className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-hairline bg-subtle transition-all hover:border-brand hover:shadow-md"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={video.thumbnailUrl}
                            alt={video.description}
                            className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <span className="absolute bottom-1 right-1 rounded-md bg-ink/70 px-1 py-0.5 text-[9px] font-medium text-white">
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
                  <h3 className="mb-2 text-xs font-semibold text-ink-2">Tables</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredTables.map(({ rows, cols, label }) => (
                      <button key={label} type="button" onClick={() => addTable(rows, cols)} className={shapeButtonClass}>
                        <div className={swatchClass}>
                          <Grid3x3 className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-medium text-ink">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {filteredTools.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-ink-2">More</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {filteredTools.map((item) => (
                      <button key={item.id} type="button" onClick={() => handleSearchItem(item)} className={shapeButtonClass}>
                        <div className={swatchClass}>
                          <item.icon className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-medium text-ink">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-ink-3">No elements found.</p>
          )
        ) : (
          <>
            {activeCategory === null && (
              <div className="-mx-2 flex flex-col">
                {CATEGORIES.map(({ id, label, description, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectCategory(id)}
                    className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-subtle"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sunken text-ink-2">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{label}</span>
                      <span className="block truncate text-[11px] text-ink-3">{description}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-3" />
                  </button>
                ))}
              </div>
            )}

            {activeCategory === "shapes" && (
              <div className="flex flex-col gap-5">
                {shapeSections.map(({ section, items }) => (
                  <div key={section}>
                    <h3 className="mb-2 text-xs font-semibold text-ink-2">{section}</h3>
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
                          <span className="text-xs font-medium text-ink">{item.label}</span>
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
                    className="flex flex-col items-center gap-1.5 rounded-xl border border-hairline p-3 text-center transition-all hover:border-brand hover:shadow-md"
                  >
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-ink-2"
                      dangerouslySetInnerHTML={{ __html: icon.svg }}
                      style={{ padding: 10 }}
                    />
                    <span className="truncate text-[11px] font-medium text-ink">{icon.label}</span>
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
                      <div className={swatchClass}>
                        <Grid3x3 className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-medium text-ink">{label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-hairline p-3">
                  <p className="text-xs font-medium text-ink-2">Custom size</p>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 text-xs text-ink-2">
                      Rows
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={customRows}
                        onChange={(e) => setCustomRows(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-hairline px-2 py-1.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      />
                    </label>
                    <label className="flex-1 text-xs text-ink-2">
                      Columns
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={customCols}
                        onChange={(e) => setCustomCols(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-hairline px-2 py-1.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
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
                    className="mt-1 flex h-9 items-center justify-center rounded-xl bg-brand text-sm font-medium text-white transition-opacity hover:opacity-90"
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
