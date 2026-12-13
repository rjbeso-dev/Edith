"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas as FabricCanvas } from "fabric";
import { Plus } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";
import { useEditorKeyboardShortcuts } from "@/lib/hooks/useEditorKeyboardShortcuts";
import { RulerTicks, RULER_SIZE, type RulerViewport } from "@/components/editor/RulerTicks";
import type { PageData } from "@/lib/storage/designsRepo";

const PAGE_GAP = 32;

// One independently-live Fabric canvas per page, all mounted at once so
// every page is directly editable while scrolling past it - unlike single-
// page mode, which reloads one shared canvas's content on every page
// switch. Only whichever page was last clicked into is "focused": that's
// the one editorStore's actions, undo history, and selection panel operate
// on (via designStore.focusPageCanvas, which points editorStore.canvas at
// it). The others stay live and rendered, but untouched by the store, until
// clicked - this reuses the app's existing single-active-canvas machinery
// instead of teaching every store action to be multi-canvas-aware.
function PageCanvasSlot({
  page,
  index,
  isInitiallyActive,
  zoom,
}: {
  page: PageData;
  index: number;
  isInitiallyActive: boolean;
  zoom: number;
}) {
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const fabricCanvasRef = useRef<FabricCanvas | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!canvasElRef.current) return;

    // Deferred one tick, with fabricCanvas only created inside the timeout:
    // React StrictMode's dev-only mount->cleanup->mount double-invoke would
    // otherwise create a canvas, start an async loadFromJSON, and dispose
    // that same canvas synchronously before the load resolves - Fabric then
    // hits its own internals on an already-disposed canvas (undefined
    // context). Deferring past the synchronous double-invoke means only the
    // surviving (second) mount ever actually creates one.
    let fabricCanvas: FabricCanvas | null = null;
    let cancelled = false;

    const timer = setTimeout(() => {
      if (cancelled || !canvasElRef.current) return;

      const created = new FabricCanvas(canvasElRef.current, {
        width: page.canvasSize.width,
        height: page.canvasSize.height,
        backgroundColor: "#ffffff",
        preserveObjectStacking: true,
      });
      fabricCanvas = created;
      fabricCanvasRef.current = created;

      created.loadFromJSON(page.canvasJSON as Record<string, unknown>).then(() => {
        if (cancelled || fabricCanvasRef.current !== created) return;
        // See the identical fix in editorStore's loadDesign/restore: a page
        // JSON without a `background` field (e.g. a hand-built blank page)
        // makes loadFromJSON clear backgroundColor to undefined.
        created.backgroundColor = "#ffffff";

        const locked = page.locked ?? false;
        for (const obj of created.getObjects()) {
          obj.set({ selectable: !locked, evented: !locked, lockMovementX: locked, lockMovementY: locked });
        }
        created.selection = !locked;

        created.setDimensions({ width: page.canvasSize.width * zoom, height: page.canvasSize.height * zoom });
        created.setZoom(zoom);
        created.requestRenderAll();
        setReady(true);

        if (isInitiallyActive) {
          useDesignStore.getState().focusPageCanvas(index, created);
        }
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (!fabricCanvas) return;

      // If this slot's canvas is still the one editorStore is wired to when
      // it goes away (page removed, or leaving scroll mode entirely), sync
      // its latest content back before disposing it - otherwise whatever
      // was last edited on it would be silently lost.
      if (useEditorStore.getState().canvas === fabricCanvas) {
        const pages = useDesignStore.getState().pages;
        const pageIndex = pages.findIndex((p) => p.id === page.id);
        if (pageIndex !== -1) {
          const nextPages = pages.slice();
          nextPages[pageIndex] = { ...nextPages[pageIndex], canvasJSON: fabricCanvas.toJSON() };
          useDesignStore.setState({ pages: nextPages });
        }
      }
      fabricCanvas.dispose();
      if (fabricCanvasRef.current === fabricCanvas) fabricCanvasRef.current = null;
    };
    // Only re-run this whole setup if the page identity changes - zoom
    // changes are handled by the separate effect below instead of
    // recreating the canvas (which would drop unsaved live edits).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  useEffect(() => {
    const fabricCanvas = fabricCanvasRef.current;
    if (!fabricCanvas || !ready) return;
    fabricCanvas.setDimensions({ width: page.canvasSize.width * zoom, height: page.canvasSize.height * zoom });
    fabricCanvas.setZoom(zoom);
    fabricCanvas.requestRenderAll();
  }, [zoom, ready, page.canvasSize.width, page.canvasSize.height]);

  const handleMouseDownCapture = () => {
    const fabricCanvas = fabricCanvasRef.current;
    if (!fabricCanvas) return;
    // Capture phase, before Fabric's own mousedown handler, so the focus
    // swap (which attaches this canvas's snapping/history listeners) has
    // already happened by the time Fabric starts processing the click.
    useDesignStore.getState().focusPageCanvas(index, fabricCanvas);
  };

  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const isActive = activePageIndex === index;

  const renderedWidth = page.canvasSize.width * zoom;
  const renderedHeight = page.canvasSize.height * zoom;
  // Vertical measurement resets at every page boundary, so unlike the
  // horizontal ruler (one shared bar pinned to the viewport, tracking
  // whichever page is focused) each page keeps its own vertical ruler,
  // scrolling with its own canvas. It sits flush against the left edge of
  // the content column (not next to wherever the canvas happens to be
  // centered) via a two-column grid, matching the horizontal ruler's own
  // left-aligned position above.
  const verticalViewport: RulerViewport = {
    scale: zoom,
    offsetX: 0,
    offsetY: 0,
    containerWidth: RULER_SIZE,
    containerHeight: renderedHeight,
  };

  return (
    <div className="flex w-full flex-col items-center gap-1.5" style={{ paddingBottom: PAGE_GAP }}>
      <span className="text-xs font-medium text-slate-400">Page {index + 1}</span>
      <div className="grid w-full" style={{ gridTemplateColumns: `${RULER_SIZE}px 1fr` }}>
        <div
          className="relative overflow-hidden border-r border-gray-100 bg-white"
          style={{ height: renderedHeight }}
        >
          <RulerTicks orientation="vertical" viewport={verticalViewport} />
        </div>
        <div className="flex justify-center">
          <div
            onMouseDownCapture={handleMouseDownCapture}
            className={`overflow-hidden rounded-sm shadow-md ring-2 transition-shadow ${
              isActive ? "ring-violet-400" : "ring-transparent"
            }`}
            style={{ width: renderedWidth }}
          >
            <canvas ref={canvasElRef} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ContinuousCanvas() {
  useEditorKeyboardShortcuts();

  const pages = useDesignStore((state) => state.pages);
  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const addPageInScrollMode = useDesignStore((state) => state.addPageInScrollMode);
  const zoom = useEditorStore((state) => state.zoom);

  // Only the page active when scroll mode was entered should self-focus on
  // mount - captured once (lazy initializer, never updated) so newly-added
  // pages below don't try to steal focus back.
  const [initialActiveIndex] = useState(activePageIndex);

  // Canva keeps a single horizontal ruler as a fixed chrome row above the
  // scrollable canvas in multi-page view - it doesn't repeat per page or
  // live inside the scrolling gray canvas area. One bar here, tracking
  // whichever page is currently focused (activePageIndex).
  const rulerContentRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [rulerWidth, setRulerWidth] = useState(0);

  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    // Measured off the scroll area itself rather than the ruler bar, so the
    // ticks span exactly the width pages are laid out in.
    const update = () => setRulerWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activePage = pages[activePageIndex];
  const renderedActiveWidth = activePage ? activePage.canvasSize.width * zoom : 0;
  // Each page renders as a [vertical ruler gutter | canvas] row, centered as
  // a whole block - so the canvas itself sits RULER_SIZE/2 right of the
  // block's own center. Account for that gutter here so the shared top
  // ruler's ticks land under the canvas, not under the centered block.
  const rulerViewport: RulerViewport = {
    scale: zoom,
    offsetX: (rulerWidth - renderedActiveWidth + RULER_SIZE) / 2,
    offsetY: 0,
    containerWidth: rulerWidth,
    containerHeight: RULER_SIZE,
  };

  return (
    <div className="flex h-full w-full flex-col">
      {/* A plain chrome row above the scrollable canvas - like Canva's, not
          layered on top of the gray canvas surface itself. Zero horizontal
          padding so it starts flush at x=0, matching single-page mode's ruler
          (Canvas.tsx) exactly - both modes must line up identically. */}
      <div className="shrink-0 overflow-hidden border-b border-gray-100 bg-white" style={{ height: RULER_SIZE }}>
        <div ref={rulerContentRef} className="relative h-full">
          <RulerTicks orientation="horizontal" viewport={rulerViewport} />
        </div>
      </div>
      <div
        ref={scrollAreaRef}
        className="hide-scrollbar flex flex-1 flex-col items-center overflow-x-hidden overflow-y-auto workspace-bg py-8"
      >
        {pages.map((page, index) => (
          <PageCanvasSlot
            key={page.id}
            page={page}
            index={index}
            isInitiallyActive={index === initialActiveIndex}
            zoom={zoom}
          />
        ))}
        <button
          type="button"
          onClick={addPageInScrollMode}
          title="Add page"
          aria-label="Add page"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-violet-300 text-violet-400 transition-colors hover:border-violet-400 hover:bg-violet-50 hover:text-violet-600"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
