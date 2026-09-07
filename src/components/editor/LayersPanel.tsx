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
