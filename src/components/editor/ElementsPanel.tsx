"use client";

import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  Circle,
  Diamond,
  Grid3x3,
  Hexagon,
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
  X,
} from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { GRAPHIC_ICONS } from "@/lib/graphics/icons";

interface Category {
  id: "shapes" | "graphics" | "tables" | "stock" | "qrcode";
  label: string;
  icon: LucideIcon;
  swatch: string;
}

const CATEGORIES: Category[] = [
  { id: "shapes", label: "Shapes", icon: Shapes, swatch: "bg-violet-100 text-violet-600" },
  { id: "graphics", label: "Graphics", icon: Sparkles, swatch: "bg-amber-100 text-amber-600" },
  { id: "tables", label: "Tables", icon: Grid3x3, swatch: "bg-emerald-100 text-emerald-600" },
  { id: "stock", label: "Stock photos", icon: Sparkles, swatch: "bg-fuchsia-100 text-fuchsia-600" },
  { id: "qrcode", label: "QR code", icon: QrCode, swatch: "bg-indigo-100 text-indigo-600" },
];

const TABLE_SIZES: { rows: number; cols: number; label: string }[] = [
  { rows: 2, cols: 2, label: "2 x 2" },
  { rows: 3, cols: 3, label: "3 x 3" },
  { rows: 4, cols: 3, label: "4 x 3" },
  { rows: 2, cols: 4, label: "2 x 4" },
];

interface SearchableItem {
  id: string;
  label: string;
  icon: LucideIcon;
  swatch: string;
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
  { id: "rectangle", label: "Rectangle", icon: Square, swatch: "bg-violet-100 text-violet-600", action: "addRectangle" },
  { id: "circle", label: "Circle", icon: Circle, swatch: "bg-violet-100 text-violet-600", action: "addCircle" },
  { id: "triangle", label: "Triangle", icon: Triangle, swatch: "bg-violet-100 text-violet-600", action: "addTriangle" },
  { id: "star", label: "Star", icon: Star, swatch: "bg-violet-100 text-violet-600", action: "addStar" },
  { id: "diamond", label: "Diamond", icon: Diamond, swatch: "bg-violet-100 text-violet-600", action: "addDiamond" },
  { id: "pentagon", label: "Pentagon", icon: Pentagon, swatch: "bg-violet-100 text-violet-600", action: "addPentagon" },
  { id: "hexagon", label: "Hexagon", icon: Hexagon, swatch: "bg-violet-100 text-violet-600", action: "addHexagon" },
  { id: "arrow", label: "Arrow", icon: ArrowRight, swatch: "bg-violet-100 text-violet-600", action: "addArrow" },
  { id: "speech-bubble", label: "Speech bubble", icon: MessageSquare, swatch: "bg-violet-100 text-violet-600", action: "addSpeechBubble" },
  { id: "cross", label: "Cross", icon: Plus, swatch: "bg-violet-100 text-violet-600", action: "addCross" },
  { id: "line", label: "Line", icon: Minus, swatch: "bg-violet-100 text-violet-600", action: "addLine" },
  { id: "stock", label: "Stock photos", icon: Sparkles, swatch: "bg-fuchsia-100 text-fuchsia-600", action: "openStock" },
  { id: "qrcode", label: "QR code", icon: QrCode, swatch: "bg-indigo-100 text-indigo-600", action: "openQrCode" },
];

interface ElementsPanelProps {
  onClose: () => void;
  onOpenStock: () => void;
  onOpenQrCode: () => void;
}

export default function ElementsPanel({ onClose, onOpenStock, onOpenQrCode }: ElementsPanelProps) {
  const [activeCategory, setActiveCategory] = useState<Category["id"] | null>(null);
  const [query, setQuery] = useState("");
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

  const isSearching = query.trim().length > 0;
  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return SEARCHABLE_ITEMS.filter((item) => item.label.toLowerCase().includes(trimmed));
  }, [query]);
  const filteredGraphics = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return GRAPHIC_ICONS.filter((icon) => icon.label.toLowerCase().includes(trimmed));
  }, [query]);

  const handleSelectCategory = (id: Category["id"]) => {
    if (id === "stock") {
      onOpenStock();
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
          filteredItems.length > 0 || filteredGraphics.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {filteredItems.map(({ id, label, icon: Icon, swatch, ...item }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSearchItem({ id, label, icon: Icon, swatch, ...item })}
                  className={shapeButtonClass}
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-full ${swatch}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">{label}</span>
                </button>
              ))}
              {filteredGraphics.map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  onClick={() => addSvgGraphic(icon.svg)}
                  className={shapeButtonClass}
                >
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600"
                    dangerouslySetInnerHTML={{ __html: icon.svg }}
                    style={{ padding: 12 }}
                  />
                  <span className="text-xs font-medium text-slate-700">{icon.label}</span>
                </button>
              ))}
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
              <div className="grid grid-cols-3 gap-3">
                <button type="button" onClick={addRectangle} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Square className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Rectangle</span>
                </button>
                <button type="button" onClick={addCircle} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Circle className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Circle</span>
                </button>
                <button type="button" onClick={addTriangle} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Triangle className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Triangle</span>
                </button>
                <button type="button" onClick={addDiamond} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Diamond className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Diamond</span>
                </button>
                <button type="button" onClick={addPentagon} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Pentagon className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Pentagon</span>
                </button>
                <button type="button" onClick={addHexagon} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Hexagon className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Hexagon</span>
                </button>
                <button type="button" onClick={addStar} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Star className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Star</span>
                </button>
                <button type="button" onClick={addArrow} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <ArrowRight className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Arrow</span>
                </button>
                <button type="button" onClick={addCross} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Plus className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Cross</span>
                </button>
                <button type="button" onClick={addSpeechBubble} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <MessageSquare className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Speech bubble</span>
                </button>
                <button type="button" onClick={addLine} className={shapeButtonClass}>
                  <div className={swatchClass}>
                    <Minus className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Line</span>
                </button>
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
