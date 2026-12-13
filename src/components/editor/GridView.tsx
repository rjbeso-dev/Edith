"use client";

import { useEffect, useState } from "react";
import { Copy, Eye, EyeOff, Lock, Plus, Trash2, Unlock, X } from "lucide-react";
import { useDesignStore } from "@/lib/store/designStore";

export default function GridView({ onClose }: { onClose: () => void }) {
  const pages = useDesignStore((state) => state.pages);
  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const switchToPage = useDesignStore((state) => state.switchToPage);
  const addPage = useDesignStore((state) => state.addPage);
  const duplicatePage = useDesignStore((state) => state.duplicatePage);
  const removePage = useDesignStore((state) => state.removePage);
  const reorderPage = useDesignStore((state) => state.reorderPage);
  const togglePageHidden = useDesignStore((state) => state.togglePageHidden);
  const togglePageLocked = useDesignStore((state) => state.togglePageLocked);
  const renderPageThumbnails = useDesignStore((state) => state.renderPageThumbnails);

  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  useEffect(() => {
    // Deferred one tick, only starting the actual (canvas-hijacking) work
    // inside the timeout: React StrictMode's dev-only mount->cleanup->mount
    // double-invoke would otherwise let both invocations call
    // renderPageThumbnails() concurrently - the `cancelled` flag only
    // gates which one's result gets applied, not the work itself, so both
    // would race to repeatedly reload the one shared live canvas with each
    // page's JSON in turn. Deferring past the synchronous double-invoke
    // means only the surviving (second) mount ever actually starts it.
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      renderPageThumbnails().then((results) => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const { page, dataUrl } of results) map[page.id] = dataUrl;
        setThumbnails(map);
        setLoading(false);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // Rendering thumbnails is a one-shot snapshot of current state, not a
    // live subscription - deliberately not re-running as pages change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleDrop(targetIndex: number) {
    if (dragIndex === null) return;
    reorderPage(dragIndex, targetIndex);
    setDragIndex(null);
    setDropIndex(null);
  }

  async function handleSelect(index: number) {
    await switchToPage(index);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6" onClick={onClose}>
      <div
        className="flex max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl shadow-violet-900/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">All pages · {pages.length}</h2>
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
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {pages.map((page, index) => {
              const isActive = index === activePageIndex;
              const isDropTarget = dropIndex === index && dragIndex !== index;
              const thumb = thumbnails[page.id];

              return (
                <div
                  key={page.id}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropIndex(index);
                  }}
                  onDragLeave={() => setDropIndex((current) => (current === index ? null : current))}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(index);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDropIndex(null);
                  }}
                  className={`group flex flex-col overflow-hidden rounded-xl border-2 transition-all ${
                    isActive ? "border-violet-500" : "border-slate-200 hover:border-violet-300 hover:shadow-md"
                  } ${isDropTarget ? "border-l-4 border-l-violet-500" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(index)}
                    title={`Page ${index + 1}`}
                    aria-label={`Switch to page ${index + 1}`}
                    className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-slate-50"
                  >
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={`Page ${index + 1}`}
                        className={`h-full w-full object-contain ${page.hidden ? "opacity-40" : ""}`}
                      />
                    ) : (
                      <span className="text-xs text-slate-300">{loading ? "..." : index + 1}</span>
                    )}
                    {page.locked && (
                      <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900/70 text-white">
                        <Lock className="h-3 w-3" />
                      </span>
                    )}
                  </button>

                  <div className="flex items-center gap-0.5 border-t border-slate-200 px-1.5 py-1">
                    <span className="flex-1 text-xs font-medium text-slate-500">{index + 1}</span>
                    <button
                      type="button"
                      onClick={() => togglePageHidden(index)}
                      title={page.hidden ? "Show page" : "Hide page"}
                      aria-label={page.hidden ? "Show page" : "Hide page"}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-violet-50 hover:text-violet-600 ${
                        page.hidden ? "text-violet-600" : "text-slate-400"
                      }`}
                    >
                      {page.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePageLocked(index)}
                      title={page.locked ? "Unlock page" : "Lock page"}
                      aria-label={page.locked ? "Unlock page" : "Lock page"}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-violet-50 hover:text-violet-600 ${
                        page.locked ? "text-violet-600" : "text-slate-400"
                      }`}
                    >
                      {page.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicatePage(index)}
                      title="Duplicate page"
                      aria-label="Duplicate page"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-600"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePage(index)}
                      disabled={pages.length === 1 || page.locked}
                      title="Delete page"
                      aria-label="Delete page"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-violet-300 text-violet-400 transition-colors hover:border-violet-400 hover:bg-violet-50 hover:text-violet-600"
            >
              <Plus className="h-6 w-6" />
              <span className="text-xs font-medium">Add page</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
