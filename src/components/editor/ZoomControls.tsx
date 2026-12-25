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
    <div className="mr-2 flex shrink-0 items-center gap-0.5 rounded-lg bg-sunken p-0.5">
      <button
        type="button"
        onClick={zoomOut}
        title="Zoom out"
        aria-label="Zoom out"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface hover:text-ink active:bg-pressed"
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
        className="mx-1 h-1 w-20 shrink-0 cursor-pointer accent-brand"
      />
      <button
        type="button"
        onClick={zoomIn}
        title="Zoom in"
        aria-label="Zoom in"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface hover:text-ink active:bg-pressed"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <span className="w-10 shrink-0 text-center text-xs font-medium tabular-nums text-ink-2">{percent}%</span>
      <button
        type="button"
        onClick={zoomToFit}
        title="Zoom to fit"
        aria-label="Zoom to fit"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors hover:bg-surface hover:text-ink active:bg-pressed"
      >
        <Maximize className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
