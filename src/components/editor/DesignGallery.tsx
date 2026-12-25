"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useDesignStore } from "@/lib/store/designStore";
import * as designsRepo from "@/lib/storage/designsRepo";
import type { StoredDesign } from "@/lib/storage/designsRepo";

export default function DesignGallery({ onClose }: { onClose: () => void }) {
  const [designs, setDesigns] = useState<StoredDesign[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const loadDesignById = useDesignStore((state) => state.loadDesignById);
  const startNewDesign = useDesignStore((state) => state.startNewDesign);
  const currentDesignId = useDesignStore((state) => state.currentDesignId);
  const setCurrentDesignName = useDesignStore(
    (state) => state.setCurrentDesignName,
  );

  const refresh = useCallback(async () => {
    const list = await designsRepo.listDesigns();
    setDesigns(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    designsRepo.listDesigns().then((list) => {
      setDesigns(list);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (editingId) inputRef.current?.focus();
  }, [editingId]);

  function startEditing(design: StoredDesign) {
    setEditingId(design.id);
    setEditingName(design.name);
  }

  async function commitRename(id: string) {
    const name = editingName.trim();
    setEditingId(null);
    if (!name) return;

    await designsRepo.renameDesign(id, name);
    if (currentDesignId === id) setCurrentDesignName(name);
    refresh();
  }

  async function handleDuplicate(id: string) {
    await designsRepo.duplicateDesign(id);
    refresh();
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    await designsRepo.deleteDesign(id);
    refresh();
  }

  function handleOpen(id: string) {
    loadDesignById(id);
    onClose();
  }

  function handleNewDesign() {
    startNewDesign();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">Your designs</h2>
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

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-sm text-ink-3">
              Loading designs...
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              <button
                type="button"
                onClick={handleNewDesign}
                className="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-brand-line text-ink-2 transition-colors hover:border-brand hover:bg-subtle hover:text-ink"
              >
                <Plus className="h-6 w-6" />
                <span className="text-xs font-medium">New design</span>
              </button>

              {designs.map((design) => (
                <div
                  key={design.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-hairline transition-all hover:border-brand hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => handleOpen(design.id)}
                    className="flex aspect-square w-full items-center justify-center overflow-hidden bg-subtle"
                  >
                    {design.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={design.thumbnail}
                        alt={design.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-ink-4" />
                    )}
                  </button>

                  <div className="flex items-center gap-1 border-t border-hairline px-2 py-1.5">
                    {editingId === design.id ? (
                      <input
                        ref={inputRef}
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onBlur={() => commitRename(design.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename(design.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-hairline px-1 py-0.5 text-xs text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      />
                    ) : (
                      <span
                        onClick={() => startEditing(design)}
                        title={design.name}
                        className="min-w-0 flex-1 cursor-text truncate text-xs text-ink"
                      >
                        {design.name}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDuplicate(design.id)}
                      title="Duplicate"
                      aria-label="Duplicate design"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(design.id, design.name)}
                      title="Delete"
                      aria-label="Delete design"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {designs.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-ink-2">
                    <ImagePlus className="h-6 w-6" />
                  </div>
                  <p className="text-sm text-ink-2">No saved designs yet.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
