"use client";

import { Maximize, Minus, Plus } from "lucide-react";
import { useEditorStore, MIN_ZOOM, MAX_ZOOM } from "@/lib/store/editorStore";

export default function ZoomControls() {
  const zoom = useEditorStore((state) => state.zoom);
  const setZoom = useEditorStore((state) => state.setZoom);
  const zoomIn = useEditorStore((state) => state.zoomIn);
  const zoomOut = useEditorStore((state) => state.zoomOut);
  const zoomToFit = useEditorStore((state) => state.zoomToFit);

  const percent = Math.round(zoom * 100);

  return (
    <div className="flex shrink-0 items-center gap-1.5 border-l border-slate-200 px-3">
      <button
        type="button"
        onClick={zoomOut}
        title="Zoom out"
        aria-label="Zoom out"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        type="range"
        min={Math.round(MIN_ZOOM * 100)}
        max={Math.round(MAX_ZOOM * 100)}
        value={percent}
        onChange={(e) => setZoom(Number(e.target.value) / 100)}
        title={`Zoom: ${percent}%`}
        aria-label="Zoom level"
        className="h-1 w-24 shrink-0 cursor-pointer accent-violet-600"
      />
      <button
        type="button"
        onClick={zoomIn}
        title="Zoom in"
        aria-label="Zoom in"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-500">{percent}%</span>
      <button
        type="button"
        onClick={zoomToFit}
        title="Zoom to fit"
        aria-label="Zoom to fit"
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-600"
      >
        <Maximize className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
