"use client";

import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, Circle, Minus, QrCode, Search, Sparkles, Square, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";

interface Category {
  id: "shapes" | "stock" | "qrcode";
  label: string;
  icon: LucideIcon;
  swatch: string;
}

const CATEGORIES: Category[] = [
  { id: "shapes", label: "Shapes", icon: Square, swatch: "bg-violet-100 text-violet-600" },
  { id: "stock", label: "Stock photos", icon: Sparkles, swatch: "bg-fuchsia-100 text-fuchsia-600" },
  { id: "qrcode", label: "QR code", icon: QrCode, swatch: "bg-indigo-100 text-indigo-600" },
];

interface SearchableItem {
  id: string;
  label: string;
  icon: LucideIcon;
  swatch: string;
  action: "addRectangle" | "addCircle" | "addLine" | "openStock" | "openQrCode";
}

const SEARCHABLE_ITEMS: SearchableItem[] = [
  { id: "rectangle", label: "Rectangle", icon: Square, swatch: "bg-violet-100 text-violet-600", action: "addRectangle" },
  { id: "circle", label: "Circle", icon: Circle, swatch: "bg-violet-100 text-violet-600", action: "addCircle" },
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

  const isSearching = query.trim().length > 0;
  const filteredItems = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return SEARCHABLE_ITEMS.filter((item) => item.label.toLowerCase().includes(trimmed));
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
          filteredItems.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {filteredItems.map(({ id, label, icon: Icon, swatch, ...item }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSearchItem({ id, label, icon: Icon, swatch, ...item })}
                  className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-full ${swatch}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">{label}</span>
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
                    className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center transition-all hover:border-violet-300 hover:shadow-md"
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
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={addRectangle}
                  className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                    <Square className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Rectangle</span>
                </button>
                <button
                  type="button"
                  onClick={addCircle}
                  className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                    <Circle className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Circle</span>
                </button>
                <button
                  type="button"
                  onClick={addLine}
                  className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                    <Minus className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-medium text-slate-700">Line</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
