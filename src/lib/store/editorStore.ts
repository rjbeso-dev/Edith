import { create } from 'zustand'
import { Canvas as FabricCanvas, Rect, Textbox } from 'fabric'

interface EditorState {
  canvas: FabricCanvas | null
  setCanvas: (canvas: FabricCanvas | null) => void
  addText: () => void
  addRectangle: () => void
}

export const useEditorStore = create<EditorState>((set, get) => ({
  canvas: null,

  setCanvas: (canvas) => set({ canvas }),

  addText: () => {
    const canvas = get().canvas
    if (!canvas) return

    const textbox = new Textbox('Add your text here', {
      fontSize: 28,
      width: 300,
      editable: true,
      selectable: true,
    })

    canvas.add(textbox)
    canvas.viewportCenterObject(textbox)
    canvas.setActiveObject(textbox)
    canvas.requestRenderAll()
  },

  addRectangle: () => {
    const canvas = get().canvas
    if (!canvas) return

    const rect = new Rect({
      width: 200,
      height: 150,
      fill: '#4F46E5',
      rx: 12,
      ry: 12,
      selectable: true,
    })

    canvas.add(rect)
    canvas.viewportCenterObject(rect)
    canvas.setActiveObject(rect)
    canvas.requestRenderAll()
  },
}))
