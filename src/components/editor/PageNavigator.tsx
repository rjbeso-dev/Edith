"use client";

import { useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useDesignStore } from "@/lib/store/designStore";

const THUMB_HEIGHT = 44;
const THUMB_MAX_WIDTH = 64;

export default function PageNavigator() {
  const pages = useDesignStore((state) => state.pages);
  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const switchToPage = useDesignStore((state) => state.switchToPage);
  const addPage = useDesignStore((state) => state.addPage);
  const duplicatePage = useDesignStore((state) => state.duplicatePage);
  const removePage = useDesignStore((state) => state.removePage);
  const reorderPage = useDesignStore((state) => state.reorderPage);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  function handleDrop(targetIndex: number) {
    if (dragIndex === null) return;
    reorderPage(dragIndex, targetIndex);
    setDragIndex(null);
    setDropIndex(null);
  }

  return (
    <div className="flex h-20 shrink-0 items-center gap-2 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2">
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
            className={`group flex shrink-0 flex-col items-center gap-1 rounded-lg border-2 p-1 transition-colors ${
              isActive ? "border-violet-500 bg-violet-50" : "border-transparent hover:bg-slate-50"
            } ${isDropTarget ? "border-l-2 border-l-violet-500" : ""}`}
          >
            <button
              type="button"
              onClick={() => switchToPage(index)}
              title={`Page ${index + 1}`}
              aria-label={`Switch to page ${index + 1}`}
              className="flex items-center justify-center rounded-md border border-slate-200 bg-white shadow-sm"
              style={{ width: thumbWidth, height: THUMB_HEIGHT }}
            >
              <span className="text-[10px] font-medium text-slate-400">{index + 1}</span>
            </button>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  duplicatePage(index);
                }}
                title="Duplicate page"
                aria-label="Duplicate page"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-600"
              >
                <Copy className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removePage(index);
                }}
                disabled={pages.length === 1}
                title="Delete page"
                aria-label="Delete page"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
              >
                <Trash2 className="h-3 w-3" />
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
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-violet-300 text-violet-400 transition-colors hover:border-violet-400 hover:bg-violet-50 hover:text-violet-600"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
