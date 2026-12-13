import { create } from "zustand";
import { Canvas as FabricCanvas } from "fabric";
import { PDFDocument } from "pdf-lib";
import { useEditorStore } from "@/lib/store/editorStore";
import * as designsRepo from "@/lib/storage/designsRepo";
import type { PageData, PageTransitionType } from "@/lib/storage/designsRepo";
import { exportPagesAsVideo, type VideoFrameSource } from "@/lib/export/video";

const DEFAULT_DESIGN_NAME = "Untitled design";
const THUMBNAIL_MULTIPLIER = 0.25;
const DEFAULT_CANVAS_SIZE = { width: 1080, height: 1080 };

function createBlankPage(canvasSize: { width: number; height: number }): PageData {
  return {
    id: crypto.randomUUID(),
    canvasJSON: { objects: [] },
    canvasSize,
  };
}

// Snapshots the live canvas into pages[activePageIndex]. editorStore.canvas
// is briefly null while React swaps between single-page and continuous-
// scroll mode (the outgoing canvas disposes before the incoming one
// finishes mounting) - falling back to the page's last-synced data instead
// of throwing keeps every caller of this from crashing during that window.
function syncActivePageFromCanvas(pages: PageData[], activePageIndex: number): PageData[] {
  const editor = useEditorStore.getState();
  if (!editor.canvas) return pages;
  const { canvasJSON, canvasSize } = editor.serializeDesign();
  const syncedPages = pages.slice();
  syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON, canvasSize };
  return syncedPages;
}

// editorStore.canvas is briefly null while React swaps between single-page
// and continuous-scroll mode, or during React StrictMode's dev-only double-
// mount of the canvas-owning component - both resolve within a tick or two.
// Callers that need a live canvas (export, thumbnails) poll briefly instead
// of failing immediately if invoked right in that window; this adds no
// perceptible delay in the overwhelmingly common case where a canvas
// already exists; the while loop exits on its first check.
async function waitForCanvasReady(timeoutMs = 1000): Promise<boolean> {
  const start = Date.now();
  while (!useEditorStore.getState().canvas) {
    if (Date.now() - start >= timeoutMs) return false;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return true;
}

async function dataUrlToArrayBuffer(dataUrl: string): Promise<ArrayBuffer> {
  const response = await fetch(dataUrl);
  return response.arrayBuffer();
}

// Hidden pages are skipped by export/present, but if every page is hidden
// there's nothing to fall back to except showing/exporting all of them.
function visiblePagesOrAll(pages: PageData[]): PageData[] {
  const visible = pages.filter((page) => !page.hidden);
  return visible.length > 0 ? visible : pages;
}

// Renders each page to a PNG data URL in order, one page at a time on the
// single live Fabric canvas. Shared by PDF and video export so both stay
// pixel-consistent with what's actually on each page.
async function capturePagesAsDataUrls(pages: PageData[]): Promise<string[]> {
  const editor = useEditorStore.getState();
  const dataUrls: string[] = [];

  for (const page of pages) {
    await editor.loadDesign({
      canvasJSON: page.canvasJSON,
      canvasSize: page.canvasSize,
    });

    // loadDesign only updates the canvasSize store field; the Fabric
    // canvas's own pixel dimensions/zoom are re-fit to the container by a
    // React effect that runs after paint, not synchronously here. In a
    // tight loop like this that effect hasn't necessarily run yet, so
    // capturing via exportPNG's zoom-derived multiplier can grab the
    // PREVIOUS page's pixel size when pages differ in canvasSize. Force the
    // live canvas to the page's real size at zoom 1 right before capturing
    // so each page's PNG is deterministically correct.
    const liveCanvas = useEditorStore.getState().canvas;
    if (liveCanvas) {
      liveCanvas.setDimensions({ width: page.canvasSize.width, height: page.canvasSize.height });
      liveCanvas.setZoom(1);
      liveCanvas.requestRenderAll();
    }

    dataUrls.push(await editor.exportPNG({ transparent: false }));
  }

  return dataUrls;
}

interface DesignState {
  currentDesignId: string | null;
  currentDesignName: string;
  pages: PageData[];
  activePageIndex: number;
  setCurrentDesignName: (name: string) => void;
  saveCurrentDesign: () => Promise<void>;
  loadDesignById: (id: string) => Promise<void>;
  startNewDesign: () => void;
  addPage: () => void;
  duplicatePage: (index: number) => void;
  removePage: (index: number) => void;
  reorderPage: (fromIndex: number, toIndex: number) => void;
  setPageTransition: (index: number, transition: PageTransitionType) => void;
  togglePageHidden: (index: number) => void;
  togglePageLocked: (index: number) => void;
  switchToPage: (index: number) => Promise<void>;
  exportAllPagesAsPDF: () => Promise<Blob>;
  exportAllPagesAsVideo: (onProgress?: (fraction: number) => void) => Promise<{ blob: Blob; extension: "mp4" | "webm" }>;
  // Renders every page (including hidden ones - callers filter as needed)
  // to a PNG at the current live state, for grid view and present mode.
  renderPageThumbnails: () => Promise<{ page: PageData; dataUrl: string }[]>;
  // Continuous-scroll mode only: makes an already-live page canvas (one
  // ContinuousCanvas mounted independently) the one editorStore's actions,
  // undo history, and selection operate on - syncing the previously-focused
  // page's content back into `pages` first. Unlike switchToPage, this never
  // loads JSON into the canvas; the target canvas already has its own live
  // content from being mounted independently.
  focusPageCanvas: (index: number, canvas: FabricCanvas) => void;
  // Continuous-scroll mode only: appends a blank page without touching the
  // live canvas - ContinuousCanvas reactively mounts a fresh canvas for it.
  addPageInScrollMode: () => void;
}

export const useDesignStore = create<DesignState>((set, get) => ({
  currentDesignId: null,
  currentDesignName: DEFAULT_DESIGN_NAME,
  pages: [createBlankPage(DEFAULT_CANVAS_SIZE)],
  activePageIndex: 0,

  setCurrentDesignName: (name) => {
    set({ currentDesignName: name });
  },

  saveCurrentDesign: async () => {
    await waitForCanvasReady();
    const editor = useEditorStore.getState();
    const { pages, activePageIndex, currentDesignId, currentDesignName } = get();

    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);

    const thumbnail = await editor.exportPNG({ multiplier: THUMBNAIL_MULTIPLIER });

    const id = currentDesignId ?? crypto.randomUUID();
    const name = currentDesignName.trim() || DEFAULT_DESIGN_NAME;

    await designsRepo.saveDesign({
      id,
      name,
      pages: syncedPages,
      activePageIndex,
      thumbnail,
      updatedAt: Date.now(),
    });

    set({ currentDesignId: id, currentDesignName: name, pages: syncedPages });
  },

  loadDesignById: async (id) => {
    const design = await designsRepo.getDesign(id);
    if (!design || design.pages.length === 0) return;

    const activePageIndex = Math.min(Math.max(design.activePageIndex, 0), design.pages.length - 1);
    const activePage = design.pages[activePageIndex];

    await useEditorStore.getState().loadDesign({
      canvasJSON: activePage.canvasJSON,
      canvasSize: activePage.canvasSize,
      locked: activePage.locked,
    });

    set({
      currentDesignId: design.id,
      currentDesignName: design.name,
      pages: design.pages,
      activePageIndex,
    });
  },

  startNewDesign: () => {
    const page = createBlankPage(DEFAULT_CANVAS_SIZE);

    useEditorStore.getState().loadDesign({
      canvasJSON: page.canvasJSON,
      canvasSize: page.canvasSize,
    });

    set({
      currentDesignId: null,
      currentDesignName: DEFAULT_DESIGN_NAME,
      pages: [page],
      activePageIndex: 0,
    });
  },

  switchToPage: async (index) => {
    const { pages, activePageIndex } = get();
    if (index === activePageIndex) return;
    if (index < 0 || index >= pages.length) return;

    const editor = useEditorStore.getState();
    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);

    set({ pages: syncedPages, activePageIndex: index });

    await editor.loadDesign({
      canvasJSON: syncedPages[index].canvasJSON,
      canvasSize: syncedPages[index].canvasSize,
      locked: syncedPages[index].locked,
    });
  },

  addPage: () => {
    const { pages, activePageIndex } = get();
    const editor = useEditorStore.getState();
    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);

    const newPage = createBlankPage(syncedPages[activePageIndex].canvasSize);
    const nextPages = [...syncedPages, newPage];
    const newIndex = nextPages.length - 1;

    set({ pages: nextPages, activePageIndex: newIndex });

    void editor.loadDesign({
      canvasJSON: newPage.canvasJSON,
      canvasSize: newPage.canvasSize,
    });
  },

  duplicatePage: (index) => {
    const { pages, activePageIndex } = get();
    if (index < 0 || index >= pages.length) return;

    const editor = useEditorStore.getState();
    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);

    const source = syncedPages[index];
    const clone: PageData = {
      id: crypto.randomUUID(),
      canvasJSON: source.canvasJSON,
      canvasSize: source.canvasSize,
      transition: source.transition,
      hidden: source.hidden,
      locked: source.locked,
    };

    const nextPages = syncedPages.slice();
    nextPages.splice(index + 1, 0, clone);
    const newIndex = index + 1;

    set({ pages: nextPages, activePageIndex: newIndex });

    void editor.loadDesign({
      canvasJSON: clone.canvasJSON,
      canvasSize: clone.canvasSize,
      locked: clone.locked,
    });
  },

  removePage: (index) => {
    const { pages, activePageIndex } = get();
    if (pages.length === 1) return;
    if (index < 0 || index >= pages.length) return;

    const editor = useEditorStore.getState();

    let effectiveActive = activePageIndex;
    let targetPage: PageData | null = null;

    if (index === activePageIndex) {
      const neighborIndex = index > 0 ? index - 1 : 1;
      effectiveActive = neighborIndex;
      targetPage = pages[neighborIndex];
    }

    const nextPages = pages.filter((_, i) => i !== index);
    const nextActive =
      index < effectiveActive
        ? effectiveActive - 1
        : index === effectiveActive
          ? Math.min(effectiveActive, nextPages.length - 1)
          : effectiveActive;

    set({ pages: nextPages, activePageIndex: nextActive });

    if (targetPage) {
      void editor.loadDesign({
        canvasJSON: targetPage.canvasJSON,
        canvasSize: targetPage.canvasSize,
        locked: targetPage.locked,
      });
    }
  },

  reorderPage: (fromIndex, toIndex) => {
    const { pages, activePageIndex } = get();
    if (fromIndex === toIndex) return;
    if (fromIndex < 0 || fromIndex >= pages.length) return;
    if (toIndex < 0 || toIndex >= pages.length) return;

    const nextPages = pages.slice();
    const [moved] = nextPages.splice(fromIndex, 1);
    nextPages.splice(toIndex, 0, moved);

    let nextActive = activePageIndex;
    if (activePageIndex === fromIndex) {
      nextActive = toIndex;
    } else if (fromIndex < activePageIndex && toIndex >= activePageIndex) {
      nextActive = activePageIndex - 1;
    } else if (fromIndex > activePageIndex && toIndex <= activePageIndex) {
      nextActive = activePageIndex + 1;
    }

    set({ pages: nextPages, activePageIndex: nextActive });
  },

  setPageTransition: (index, transition) => {
    const { pages } = get();
    if (index < 0 || index >= pages.length) return;

    const nextPages = pages.slice();
    nextPages[index] = { ...nextPages[index], transition };
    set({ pages: nextPages });
  },

  togglePageHidden: (index) => {
    const { pages } = get();
    if (index < 0 || index >= pages.length) return;

    const nextPages = pages.slice();
    nextPages[index] = { ...nextPages[index], hidden: !nextPages[index].hidden };
    set({ pages: nextPages });
  },

  togglePageLocked: (index) => {
    const { pages, activePageIndex } = get();
    if (index < 0 || index >= pages.length) return;

    const nextLocked = !pages[index].locked;
    const nextPages = pages.slice();
    nextPages[index] = { ...nextPages[index], locked: nextLocked };
    set({ pages: nextPages });

    // Locking/unlocking the page currently on the live canvas needs to take
    // effect immediately, not just the next time it's switched to. No live
    // canvas to reload (e.g. mid-transition between single-page and
    // continuous-scroll mode) just means the lock takes effect next time
    // this page is loaded instead - not worth surfacing an error for.
    const editor = useEditorStore.getState();
    if (index === activePageIndex && editor.canvas) {
      const { canvasJSON, canvasSize } = editor.serializeDesign();
      void editor.loadDesign({ canvasJSON, canvasSize, locked: nextLocked });
    }
  },

  exportAllPagesAsPDF: async () => {
    await waitForCanvasReady();
    const editor = useEditorStore.getState();
    const { pages, activePageIndex } = get();

    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);
    set({ pages: syncedPages });

    const originalPage = syncedPages[activePageIndex];
    const pdfDoc = await PDFDocument.create();

    try {
      const exportPages = visiblePagesOrAll(syncedPages);
      const dataUrls = await capturePagesAsDataUrls(exportPages);
      for (let i = 0; i < exportPages.length; i++) {
        const page = exportPages[i];
        const bytes = await dataUrlToArrayBuffer(dataUrls[i]);

        const pngImage = await pdfDoc.embedPng(bytes);
        const pdfPage = pdfDoc.addPage([page.canvasSize.width, page.canvasSize.height]);
        pdfPage.drawImage(pngImage, {
          x: 0,
          y: 0,
          width: page.canvasSize.width,
          height: page.canvasSize.height,
        });
      }
    } finally {
      await editor.loadDesign({
        canvasJSON: originalPage.canvasJSON,
        canvasSize: originalPage.canvasSize,
        locked: originalPage.locked,
      });
    }

    const pdfBytes = await pdfDoc.save();
    // pdf-lib's Uint8Array is typed over ArrayBufferLike, which TS's BlobPart (ArrayBuffer-only) rejects; the bytes are a real ArrayBuffer at runtime.
    return new Blob([pdfBytes as BlobPart], { type: "application/pdf" });
  },

  exportAllPagesAsVideo: async (onProgress) => {
    await waitForCanvasReady();
    const editor = useEditorStore.getState();
    const { pages, activePageIndex } = get();

    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);
    set({ pages: syncedPages });

    const originalPage = syncedPages[activePageIndex];

    try {
      const exportPages = visiblePagesOrAll(syncedPages);
      const dataUrls = await capturePagesAsDataUrls(exportPages);
      const frames: VideoFrameSource[] = exportPages.map((page, i) => ({
        dataUrl: dataUrls[i],
        width: page.canvasSize.width,
        height: page.canvasSize.height,
        transition: page.transition ?? "none",
      }));
      return await exportPagesAsVideo({ frames, onProgress });
    } finally {
      await editor.loadDesign({
        canvasJSON: originalPage.canvasJSON,
        canvasSize: originalPage.canvasSize,
        locked: originalPage.locked,
      });
    }
  },

  renderPageThumbnails: async () => {
    await waitForCanvasReady();
    const editor = useEditorStore.getState();
    const { pages, activePageIndex } = get();

    const syncedPages = syncActivePageFromCanvas(pages, activePageIndex);
    set({ pages: syncedPages });

    const originalPage = syncedPages[activePageIndex];

    try {
      const dataUrls = await capturePagesAsDataUrls(syncedPages);
      return syncedPages.map((page, i) => ({ page, dataUrl: dataUrls[i] }));
    } finally {
      await editor.loadDesign({
        canvasJSON: originalPage.canvasJSON,
        canvasSize: originalPage.canvasSize,
        locked: originalPage.locked,
      });
    }
  },

  focusPageCanvas: (index, canvas) => {
    const { pages, activePageIndex } = get();
    if (index < 0 || index >= pages.length) return;

    const editor = useEditorStore.getState();
    const outgoingCanvas = editor.canvas;
    // Guarding on the canvas itself (not the index) matters for the very
    // first focus after entering continuous-scroll mode: the initially-
    // active page's own slot self-focuses with the SAME index it already
    // had (nothing "switched"), so an index-equality guard would skip
    // wiring it up entirely and leave editorStore.canvas null - Canvas.tsx
    // already nulled it out when it unmounted moments earlier.
    if (outgoingCanvas === canvas) return;

    if (outgoingCanvas) {
      const syncedPages = pages.slice();
      syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON: outgoingCanvas.toJSON() };
      set({ pages: syncedPages, activePageIndex: index });
    } else {
      set({ activePageIndex: index });
    }

    const page = get().pages[index];
    editor.setCanvasSize(page.canvasSize.width, page.canvasSize.height);
    editor.setCanvas(canvas);
  },

  addPageInScrollMode: () => {
    const { pages } = get();
    const lastPage = pages[pages.length - 1];
    const newPage = createBlankPage(lastPage ? lastPage.canvasSize : DEFAULT_CANVAS_SIZE);
    set({ pages: [...pages, newPage] });
  },
}));
