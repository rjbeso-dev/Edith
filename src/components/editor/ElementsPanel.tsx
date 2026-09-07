"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft, Circle, Minus, QrCode, Sparkles, Square, X } from "lucide-react";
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

interface ElementsPanelProps {
  onClose: () => void;
  onOpenStock: () => void;
  onOpenQrCode: () => void;
}

export default function ElementsPanel({ onClose, onOpenStock, onOpenQrCode }: ElementsPanelProps) {
  const [activeCategory, setActiveCategory] = useState<Category["id"] | null>(null);
  const addRectangle = useEditorStore((state) => state.addRectangle);
  const addCircle = useEditorStore((state) => state.addCircle);
  const addLine = useEditorStore((state) => state.addLine);

  const handleSelectCategory = (id: Category["id"]) => {
    if (id === "stock") {
      onClose();
      onOpenStock();
      return;
    }
    if (id === "qrcode") {
      onClose();
      onOpenQrCode();
      return;
    }
    setActiveCategory(id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl shadow-violet-900/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          {activeCategory && (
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
            {activeCategory ? CATEGORIES.find((c) => c.id === activeCategory)?.label : "Elements"}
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

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {activeCategory === null && (
            <div className="grid grid-cols-3 gap-4">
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
            <div className="grid grid-cols-3 gap-4">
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
        </div>
      </div>
    </div>
  );
}
