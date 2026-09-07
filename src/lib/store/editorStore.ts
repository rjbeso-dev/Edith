import { create } from 'zustand'
import { Canvas as FabricCanvas, Rect, Textbox, Circle, Line, FabricObject } from 'fabric'

const MAX_HISTORY = 50
const SNAP_PX = 8
const GUIDE_COLOR = '#FF4785'

export interface SelectedObjectSnapshot {
  type: string
  fill?: string
  stroke?: string
  strokeWidth?: number
  opacity: number
  fontFamily?: string
  fontSize?: number
  fontWeight?: string | number
  fontStyle?: string
  textAlign?: string
  underline?: boolean
  charSpacing?: number
  lineHeight?: number
}

interface EditorState {
  canvas: FabricCanvas | null
  setCanvas: (canvas: FabricCanvas | null) => void
  addText: () => void
  addRectangle: () => void
  addCircle: () => void
  addLine: () => void
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  selected: SelectedObjectSnapshot | null
  updateSelected: (props: Partial<SelectedObjectSnapshot>) => void
}

let undoStack: string[] = []
let redoStack: string[] = []
let isRestoring = false
let detachListeners: (() => void) | null = null
let guideLines: { vertical: number[]; horizontal: number[] } = {
  vertical: [],
  horizontal: [],
}

function buildSelectedSnapshot(obj: FabricObject): SelectedObjectSnapshot {
  const raw = obj as unknown as Record<string, unknown>
  const snapshot: SelectedObjectSnapshot = {
    type: obj.type,
    opacity: typeof raw.opacity === 'number' ? raw.opacity : 1,
  }

  if (typeof raw.fill === 'string') snapshot.fill = raw.fill
  if (typeof raw.stroke === 'string') snapshot.stroke = raw.stroke
  if (typeof raw.strokeWidth === 'number') snapshot.strokeWidth = raw.strokeWidth
  if (typeof raw.fontFamily === 'string') snapshot.fontFamily = raw.fontFamily
  if (typeof raw.fontSize === 'number') snapshot.fontSize = raw.fontSize
  if (typeof raw.fontWeight === 'string' || typeof raw.fontWeight === 'number') {
    snapshot.fontWeight = raw.fontWeight
  }
  if (typeof raw.fontStyle === 'string') snapshot.fontStyle = raw.fontStyle
  if (typeof raw.textAlign === 'string') snapshot.textAlign = raw.textAlign
  if (typeof raw.underline === 'boolean') snapshot.underline = raw.underline
  if (typeof raw.charSpacing === 'number') snapshot.charSpacing = raw.charSpacing
  if (typeof raw.lineHeight === 'number') snapshot.lineHeight = raw.lineHeight

  return snapshot
}

interface EdgeSet {
  left: number
  right: number
  centerX: number
  top: number
  bottom: number
  centerY: number
}

function getEdges(bounds: { left: number; top: number; width: number; height: number }): EdgeSet {
  return {
    left: bounds.left,
    right: bounds.left + bounds.width,
    centerX: bounds.left + bounds.width / 2,
    top: bounds.top,
    bottom: bounds.top + bounds.height,
    centerY: bounds.top + bounds.height / 2,
  }
}

function applySnapping(canvas: FabricCanvas, target: FabricObject) {
  const zoom = canvas.getZoom() || 1
  const threshold = SNAP_PX / zoom

  const targetEdges = getEdges(target.getBoundingRect())
  const vpCenter = canvas.getVpCenter()

  const xCandidates: number[] = [vpCenter.x]
  const yCandidates: number[] = [vpCenter.y]

  for (const obj of canvas.getObjects()) {
    if (obj === target) continue
    if (obj.group === target) continue
    const edges = getEdges(obj.getBoundingRect())
    xCandidates.push(edges.left, edges.right, edges.centerX)
    yCandidates.push(edges.top, edges.bottom, edges.centerY)
  }

  let bestX: { distance: number; delta: number; guide: number } | null = null
  for (const edgeValue of [targetEdges.left, targetEdges.centerX, targetEdges.right]) {
    for (const candidate of xCandidates) {
      const distance = Math.abs(candidate - edgeValue)
      if (distance <= threshold && (!bestX || distance < bestX.distance)) {
        bestX = { distance, delta: candidate - edgeValue, guide: candidate }
      }
    }
  }

  let bestY: { distance: number; delta: number; guide: number } | null = null
  for (const edgeValue of [targetEdges.top, targetEdges.centerY, targetEdges.bottom]) {
    for (const candidate of yCandidates) {
      const distance = Math.abs(candidate - edgeValue)
      if (distance <= threshold && (!bestY || distance < bestY.distance)) {
        bestY = { distance, delta: candidate - edgeValue, guide: candidate }
      }
    }
  }

  const nextGuides: { vertical: number[]; horizontal: number[] } = { vertical: [], horizontal: [] }

  if (bestX) {
    target.left += bestX.delta
    nextGuides.vertical.push(bestX.guide)
  }
  if (bestY) {
    target.top += bestY.delta
    nextGuides.horizontal.push(bestY.guide)
  }
  if (bestX || bestY) {
    target.setCoords()
  }

  guideLines = nextGuides
  canvas.requestRenderAll()
}

function clearGuides(canvas: FabricCanvas) {
  if (guideLines.vertical.length === 0 && guideLines.horizontal.length === 0) return
  guideLines = { vertical: [], horizontal: [] }
  canvas.requestRenderAll()
}

function drawGuides(canvas: FabricCanvas, ctx: CanvasRenderingContext2D) {
  if (guideLines.vertical.length === 0 && guideLines.horizontal.length === 0) return

  const bounds = canvas.calcViewportBoundaries()
  const zoom = canvas.getZoom() || 1
  const v = canvas.viewportTransform

  ctx.save()
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5])
  ctx.lineWidth = 1 / zoom
  ctx.strokeStyle = GUIDE_COLOR
  ctx.setLineDash([4 / zoom, 4 / zoom])

  for (const x of guideLines.vertical) {
    ctx.beginPath()
    ctx.moveTo(x, bounds.tl.y)
    ctx.lineTo(x, bounds.bl.y)
    ctx.stroke()
  }
  for (const y of guideLines.horizontal) {
    ctx.beginPath()
    ctx.moveTo(bounds.tl.x, y)
    ctx.lineTo(bounds.tr.x, y)
    ctx.stroke()
  }

  ctx.restore()
}

export const useEditorStore = create<EditorState>((set, get) => {
  function pushHistory(canvas: FabricCanvas) {
    if (isRestoring) return
    const json = JSON.stringify(canvas.toJSON())
    undoStack.push(json)
    if (undoStack.length > MAX_HISTORY) undoStack.shift()
    redoStack = []
    set({ canUndo: undoStack.length > 1, canRedo: false })
  }

  function refreshSelection(canvas: FabricCanvas) {
    const activeObject = canvas.getActiveObject()
    set({ selected: activeObject ? buildSelectedSnapshot(activeObject) : null })
  }

  function attachCanvasListeners(canvas: FabricCanvas): () => void {
    return canvas.on({
      'object:added': () => pushHistory(canvas),
      'object:removed': () => pushHistory(canvas),
      'object:modified': () => {
        pushHistory(canvas)
        clearGuides(canvas)
      },
      'object:moving': (e) => applySnapping(canvas, e.target),
      'mouse:up': () => clearGuides(canvas),
      'after:render': ({ ctx }) => drawGuides(canvas, ctx),
      'selection:created': () => refreshSelection(canvas),
      'selection:updated': () => refreshSelection(canvas),
      'selection:cleared': () => set({ selected: null }),
    })
  }

  function restore(canvas: FabricCanvas, json: string) {
    isRestoring = true
    canvas.loadFromJSON(json).then(() => {
      canvas.requestRenderAll()
      isRestoring = false
      set({
        canUndo: undoStack.length > 1,
        canRedo: redoStack.length > 0,
        selected: null,
      })
    })
  }

  return {
    canvas: null,
    selected: null,
    canUndo: false,
    canRedo: false,

    setCanvas: (canvas) => {
      detachListeners?.()
      detachListeners = null

      undoStack = []
      redoStack = []
      isRestoring = false
      guideLines = { vertical: [], horizontal: [] }

      if (canvas) {
        detachListeners = attachCanvasListeners(canvas)
        undoStack.push(JSON.stringify(canvas.toJSON()))
      }

      set({ canvas, selected: null, canUndo: false, canRedo: false })
    },

    addText: () => {
      const canvas = get().canvas
      if (!canvas) return

      const textbox = new Textbox('Add your text here', {
        fontSize: 28,
        width: 300,
        editable: true,
        selectable: true,
      })

      canvas.viewportCenterObject(textbox)
      canvas.add(textbox)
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

      canvas.viewportCenterObject(rect)
      canvas.add(rect)
      canvas.setActiveObject(rect)
      canvas.requestRenderAll()
    },

    addCircle: () => {
      const canvas = get().canvas
      if (!canvas) return

      const circle = new Circle({
        radius: 75,
        fill: '#4F46E5',
        selectable: true,
      })

      canvas.viewportCenterObject(circle)
      canvas.add(circle)
      canvas.setActiveObject(circle)
      canvas.requestRenderAll()
    },

    addLine: () => {
      const canvas = get().canvas
      if (!canvas) return

      const line = new Line([0, 0, 200, 0], {
        stroke: '#4F46E5',
        strokeWidth: 4,
        selectable: true,
      })

      canvas.viewportCenterObject(line)
      canvas.add(line)
      canvas.setActiveObject(line)
      canvas.requestRenderAll()
    },

    undo: () => {
      const canvas = get().canvas
      if (!canvas || isRestoring || undoStack.length <= 1) return

      const current = undoStack.pop() as string
      redoStack.push(current)
      const previous = undoStack[undoStack.length - 1]
      restore(canvas, previous)
    },

    redo: () => {
      const canvas = get().canvas
      if (!canvas || isRestoring || redoStack.length === 0) return

      const next = redoStack.pop() as string
      undoStack.push(next)
      if (undoStack.length > MAX_HISTORY) undoStack.shift()
      restore(canvas, next)
    },

    updateSelected: (props) => {
      const canvas = get().canvas
      if (!canvas) return

      const activeObject = canvas.getActiveObject()
      if (!activeObject) return

      const { type: _type, ...rest } = props
      void _type

      activeObject.set(rest)
      activeObject.setCoords()
      canvas.requestRenderAll()
      set({ selected: buildSelectedSnapshot(activeObject) })
    },
  }
})
