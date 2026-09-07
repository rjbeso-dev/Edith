import { create } from "zustand";
import { useEditorStore } from "@/lib/store/editorStore";
import * as designsRepo from "@/lib/storage/designsRepo";

const DEFAULT_DESIGN_NAME = "Untitled design";
const THUMBNAIL_MULTIPLIER = 0.25;

interface DesignState {
  currentDesignId: string | null;
  currentDesignName: string;
  setCurrentDesignName: (name: string) => void;
  saveCurrentDesign: () => Promise<void>;
  loadDesignById: (id: string) => Promise<void>;
  startNewDesign: () => void;
}

export const useDesignStore = create<DesignState>((set, get) => ({
  currentDesignId: null,
  currentDesignName: DEFAULT_DESIGN_NAME,

  setCurrentDesignName: (name) => {
    set({ currentDesignName: name });
  },

  saveCurrentDesign: async () => {
    const editor = useEditorStore.getState();
    const { canvasJSON, canvasSize } = editor.serializeDesign();
    const thumbnail = await editor.exportPNG({ multiplier: THUMBNAIL_MULTIPLIER });

    const { currentDesignId, currentDesignName } = get();
    const id = currentDesignId ?? crypto.randomUUID();
    const name = currentDesignName.trim() || DEFAULT_DESIGN_NAME;

    await designsRepo.saveDesign({
      id,
      name,
      canvasJSON,
      canvasSize,
      thumbnail,
      updatedAt: Date.now(),
    });

    set({ currentDesignId: id, currentDesignName: name });
  },

  loadDesignById: async (id) => {
    const design = await designsRepo.getDesign(id);
    if (!design) return;

    await useEditorStore.getState().loadDesign({
      canvasJSON: design.canvasJSON,
      canvasSize: design.canvasSize,
    });

    set({ currentDesignId: design.id, currentDesignName: design.name });
  },

  startNewDesign: () => {
    useEditorStore.getState().loadDesign({
      canvasJSON: { objects: [] },
      canvasSize: { width: 1080, height: 1080 },
    });

    set({ currentDesignId: null, currentDesignName: DEFAULT_DESIGN_NAME });
  },
}));
