import { create } from 'zustand'
import {
  Canvas as FabricCanvas,
  Rect,
  Textbox,
  Circle,
  Line,
  Triangle,
  Polygon,
  FabricObject,
  FabricImage,
  Group,
  ActiveSelection,
  Gradient,
  Shadow,
  Color,
  Point,
  loadSVGFromString,
  util,
} from 'fabric'
import { PDFDocument } from 'pdf-lib'

FabricObject.customProperties = ['id', 'elementKind']

const MAX_HISTORY = 50
const SNAP_PX = 8
const GUIDE_COLOR = '#FF4785'
export const PLACED_GUIDE_COLOR = '#00C4CC'
// Canvas-space cutoff (not zoom-adjusted, unlike SNAP_PX) so distance labels
// stay bounded to genuinely nearby shapes regardless of zoom level - about a
// third of the default 1080px canvas, past which a gap reads as "unrelated"
// rather than "adjacent".
const DISTANCE_LABEL_MAX_GAP_PX = 300
const DISTANCE_LABEL_FONT_PX = 11
const DISTANCE_LABEL_PAD_X = 5
const DISTANCE_LABEL_PAD_Y = 3
const DISTANCE_LABEL_RADIUS = 4
const DISTANCE_TICK_LENGTH = 8
const IMAGE_MAX_SIZE_RATIO = 0.6
const DEFAULT_FILL_COLOR = '#4F46E5'
const GRADIENT_LIGHTEN_AMOUNT = 0.4
const STAR_OUTER_RADIUS = 90
const STAR_INNER_RADIUS_RATIO = 0.4
const REGULAR_POLYGON_RADIUS = 90
const DIAMOND_RADIUS = 75
const ARROW_TOTAL_LENGTH = 160
const ARROW_SHAFT_HEIGHT = 40
const ARROW_HEAD_LENGTH = 60
const ARROW_HEAD_WIDTH = 80
const CROSS_ARM_REACH = 70
const CROSS_BAR_THICKNESS = 45
const SPEECH_BUBBLE_WIDTH = 200
const SPEECH_BUBBLE_HEIGHT = 120
const SPEECH_BUBBLE_RADIUS = 16
const SPEECH_BUBBLE_TAIL_BASE_WIDTH = 40
const SPEECH_BUBBLE_TAIL_HEIGHT = 40
const SPEECH_BUBBLE_TAIL_OVERLAP = 10
const SPEECH_BUBBLE_TAIL_TIP_LEAN = 10
const SVG_GRAPHIC_SIZE = 80
const TABLE_WIDTH = 500
const TABLE_HEIGHT = 300
const TABLE_STROKE_COLOR = '#CBD5E1'
const DUPLICATE_OFFSET = 20
const NUDGE_HISTORY_DEBOUNCE_MS = 500

export interface SelectedObjectSnapshot {
  id: string
  type: string
  fill?: string
  fillType?: 'solid' | 'gradient'
  gradientStops?: [string, string]
  gradientAngle?: number
  stroke: string
  strokeWidth: number
  shadow: { color: string; blur: number; offsetX: number; offsetY: number } | null
  opacity: number
  fontFamily?: string
  fontSize?: number
  fontWeight?: string | number
  fontStyle?: string
  textAlign?: string
  underline?: boolean
  linethrough?: boolean
  charSpacing?: number
  lineHeight?: number
}

export interface TextComboLine {
  text: string
  fontFamily: string
  fontWeight: string | number
  fontSize: number
  fill: string
}

export interface LayerInfo {
  id: string
  type: string
  name: string
  visible: boolean
  locked: boolean
}

export interface Guide {
  id: string
  orientation: 'horizontal' | 'vertical'
  position: number
}

interface DistanceLabel {
  orientation: 'horizontal' | 'vertical'
  from: number
  to: number
  cross: number
  text: string
}

interface EditorState {
  canvas: FabricCanvas | null
  setCanvas: (canvas: FabricCanvas | null) => void
  canvasSize: { width: number; height: number }
  setCanvasSize: (width: number, height: number) => void
  addText: () => void
  addTextCombo: (lines: TextComboLine[]) => void
  addRectangle: () => void
  addCircle: () => void
  addLine: () => void
  addTriangle: () => void
  addStar: () => void
  addDiamond: () => void
  addPentagon: () => void
  addHexagon: () => void
  addArrow: () => void
  addSpeechBubble: () => void
  addCross: () => void
  addSvgGraphic: (svgMarkup: string) => Promise<void>
  addTable: (rows: number, cols: number) => void
  addImage: (url: string) => Promise<void>
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  selected: SelectedObjectSnapshot | null
  updateSelected: (props: Partial<SelectedObjectSnapshot>) => void
  layers: LayerInfo[]
  selectedLayerId: string | null
  selectLayer: (id: string) => void
  toggleLayerVisibility: (id: string) => void
  toggleLayerLock: (id: string) => void
  duplicateLayer: (id: string) => void
  removeLayer: (id: string) => void
  deleteSelected: () => void
  duplicateSelected: () => void
  nudgeSelected: (dx: number, dy: number) => void
  copySelected: () => void
  pasteClipboard: () => void
  reorderLayer: (id: string, toIndex: number) => void
  groupSelected: () => void
  ungroupSelected: () => void
  bringForward: () => void
  sendBackward: () => void
  bringToFront: () => void
  sendToBack: () => void
  setTextCase: (mode: 'uppercase' | 'lowercase' | 'capitalize') => void
  toggleBulletList: () => void
  guides: Guide[]
  addGuide: (orientation: 'horizontal' | 'vertical', position: number) => void
  updateGuidePosition: (id: string, position: number) => void
  removeGuide: (id: string) => void
  serializeDesign: () => { canvasJSON: object; canvasSize: { width: number; height: number } }
  loadDesign: (data: { canvasJSON: object; canvasSize: { width: number; height: number } }) => Promise<void>
  exportPNG: (opts?: { transparent?: boolean; multiplier?: number }) => Promise<string>
  exportJPG: (opts?: { quality?: number; multiplier?: number }) => Promise<string>
  exportPDF: () => Promise<Blob>
  commitImageEdit: (mutate: () => void | Promise<void>) => Promise<void>
}

let undoStack: string[] = []
let redoStack: string[] = []
let isRestoring = false
let isBatchingHistory = false
let detachListeners: (() => void) | null = null
let guideLines: { vertical: number[]; horizontal: number[] } = {
  vertical: [],
  horizontal: [],
}
let distanceLabels: DistanceLabel[] = []
let clipboard: Record<string, unknown>[] = []
let nudgeHistoryTimer: ReturnType<typeof setTimeout> | null = null

function getObjectId(obj: FabricObject): string | undefined {
  return (obj as unknown as { id?: string }).id
}

function getElementKind(obj: FabricObject): string | undefined {
  return (obj as unknown as { elementKind?: string }).elementKind
}

function findObjectById(canvas: FabricCanvas, id: string): FabricObject | undefined {
  return canvas.getObjects().find((obj) => getObjectId(obj) === id)
}

function assignId(obj: FabricObject): void {
  obj.set('id', crypto.randomUUID())
}

function deriveLayerName(obj: FabricObject): string {
  const elementKind = getElementKind(obj)
  if (elementKind === 'table') return 'Table'
  if (elementKind === 'graphic') return 'Graphic'
  if (elementKind === 'speech-bubble') return 'Speech Bubble'
  if (elementKind === 'star') return 'Star'
  if (elementKind === 'diamond') return 'Diamond'
  if (elementKind === 'pentagon') return 'Pentagon'
  if (elementKind === 'hexagon') return 'Hexagon'
  if (elementKind === 'arrow') return 'Arrow'
  if (elementKind === 'cross') return 'Cross'
  if (elementKind === 'text-combo') return 'Text combo'

  switch (obj.type) {
    case 'rect':
      return 'Rectangle'
    case 'circle':
      return 'Circle'
    case 'line':
      return 'Line'
    case 'triangle':
      return 'Triangle'
    case 'textbox':
    case 'i-text':
    case 'text':
      return 'Text'
    case 'image':
      return 'Image'
    case 'group':
      return 'Group'
    default:
      return obj.type ? obj.type.charAt(0).toUpperCase() + obj.type.slice(1) : 'Object'
  }
}

let measureCtx: CanvasRenderingContext2D | null = null

function measureTextWidth(text: string, fontFamily: string, fontWeight: string | number, fontSize: number): number {
  if (!measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d')
  }
  if (!measureCtx) return text.length * fontSize * 0.6
  measureCtx.font = `${fontWeight} ${fontSize}px "${fontFamily}"`
  return measureCtx.measureText(text).width
}

function growTextboxToFit(
  obj: FabricObject & { text?: string; fontFamily?: string; fontWeight?: string | number; fontSize?: number; width?: number },
  nextText: string
): void {
  const fontFamily = obj.fontFamily ?? 'Arial'
  const fontWeight = obj.fontWeight ?? 'normal'
  const fontSize = obj.fontSize ?? 20
  const widestLine = Math.max(
    ...nextText.split('\n').map((line) => measureTextWidth(line, fontFamily, fontWeight, fontSize))
  )
  const nextWidth = Math.max(obj.width ?? 0, widestLine + 12)
  obj.set({ text: nextText, width: nextWidth })
}

function buildStarPoints(outerRadius: number, innerRadius: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = []
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius
    const angle = ((i * 36 - 90) * Math.PI) / 180
    points.push({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) })
  }
  return points
}

function buildRegularPolygonPoints(sides: number, radius: number): { x: number; y: number }[] {
  const points: { x: number; y: number }[] = []
  const angleStep = 360 / sides
  for (let i = 0; i < sides; i++) {
    const angle = ((i * angleStep - 90) * Math.PI) / 180
    points.push({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) })
  }
  return points
}

function buildArrowPoints(
  totalLength: number,
  shaftHeight: number,
  headLength: number,
  headWidth: number
): { x: number; y: number }[] {
  const halfLength = totalLength / 2
  const shaftHalfHeight = shaftHeight / 2
  const headHalfWidth = headWidth / 2
  const shaftEndX = halfLength - headLength
  return [
    { x: -halfLength, y: -shaftHalfHeight },
    { x: shaftEndX, y: -shaftHalfHeight },
    { x: shaftEndX, y: -headHalfWidth },
    { x: halfLength, y: 0 },
    { x: shaftEndX, y: headHalfWidth },
    { x: shaftEndX, y: shaftHalfHeight },
    { x: -halfLength, y: shaftHalfHeight },
  ]
}

function buildCrossPoints(armReach: number, barHalfThickness: number): { x: number; y: number }[] {
  const r = armReach
  const t = barHalfThickness
  return [
    { x: -t, y: -r },
    { x: t, y: -r },
    { x: t, y: -t },
    { x: r, y: -t },
    { x: r, y: t },
    { x: t, y: t },
    { x: t, y: r },
    { x: -t, y: r },
    { x: -t, y: t },
    { x: -r, y: t },
    { x: -r, y: -t },
    { x: -t, y: -t },
  ]
}

function buildLayerInfo(obj: FabricObject): LayerInfo {
  return {
    id: getObjectId(obj) ?? '',
    type: obj.type,
    name: deriveLayerName(obj),
    visible: obj.visible !== false,
    locked: obj.selectable === false,
  }
}

function computeLayers(canvas: FabricCanvas): LayerInfo[] {
  const infos = canvas.getObjects().map(buildLayerInfo)

  const countByName = new Map<string, number>()
  for (const info of infos) {
    countByName.set(info.name, (countByName.get(info.name) ?? 0) + 1)
  }

  const seenByName = new Map<string, number>()
  return infos.map((info) => {
    if ((countByName.get(info.name) ?? 0) <= 1) return info
    const index = (seenByName.get(info.name) ?? 0) + 1
    seenByName.set(info.name, index)
    return { ...info, name: `${info.name} ${index}` }
  })
}

function lightenColor(hex: string, amount: number): string {
  const [r, g, b, a] = new Color(hex).getSource()
  const mix = (channel: number) => Math.round(channel + (255 - channel) * amount)
  return `#${new Color([mix(r), mix(g), mix(b), a]).toHex()}`
}

function gradientToStopPair(gradient: Gradient<'linear'>): [string, string] {
  const stops = [...gradient.colorStops].sort((a, b) => a.offset - b.offset)
  if (stops.length === 0) {
    return [DEFAULT_FILL_COLOR, lightenColor(DEFAULT_FILL_COLOR, GRADIENT_LIGHTEN_AMOUNT)]
  }
  return [stops[0].color, stops[stops.length - 1].color]
}

function gradientToAngle(gradient: Gradient<'linear'>): number {
  const { x1, y1, x2, y2 } = gradient.coords
  const dx = x2 - x1
  const dy = y2 - y1
  if (dx === 0 && dy === 0) return 0
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI
  return angle < 0 ? angle + 360 : angle
}

// gradientUnits 'pixels' (fabric's default) places coords in the object's own
// unscaled width/height frame with (0,0) at its top-left corner - see
// FabricObject._applyPatternGradientTransform, which offsets the drawing
// context by -width/2 on top of the object's own centered render transform.
// The line is anchored on the box's half-diagonal so it fully spans the
// bounding box at any angle, and 0deg/90deg line up with left-to-right /
// top-to-bottom per the spec (y grows downward, so rotating the direction
// vector by +angle sweeps clockwise from "right" toward "down").
function angleToLinearGradientCoords(
  angleDeg: number,
  width: number,
  height: number
): { x1: number; y1: number; x2: number; y2: number } {
  const angleRad = (angleDeg * Math.PI) / 180
  const dx = Math.cos(angleRad)
  const dy = Math.sin(angleRad)
  const cx = width / 2
  const cy = height / 2
  const radius = Math.sqrt(cx * cx + cy * cy) || 1
  return {
    x1: cx - dx * radius,
    y1: cy - dy * radius,
    x2: cx + dx * radius,
    y2: cy + dy * radius,
  }
}

function buildShadowSnapshot(shadow: Shadow | null): SelectedObjectSnapshot['shadow'] {
  if (!shadow) return null
  return {
    color: shadow.color,
    blur: shadow.blur,
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
  }
}

function buildSelectedSnapshot(obj: FabricObject): SelectedObjectSnapshot {
  const raw = obj as unknown as Record<string, unknown>
  const snapshot: SelectedObjectSnapshot = {
    id: getObjectId(obj) ?? '',
    type: obj.type,
    opacity: typeof raw.opacity === 'number' ? raw.opacity : 1,
    shadow: buildShadowSnapshot(obj.shadow),
    stroke: typeof obj.stroke === 'string' ? obj.stroke : '#000000',
    strokeWidth: typeof obj.strokeWidth === 'number' ? obj.strokeWidth : 0,
  }

  if (typeof raw.fill === 'string') snapshot.fill = raw.fill

  if (obj.type !== 'line') {
    if (obj.fill instanceof Gradient) {
      const gradient = obj.fill as Gradient<'linear'>
      snapshot.fillType = 'gradient'
      snapshot.gradientStops = gradientToStopPair(gradient)
      snapshot.gradientAngle = gradientToAngle(gradient)
    } else {
      const baseColor = typeof obj.fill === 'string' ? obj.fill : DEFAULT_FILL_COLOR
      snapshot.fillType = 'solid'
      snapshot.gradientStops = [baseColor, lightenColor(baseColor, GRADIENT_LIGHTEN_AMOUNT)]
      snapshot.gradientAngle = 0
    }
  }

  if (typeof raw.fontFamily === 'string') snapshot.fontFamily = raw.fontFamily
  if (typeof raw.fontSize === 'number') snapshot.fontSize = raw.fontSize
  if (typeof raw.fontWeight === 'string' || typeof raw.fontWeight === 'number') {
    snapshot.fontWeight = raw.fontWeight
  }
  if (typeof raw.fontStyle === 'string') snapshot.fontStyle = raw.fontStyle
  if (typeof raw.textAlign === 'string') snapshot.textAlign = raw.textAlign
  if (typeof raw.underline === 'boolean') snapshot.underline = raw.underline
  if (typeof raw.linethrough === 'boolean') snapshot.linethrough = raw.linethrough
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

function applySnapping(canvas: FabricCanvas, target: FabricObject, guides: Guide[]) {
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

  for (const guide of guides) {
    if (guide.orientation === 'vertical') {
      xCandidates.push(guide.position)
    } else {
      yCandidates.push(guide.position)
    }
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
  distanceLabels = computeDistanceLabels(canvas, target)
  canvas.requestRenderAll()
}

interface NearestNeighbor {
  gap: number
  from: number
  to: number
  overlapFrom: number
  overlapTo: number
}

function considerNeighbor(
  current: NearestNeighbor | null,
  gap: number,
  from: number,
  to: number,
  overlapFrom: number,
  overlapTo: number
): NearestNeighbor {
  if (current && current.gap <= gap) return current
  return { gap, from, to, overlapFrom, overlapTo }
}

// Figma only draws a spacing measurement between two shapes that face each
// other cleanly - a horizontal gap needs some vertical overlap between the
// pair (otherwise "the gap" isn't a single well-defined number), and vice
// versa. Within each of the 4 directions we keep only the nearest neighbor,
// both to match Figma's behavior and to keep the overlay readable when many
// objects are on the canvas.
function computeDistanceLabels(canvas: FabricCanvas, target: FabricObject): DistanceLabel[] {
  const targetEdges = getEdges(target.getBoundingRect())

  let nearestLeft: NearestNeighbor | null = null
  let nearestRight: NearestNeighbor | null = null
  let nearestAbove: NearestNeighbor | null = null
  let nearestBelow: NearestNeighbor | null = null

  for (const obj of canvas.getObjects()) {
    if (obj === target) continue
    if (obj.group === target) continue
    const edges = getEdges(obj.getBoundingRect())

    const vOverlapFrom = Math.max(targetEdges.top, edges.top)
    const vOverlapTo = Math.min(targetEdges.bottom, edges.bottom)
    if (vOverlapTo > vOverlapFrom) {
      if (edges.right <= targetEdges.left) {
        const gap = targetEdges.left - edges.right
        nearestLeft = considerNeighbor(nearestLeft, gap, edges.right, targetEdges.left, vOverlapFrom, vOverlapTo)
      } else if (targetEdges.right <= edges.left) {
        const gap = edges.left - targetEdges.right
        nearestRight = considerNeighbor(nearestRight, gap, targetEdges.right, edges.left, vOverlapFrom, vOverlapTo)
      }
    }

    const hOverlapFrom = Math.max(targetEdges.left, edges.left)
    const hOverlapTo = Math.min(targetEdges.right, edges.right)
    if (hOverlapTo > hOverlapFrom) {
      if (edges.bottom <= targetEdges.top) {
        const gap = targetEdges.top - edges.bottom
        nearestAbove = considerNeighbor(nearestAbove, gap, edges.bottom, targetEdges.top, hOverlapFrom, hOverlapTo)
      } else if (targetEdges.bottom <= edges.top) {
        const gap = edges.top - targetEdges.bottom
        nearestBelow = considerNeighbor(nearestBelow, gap, targetEdges.bottom, edges.top, hOverlapFrom, hOverlapTo)
      }
    }
  }

  const labels: DistanceLabel[] = []

  for (const neighbor of [nearestLeft, nearestRight]) {
    if (!neighbor || neighbor.gap > DISTANCE_LABEL_MAX_GAP_PX) continue
    labels.push({
      orientation: 'horizontal',
      from: neighbor.from,
      to: neighbor.to,
      cross: (neighbor.overlapFrom + neighbor.overlapTo) / 2,
      text: String(Math.round(neighbor.gap)),
    })
  }

  for (const neighbor of [nearestAbove, nearestBelow]) {
    if (!neighbor || neighbor.gap > DISTANCE_LABEL_MAX_GAP_PX) continue
    labels.push({
      orientation: 'vertical',
      from: neighbor.from,
      to: neighbor.to,
      cross: (neighbor.overlapFrom + neighbor.overlapTo) / 2,
      text: String(Math.round(neighbor.gap)),
    })
  }

  return labels
}

function computeExportMultiplier(canvas: FabricCanvas, multiplier: number): number {
  const zoom = canvas.getZoom() || 1
  return multiplier / zoom
}

function capturePNGDataURL(
  canvas: FabricCanvas,
  opts?: { transparent?: boolean; multiplier?: number }
): string {
  const multiplier = computeExportMultiplier(canvas, opts?.multiplier ?? 1)

  if (!opts?.transparent) {
    return canvas.toDataURL({ format: 'png', multiplier })
  }

  canvas.backgroundColor = ''
  canvas.renderAll()
  const dataUrl = canvas.toDataURL({ format: 'png', multiplier })
  canvas.backgroundColor = '#ffffff'
  canvas.renderAll()
  return dataUrl
}

async function dataURLToArrayBuffer(dataUrl: string): Promise<ArrayBuffer> {
  const response = await fetch(dataUrl)
  return response.arrayBuffer()
}

function clearSnapOverlays(canvas: FabricCanvas) {
  if (guideLines.vertical.length === 0 && guideLines.horizontal.length === 0 && distanceLabels.length === 0) {
    return
  }
  guideLines = { vertical: [], horizontal: [] }
  distanceLabels = []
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

function drawDistanceLabels(canvas: FabricCanvas, ctx: CanvasRenderingContext2D) {
  if (distanceLabels.length === 0) return

  const zoom = canvas.getZoom() || 1
  const v = canvas.viewportTransform
  const tick = DISTANCE_TICK_LENGTH / zoom
  const fontPx = DISTANCE_LABEL_FONT_PX / zoom
  const padX = DISTANCE_LABEL_PAD_X / zoom
  const padY = DISTANCE_LABEL_PAD_Y / zoom
  const radius = DISTANCE_LABEL_RADIUS / zoom

  ctx.save()
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5])
  ctx.lineWidth = 1 / zoom
  ctx.strokeStyle = GUIDE_COLOR
  ctx.setLineDash([])

  for (const label of distanceLabels) {
    ctx.beginPath()
    if (label.orientation === 'horizontal') {
      ctx.moveTo(label.from, label.cross)
      ctx.lineTo(label.to, label.cross)
      ctx.moveTo(label.from, label.cross - tick / 2)
      ctx.lineTo(label.from, label.cross + tick / 2)
      ctx.moveTo(label.to, label.cross - tick / 2)
      ctx.lineTo(label.to, label.cross + tick / 2)
    } else {
      ctx.moveTo(label.cross, label.from)
      ctx.lineTo(label.cross, label.to)
      ctx.moveTo(label.cross - tick / 2, label.from)
      ctx.lineTo(label.cross + tick / 2, label.from)
      ctx.moveTo(label.cross - tick / 2, label.to)
      ctx.lineTo(label.cross + tick / 2, label.to)
    }
    ctx.stroke()
  }

  ctx.font = `${fontPx}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (const label of distanceLabels) {
    const midX = label.orientation === 'horizontal' ? (label.from + label.to) / 2 : label.cross
    const midY = label.orientation === 'horizontal' ? label.cross : (label.from + label.to) / 2
    const textWidth = ctx.measureText(label.text).width
    const pillW = textWidth + padX * 2
    const pillH = fontPx + padY * 2

    ctx.fillStyle = GUIDE_COLOR
    ctx.beginPath()
    ctx.roundRect(midX - pillW / 2, midY - pillH / 2, pillW, pillH, radius)
    ctx.fill()

    ctx.fillStyle = '#FFFFFF'
    ctx.fillText(label.text, midX, midY + 0.5 / zoom)
  }

  ctx.restore()
}

function drawPlacedGuides(canvas: FabricCanvas, ctx: CanvasRenderingContext2D, guides: Guide[]) {
  if (guides.length === 0) return

  const bounds = canvas.calcViewportBoundaries()
  const zoom = canvas.getZoom() || 1
  const v = canvas.viewportTransform

  ctx.save()
  ctx.transform(v[0], v[1], v[2], v[3], v[4], v[5])
  ctx.lineWidth = 1 / zoom
  ctx.strokeStyle = PLACED_GUIDE_COLOR

  for (const guide of guides) {
    ctx.beginPath()
    if (guide.orientation === 'vertical') {
      ctx.moveTo(guide.position, bounds.tl.y)
      ctx.lineTo(guide.position, bounds.bl.y)
    } else {
      ctx.moveTo(bounds.tl.x, guide.position)
      ctx.lineTo(bounds.tr.x, guide.position)
    }
    ctx.stroke()
  }

  ctx.restore()
}

export const useEditorStore = create<EditorState>((set, get) => {
  function pushHistory(canvas: FabricCanvas) {
    if (isRestoring || isBatchingHistory) return
    const json = JSON.stringify(canvas.toJSON())
    undoStack.push(json)
    if (undoStack.length > MAX_HISTORY) undoStack.shift()
    redoStack = []
    set({ canUndo: undoStack.length > 1, canRedo: false })
  }

  function refreshLayers(canvas: FabricCanvas) {
    set({ layers: computeLayers(canvas) })
  }

  function refreshSelection(canvas: FabricCanvas) {
    const activeObject = canvas.getActiveObject()
    const isMultiple = activeObject?.type === 'activeselection'
    set({
      selected: activeObject ? buildSelectedSnapshot(activeObject) : null,
      selectedLayerId: activeObject && !isMultiple ? getObjectId(activeObject) ?? null : null,
    })
  }

  function withHistoryBatch(canvas: FabricCanvas, fn: () => void) {
    isBatchingHistory = true
    try {
      fn()
    } finally {
      isBatchingHistory = false
    }
    pushHistory(canvas)
    refreshLayers(canvas)
  }

  function attachCanvasListeners(canvas: FabricCanvas): () => void {
    return canvas.on({
      'object:added': () => {
        pushHistory(canvas)
        if (!isRestoring && !isBatchingHistory) refreshLayers(canvas)
      },
      'object:removed': () => {
        pushHistory(canvas)
        if (!isRestoring && !isBatchingHistory) refreshLayers(canvas)
      },
      'object:modified': () => {
        pushHistory(canvas)
        clearSnapOverlays(canvas)
      },
      'object:moving': (e) => applySnapping(canvas, e.target, get().guides),
      'mouse:up': () => clearSnapOverlays(canvas),
      'after:render': ({ ctx }) => {
        // toCanvasElement (used by every export path) renders onto a fresh
        // offscreen canvas but still fires this same canvas instance's
        // after:render, with ctx pointing at that offscreen context instead
        // of the interactive one - skip drawing so guides never leak into
        // exported images.
        if (ctx !== canvas.getContext()) return
        drawGuides(canvas, ctx)
        drawDistanceLabels(canvas, ctx)
        drawPlacedGuides(canvas, ctx, get().guides)
      },
      'selection:created': () => refreshSelection(canvas),
      'selection:updated': () => refreshSelection(canvas),
      'selection:cleared': () => set({ selected: null, selectedLayerId: null }),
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
        selectedLayerId: null,
      })
      refreshLayers(canvas)
    })
  }

  return {
    canvas: null,
    selected: null,
    canUndo: false,
    canRedo: false,
    canvasSize: { width: 1080, height: 1080 },
    layers: [],
    selectedLayerId: null,
    guides: [],

    setCanvas: (canvas) => {
      detachListeners?.()
      detachListeners = null

      if (nudgeHistoryTimer) {
        clearTimeout(nudgeHistoryTimer)
        nudgeHistoryTimer = null
      }

      undoStack = []
      redoStack = []
      isRestoring = false
      isBatchingHistory = false
      guideLines = { vertical: [], horizontal: [] }
      distanceLabels = []

      if (canvas) {
        detachListeners = attachCanvasListeners(canvas)
        undoStack.push(JSON.stringify(canvas.toJSON()))
      }

      set({
        canvas,
        selected: null,
        selectedLayerId: null,
        canUndo: false,
        canRedo: false,
        layers: canvas ? computeLayers(canvas) : [],
      })
    },

    setCanvasSize: (width, height) => {
      set({ canvasSize: { width, height } })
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
      assignId(textbox)

      canvas.viewportCenterObject(textbox)
      canvas.add(textbox)
      canvas.setActiveObject(textbox)
      canvas.requestRenderAll()
    },

    addTextCombo: (lines) => {
      const canvas = get().canvas
      if (!canvas || lines.length === 0) return

      const boxes = lines.map((line) => {
        const width = measureTextWidth(line.text, line.fontFamily, line.fontWeight, line.fontSize) + 4
        return new Textbox(line.text, {
          fontFamily: line.fontFamily,
          fontWeight: line.fontWeight,
          fontSize: line.fontSize,
          fill: line.fill,
          width,
          textAlign: 'center',
          editable: true,
          splitByGrapheme: false,
        })
      })

      const heights = boxes.map((box) => box.height || box.fontSize * 1.16)
      const totalHeight = heights.reduce((sum, h) => sum + h, 0)
      let cursorTop = -totalHeight / 2
      boxes.forEach((box, index) => {
        box.set({ left: 0, top: cursorTop + heights[index] / 2, originX: 'center', originY: 'center' })
        cursorTop += heights[index]
      })

      const combo = new Group(boxes)
      combo.set('elementKind', 'text-combo')
      assignId(combo)

      canvas.viewportCenterObject(combo)
      canvas.add(combo)
      canvas.setActiveObject(combo)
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
      assignId(rect)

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
      assignId(circle)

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
      assignId(line)

      canvas.viewportCenterObject(line)
      canvas.add(line)
      canvas.setActiveObject(line)
      canvas.requestRenderAll()
    },

    addTriangle: () => {
      const canvas = get().canvas
      if (!canvas) return

      const triangle = new Triangle({
        width: 150,
        height: 150,
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      assignId(triangle)

      canvas.viewportCenterObject(triangle)
      canvas.add(triangle)
      canvas.setActiveObject(triangle)
      canvas.requestRenderAll()
    },

    addStar: () => {
      const canvas = get().canvas
      if (!canvas) return

      const points = buildStarPoints(STAR_OUTER_RADIUS, STAR_OUTER_RADIUS * STAR_INNER_RADIUS_RATIO)
      const star = new Polygon(points, {
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      star.set('elementKind', 'star')
      assignId(star)

      canvas.viewportCenterObject(star)
      canvas.add(star)
      canvas.setActiveObject(star)
      canvas.requestRenderAll()
    },

    addDiamond: () => {
      const canvas = get().canvas
      if (!canvas) return

      const points = buildRegularPolygonPoints(4, DIAMOND_RADIUS)
      const diamond = new Polygon(points, {
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      diamond.set('elementKind', 'diamond')
      assignId(diamond)

      canvas.viewportCenterObject(diamond)
      canvas.add(diamond)
      canvas.setActiveObject(diamond)
      canvas.requestRenderAll()
    },

    addPentagon: () => {
      const canvas = get().canvas
      if (!canvas) return

      const points = buildRegularPolygonPoints(5, REGULAR_POLYGON_RADIUS)
      const pentagon = new Polygon(points, {
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      pentagon.set('elementKind', 'pentagon')
      assignId(pentagon)

      canvas.viewportCenterObject(pentagon)
      canvas.add(pentagon)
      canvas.setActiveObject(pentagon)
      canvas.requestRenderAll()
    },

    addHexagon: () => {
      const canvas = get().canvas
      if (!canvas) return

      const points = buildRegularPolygonPoints(6, REGULAR_POLYGON_RADIUS)
      const hexagon = new Polygon(points, {
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      hexagon.set('elementKind', 'hexagon')
      assignId(hexagon)

      canvas.viewportCenterObject(hexagon)
      canvas.add(hexagon)
      canvas.setActiveObject(hexagon)
      canvas.requestRenderAll()
    },

    addArrow: () => {
      const canvas = get().canvas
      if (!canvas) return

      const points = buildArrowPoints(ARROW_TOTAL_LENGTH, ARROW_SHAFT_HEIGHT, ARROW_HEAD_LENGTH, ARROW_HEAD_WIDTH)
      const arrow = new Polygon(points, {
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      arrow.set('elementKind', 'arrow')
      assignId(arrow)

      canvas.viewportCenterObject(arrow)
      canvas.add(arrow)
      canvas.setActiveObject(arrow)
      canvas.requestRenderAll()
    },

    addSpeechBubble: () => {
      const canvas = get().canvas
      if (!canvas) return

      const bubble = new Rect({
        width: SPEECH_BUBBLE_WIDTH,
        height: SPEECH_BUBBLE_HEIGHT,
        rx: SPEECH_BUBBLE_RADIUS,
        ry: SPEECH_BUBBLE_RADIUS,
        fill: DEFAULT_FILL_COLOR,
      })

      // Rect's left/top default to its center (fabric's default origin is
      // 'center'), so the bubble sits centered on the group's local origin -
      // the tail below is authored in that same frame, anchored off the
      // bubble's known half-height rather than an assumed top-left corner.
      const tailBaseY = SPEECH_BUBBLE_HEIGHT / 2 - SPEECH_BUBBLE_TAIL_OVERLAP
      const tailCenterX = -SPEECH_BUBBLE_WIDTH / 4
      const tail = new Polygon(
        [
          { x: tailCenterX - SPEECH_BUBBLE_TAIL_BASE_WIDTH / 2, y: tailBaseY },
          { x: tailCenterX + SPEECH_BUBBLE_TAIL_BASE_WIDTH / 2, y: tailBaseY },
          { x: tailCenterX - SPEECH_BUBBLE_TAIL_TIP_LEAN, y: tailBaseY + SPEECH_BUBBLE_TAIL_HEIGHT },
        ],
        { fill: DEFAULT_FILL_COLOR }
      )

      const speechBubble = new Group([bubble, tail])
      speechBubble.set('elementKind', 'speech-bubble')
      assignId(speechBubble)

      canvas.viewportCenterObject(speechBubble)
      canvas.add(speechBubble)
      canvas.setActiveObject(speechBubble)
      canvas.requestRenderAll()
    },

    addCross: () => {
      const canvas = get().canvas
      if (!canvas) return

      const points = buildCrossPoints(CROSS_ARM_REACH, CROSS_BAR_THICKNESS / 2)
      const cross = new Polygon(points, {
        fill: DEFAULT_FILL_COLOR,
        selectable: true,
      })
      cross.set('elementKind', 'cross')
      assignId(cross)

      canvas.viewportCenterObject(cross)
      canvas.add(cross)
      canvas.setActiveObject(cross)
      canvas.requestRenderAll()
    },

    addSvgGraphic: async (svgMarkup) => {
      const canvas = get().canvas
      if (!canvas) return

      const { objects } = await loadSVGFromString(svgMarkup)
      const parsedObjects = objects.filter((obj): obj is FabricObject => obj !== null)
      if (parsedObjects.length === 0) return

      // lucide icons use stroke="currentColor" with no fill, which fabric
      // parses as a literal 'currentColor' string that resolves to nothing
      // on a canvas - swap it for a concrete color post-parse.
      parsedObjects.forEach((obj) => obj.set('stroke', DEFAULT_FILL_COLOR))

      const graphic = util.groupSVGElements(parsedObjects)
      graphic.set('elementKind', 'graphic')
      assignId(graphic)

      const longestSide = Math.max(graphic.width || 1, graphic.height || 1)
      graphic.scale(SVG_GRAPHIC_SIZE / longestSide)

      canvas.viewportCenterObject(graphic)
      canvas.add(graphic)
      canvas.setActiveObject(graphic)
      canvas.requestRenderAll()
    },

    addTable: (rows, cols) => {
      const canvas = get().canvas
      if (!canvas) return
      if (rows < 1 || cols < 1) return

      const cellWidth = TABLE_WIDTH / cols
      const cellHeight = TABLE_HEIGHT / rows
      const cells: Rect[] = []

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          cells.push(
            new Rect({
              left: col * cellWidth,
              top: row * cellHeight,
              width: cellWidth,
              height: cellHeight,
              fill: 'transparent',
              stroke: TABLE_STROKE_COLOR,
              strokeWidth: 1,
            })
          )
        }
      }

      const table = new Group(cells)
      table.set('elementKind', 'table')
      assignId(table)

      canvas.viewportCenterObject(table)
      canvas.add(table)
      canvas.setActiveObject(table)
      canvas.requestRenderAll()
    },

    addImage: async (url) => {
      const canvas = get().canvas
      if (!canvas) return

      const img = await FabricImage.fromURL(url, undefined, { selectable: true })
      assignId(img)

      const { width: canvasWidth, height: canvasHeight } = get().canvasSize
      const maxWidth = canvasWidth * IMAGE_MAX_SIZE_RATIO
      const maxHeight = canvasHeight * IMAGE_MAX_SIZE_RATIO
      const currentWidth = img.width || 1
      const currentHeight = img.height || 1

      if (currentWidth > maxWidth || currentHeight > maxHeight) {
        const scale = Math.min(maxWidth / currentWidth, maxHeight / currentHeight)
        img.scale(scale)
      }

      canvas.viewportCenterObject(img)
      canvas.add(img)
      canvas.setActiveObject(img)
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

      const { type: _type, id: _id, fillType, gradientStops, gradientAngle, shadow, ...rest } = props
      void _type
      void _id

      activeObject.set(rest)

      if (shadow !== undefined) {
        activeObject.set('shadow', shadow ? new Shadow(shadow) : null)
      }

      if (fillType !== undefined || gradientStops !== undefined || gradientAngle !== undefined) {
        const current = get().selected
        const nextFillType = fillType ?? current?.fillType ?? 'solid'

        if (nextFillType === 'gradient') {
          const stops =
            gradientStops ??
            current?.gradientStops ??
            [DEFAULT_FILL_COLOR, lightenColor(DEFAULT_FILL_COLOR, GRADIENT_LIGHTEN_AMOUNT)]
          const angle = gradientAngle ?? current?.gradientAngle ?? 0
          const coords = angleToLinearGradientCoords(angle, activeObject.width || 1, activeObject.height || 1)

          activeObject.set(
            'fill',
            new Gradient<'linear'>({
              type: 'linear',
              coords,
              colorStops: [
                { offset: 0, color: stops[0] },
                { offset: 1, color: stops[1] },
              ],
            })
          )
        } else {
          const solidColor =
            (typeof rest.fill === 'string' ? rest.fill : undefined) ??
            gradientStops?.[0] ??
            current?.gradientStops?.[0] ??
            DEFAULT_FILL_COLOR
          activeObject.set('fill', solidColor)
        }
      }

      activeObject.setCoords()
      canvas.requestRenderAll()
      set({ selected: buildSelectedSnapshot(activeObject) })
    },

    selectLayer: (id) => {
      const canvas = get().canvas
      if (!canvas) return

      const target = findObjectById(canvas, id)
      if (!target) return

      canvas.setActiveObject(target)
      canvas.requestRenderAll()
    },

    toggleLayerVisibility: (id) => {
      const canvas = get().canvas
      if (!canvas) return

      const target = findObjectById(canvas, id)
      if (!target) return

      target.set('visible', !(target.visible !== false))
      canvas.requestRenderAll()
      refreshLayers(canvas)
    },

    toggleLayerLock: (id) => {
      const canvas = get().canvas
      if (!canvas) return

      const target = findObjectById(canvas, id)
      if (!target) return

      const willLock = target.selectable !== false
      target.set({
        selectable: !willLock,
        evented: !willLock,
        lockMovementX: willLock,
        lockMovementY: willLock,
      })

      if (willLock && canvas.getActiveObject() === target) {
        canvas.discardActiveObject()
      }

      canvas.requestRenderAll()
      refreshLayers(canvas)
    },

    duplicateLayer: (id) => {
      const canvas = get().canvas
      if (!canvas) return

      const target = findObjectById(canvas, id)
      if (!target) return

      target.clone().then((cloned) => {
        assignId(cloned)
        cloned.set({
          left: (target.left ?? 0) + 20,
          top: (target.top ?? 0) + 20,
        })
        canvas.add(cloned)
        canvas.setActiveObject(cloned)
        canvas.requestRenderAll()
      })
    },

    removeLayer: (id) => {
      const canvas = get().canvas
      if (!canvas) return

      const target = findObjectById(canvas, id)
      if (!target) return

      canvas.remove(target)
      canvas.requestRenderAll()
    },

    deleteSelected: () => {
      const canvas = get().canvas
      if (!canvas) return

      const objects = canvas.getActiveObjects()
      if (objects.length === 0) return

      // getActiveObjects() returns the individual objects even for a
      // multi-selection (unlike getActiveObject(), which returns the
      // ActiveSelection wrapper itself) - removing those directly and then
      // discarding the now-stale selection wrapper is the same sequence
      // groupSelected/ungroupSelected already use.
      withHistoryBatch(canvas, () => {
        canvas.discardActiveObject()
        canvas.remove(...objects)
      })
      canvas.requestRenderAll()
    },

    duplicateSelected: () => {
      const canvas = get().canvas
      if (!canvas) return

      const objects = canvas.getActiveObjects()
      if (objects.length === 0) return

      Promise.all(objects.map((obj) => obj.clone())).then((clones) => {
        withHistoryBatch(canvas, () => {
          clones.forEach((cloned, i) => {
            assignId(cloned)
            // A clone's left/top come straight from the source object's own
            // properties, which are relative to its parent ActiveSelection
            // during a multi-select, not the canvas. getXY()/setXY() convert
            // through the group's transform matrix so the offset lands in
            // real canvas space for both single and multi selections.
            const abs = objects[i].getXY()
            cloned.setXY(new Point(abs.x + DUPLICATE_OFFSET, abs.y + DUPLICATE_OFFSET))
            canvas.add(cloned)
          })
          canvas.setActiveObject(
            clones.length === 1 ? clones[0] : new ActiveSelection(clones, { canvas })
          )
        })
        canvas.requestRenderAll()
      })
    },

    nudgeSelected: (dx, dy) => {
      const canvas = get().canvas
      if (!canvas) return

      const activeObject = canvas.getActiveObject()
      if (!activeObject) return

      activeObject.set({
        left: (activeObject.left ?? 0) + dx,
        top: (activeObject.top ?? 0) + dy,
      })
      activeObject.setCoords()
      canvas.requestRenderAll()

      if (nudgeHistoryTimer) clearTimeout(nudgeHistoryTimer)
      // A held arrow key repeats keydown many times a second; pushing
      // history on every tick would flood undo with dozens of 1px steps.
      // Coalesce a burst of nudges into one history entry the same way a
      // real drag only fires object:modified once on mouse-up rather than
      // on every object:moving tick.
      nudgeHistoryTimer = setTimeout(() => {
        nudgeHistoryTimer = null
        canvas.fire('object:modified', { target: activeObject })
      }, NUDGE_HISTORY_DEBOUNCE_MS)
    },

    copySelected: () => {
      const canvas = get().canvas
      if (!canvas) return

      const objects = canvas.getActiveObjects()
      if (objects.length === 0) return

      clipboard = objects.map((obj) => {
        const json = obj.toObject()
        const abs = obj.getXY()
        json.left = abs.x
        json.top = abs.y
        return json
      })
    },

    pasteClipboard: () => {
      const canvas = get().canvas
      if (!canvas || clipboard.length === 0) return

      util.enlivenObjects(clipboard).then((enlivened) => {
        const objects = enlivened as unknown as FabricObject[]
        withHistoryBatch(canvas, () => {
          objects.forEach((obj) => {
            assignId(obj)
            obj.set({
              left: (obj.left ?? 0) + DUPLICATE_OFFSET,
              top: (obj.top ?? 0) + DUPLICATE_OFFSET,
            })
            obj.setCoords()
            canvas.add(obj)
          })
          canvas.setActiveObject(
            objects.length === 1 ? objects[0] : new ActiveSelection(objects, { canvas })
          )
        })
        canvas.requestRenderAll()
      })
    },

    reorderLayer: (id, toIndex) => {
      const canvas = get().canvas
      if (!canvas) return

      const target = findObjectById(canvas, id)
      if (!target) return

      const clampedIndex = Math.max(0, Math.min(toIndex, canvas.getObjects().length - 1))
      const moved = canvas.moveObjectTo(target, clampedIndex)
      if (!moved) return

      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    groupSelected: () => {
      const canvas = get().canvas
      if (!canvas) return

      const activeObject = canvas.getActiveObject()
      if (!activeObject || activeObject.type !== 'activeselection') return

      const objects = (activeObject as ActiveSelection).getObjects().slice()
      if (objects.length < 2) return

      withHistoryBatch(canvas, () => {
        canvas.discardActiveObject()
        canvas.remove(...objects)
        const group = new Group(objects)
        assignId(group)
        canvas.add(group)
        canvas.setActiveObject(group)
      })
      canvas.requestRenderAll()
    },

    ungroupSelected: () => {
      const canvas = get().canvas
      if (!canvas) return

      const activeObject = canvas.getActiveObject()
      if (!activeObject || activeObject.type !== 'group') return

      const group = activeObject as Group

      withHistoryBatch(canvas, () => {
        const children = group.removeAll()
        canvas.remove(group)
        children.forEach((child) => {
          if (!getObjectId(child)) assignId(child)
          canvas.add(child)
        })
        if (children.length === 1) {
          canvas.setActiveObject(children[0])
        } else if (children.length > 1) {
          canvas.setActiveObject(new ActiveSelection(children, { canvas }))
        }
      })
      canvas.requestRenderAll()
    },

    bringForward: () => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject()
      if (!canvas || !activeObject) return

      canvas.bringObjectForward(activeObject)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    sendBackward: () => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject()
      if (!canvas || !activeObject) return

      canvas.sendObjectBackwards(activeObject)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    bringToFront: () => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject()
      if (!canvas || !activeObject) return

      canvas.bringObjectToFront(activeObject)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    sendToBack: () => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject()
      if (!canvas || !activeObject) return

      canvas.sendObjectToBack(activeObject)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    setTextCase: (mode) => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject() as
        | (FabricObject & { text?: string; fontFamily?: string; fontWeight?: string | number; fontSize?: number })
        | undefined
      if (!canvas || !activeObject || typeof activeObject.text !== 'string') return

      const current = activeObject.text
      const next =
        mode === 'uppercase'
          ? current.toUpperCase()
          : mode === 'lowercase'
            ? current.toLowerCase()
            : current.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())

      growTextboxToFit(activeObject, next)
      canvas.requestRenderAll()
      pushHistory(canvas)
      set({ selected: buildSelectedSnapshot(activeObject) })
    },

    toggleBulletList: () => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject() as
        | (FabricObject & { text?: string; fontFamily?: string; fontWeight?: string | number; fontSize?: number })
        | undefined
      if (!canvas || !activeObject || typeof activeObject.text !== 'string') return

      const lines = activeObject.text.split('\n')
      const isBulleted = lines.every((line) => line.startsWith('• ') || line.trim() === '')
      const nextLines = isBulleted
        ? lines.map((line) => (line.startsWith('• ') ? line.slice(2) : line))
        : lines.map((line) => (line.trim() === '' ? line : `• ${line}`))

      growTextboxToFit(activeObject, nextLines.join('\n'))
      canvas.requestRenderAll()
      pushHistory(canvas)
      set({ selected: buildSelectedSnapshot(activeObject) })
    },

    addGuide: (orientation, position) => {
      const id = crypto.randomUUID()
      set((state) => ({ guides: [...state.guides, { id, orientation, position }] }))
      get().canvas?.requestRenderAll()
    },

    updateGuidePosition: (id, position) => {
      set((state) => ({
        guides: state.guides.map((guide) => (guide.id === id ? { ...guide, position } : guide)),
      }))
      get().canvas?.requestRenderAll()
    },

    removeGuide: (id) => {
      set((state) => ({ guides: state.guides.filter((guide) => guide.id !== id) }))
      get().canvas?.requestRenderAll()
    },

    serializeDesign: () => {
      const canvas = get().canvas
      if (!canvas) throw new Error('No canvas to serialize')

      return { canvasJSON: canvas.toJSON(), canvasSize: get().canvasSize }
    },

    loadDesign: async (data) => {
      const canvas = get().canvas
      if (!canvas) return

      get().setCanvasSize(data.canvasSize.width, data.canvasSize.height)

      isRestoring = true
      try {
        await canvas.loadFromJSON(data.canvasJSON as Record<string, unknown>)
        for (const obj of canvas.getObjects()) {
          if (!getObjectId(obj)) assignId(obj)
        }
        canvas.requestRenderAll()
      } finally {
        isRestoring = false
      }

      undoStack = [JSON.stringify(canvas.toJSON())]
      redoStack = []

      set({
        canUndo: false,
        canRedo: false,
        selected: null,
        selectedLayerId: null,
        guides: [],
      })
      refreshLayers(canvas)
    },

    exportPNG: async (opts) => {
      const canvas = get().canvas
      if (!canvas) throw new Error('No canvas available')

      return capturePNGDataURL(canvas, opts)
    },

    exportJPG: async (opts) => {
      const canvas = get().canvas
      if (!canvas) throw new Error('No canvas available')

      const multiplier = computeExportMultiplier(canvas, opts?.multiplier ?? 1)
      return canvas.toDataURL({ format: 'jpeg', quality: opts?.quality ?? 0.92, multiplier })
    },

    exportPDF: async () => {
      const canvas = get().canvas
      if (!canvas) throw new Error('No canvas available')

      const { width, height } = get().canvasSize
      const dataUrl = capturePNGDataURL(canvas, { transparent: false })
      const bytes = await dataURLToArrayBuffer(dataUrl)

      const pdfDoc = await PDFDocument.create()
      const pngImage = await pdfDoc.embedPng(bytes)
      const page = pdfDoc.addPage([width, height])
      page.drawImage(pngImage, { x: 0, y: 0, width, height })

      const pdfBytes = await pdfDoc.save()
      // pdf-lib's Uint8Array is typed over ArrayBufferLike, which TS's BlobPart (ArrayBuffer-only) rejects; the bytes are a real ArrayBuffer at runtime.
      return new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
    },

    commitImageEdit: async (mutate) => {
      const canvas = get().canvas
      if (!canvas) return

      isBatchingHistory = true
      try {
        await mutate()
      } finally {
        isBatchingHistory = false
      }
      pushHistory(canvas)
      refreshLayers(canvas)
      refreshSelection(canvas)
      canvas.requestRenderAll()
    },
  }
})
