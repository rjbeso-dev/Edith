import { create } from "zustand";
import { PDFDocument } from "pdf-lib";
import { useEditorStore } from "@/lib/store/editorStore";
import * as designsRepo from "@/lib/storage/designsRepo";
import type { PageData } from "@/lib/storage/designsRepo";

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

async function dataUrlToArrayBuffer(dataUrl: string): Promise<ArrayBuffer> {
  const response = await fetch(dataUrl);
  return response.arrayBuffer();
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
  switchToPage: (index: number) => Promise<void>;
  exportAllPagesAsPDF: () => Promise<Blob>;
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
    const editor = useEditorStore.getState();
    const { pages, activePageIndex, currentDesignId, currentDesignName } = get();

    const { canvasJSON, canvasSize } = editor.serializeDesign();
    const syncedPages = pages.slice();
    syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON, canvasSize };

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
    const { canvasJSON, canvasSize } = editor.serializeDesign();

    const syncedPages = pages.slice();
    syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON, canvasSize };

    set({ pages: syncedPages, activePageIndex: index });

    await editor.loadDesign({
      canvasJSON: syncedPages[index].canvasJSON,
      canvasSize: syncedPages[index].canvasSize,
    });
  },

  addPage: () => {
    const { pages, activePageIndex } = get();
    const editor = useEditorStore.getState();
    const { canvasJSON, canvasSize } = editor.serializeDesign();

    const syncedPages = pages.slice();
    syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON, canvasSize };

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
    const { canvasJSON, canvasSize } = editor.serializeDesign();

    const syncedPages = pages.slice();
    syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON, canvasSize };

    const source = syncedPages[index];
    const clone: PageData = {
      id: crypto.randomUUID(),
      canvasJSON: source.canvasJSON,
      canvasSize: source.canvasSize,
    };

    const nextPages = syncedPages.slice();
    nextPages.splice(index + 1, 0, clone);
    const newIndex = index + 1;

    set({ pages: nextPages, activePageIndex: newIndex });

    void editor.loadDesign({
      canvasJSON: clone.canvasJSON,
      canvasSize: clone.canvasSize,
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

  exportAllPagesAsPDF: async () => {
    const editor = useEditorStore.getState();
    const { pages, activePageIndex } = get();

    const { canvasJSON, canvasSize } = editor.serializeDesign();
    const syncedPages = pages.slice();
    syncedPages[activePageIndex] = { ...syncedPages[activePageIndex], canvasJSON, canvasSize };
    set({ pages: syncedPages });

    const originalPage = syncedPages[activePageIndex];
    const pdfDoc = await PDFDocument.create();

    try {
      for (const page of syncedPages) {
        await editor.loadDesign({
          canvasJSON: page.canvasJSON,
          canvasSize: page.canvasSize,
        });

        // loadDesign only updates the canvasSize store field; the Fabric
        // canvas's own pixel dimensions/zoom are re-fit to the container by
        // a React effect that runs after paint, not synchronously here. In a
        // tight loop like this that effect hasn't necessarily run yet, so
        // capturing via exportPNG's zoom-derived multiplier can grab the
        // PREVIOUS page's pixel size when pages differ in canvasSize. Force
        // the live canvas to the page's real size at zoom 1 right before
        // capturing so each page's PNG is deterministically correct.
        const liveCanvas = useEditorStore.getState().canvas;
        if (liveCanvas) {
          liveCanvas.setDimensions({ width: page.canvasSize.width, height: page.canvasSize.height });
          liveCanvas.setZoom(1);
          liveCanvas.requestRenderAll();
        }

        const dataUrl = await editor.exportPNG({ transparent: false });
        const bytes = await dataUrlToArrayBuffer(dataUrl);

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
      });
    }

    const pdfBytes = await pdfDoc.save();
    // pdf-lib's Uint8Array is typed over ArrayBufferLike, which TS's BlobPart (ArrayBuffer-only) rejects; the bytes are a real ArrayBuffer at runtime.
    return new Blob([pdfBytes as BlobPart], { type: "application/pdf" });
  },
}));
