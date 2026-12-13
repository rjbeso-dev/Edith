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

FabricObject.customProperties = ['id', 'elementKind', 'tableRows', 'tableCols', 'tableRow', 'tableCol']

const MAX_HISTORY = 50
const SNAP_PX = 8
// A locked-on snap only releases once the drag moves this many times SNAP_PX
// away from it, not the instant it crosses back over SNAP_PX - see the
// snapLockX/snapLockY comment for why.
const SNAP_RELEASE_MULTIPLIER = 2.5
const GUIDE_COLOR = '#FF4785'
export const PLACED_GUIDE_COLOR = '#00C4CC'
export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 5
const ZOOM_STEP_MULTIPLIER = 1.25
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
const TABLE_CELL_FILL = '#FFFFFF'
const TABLE_CELL_TEXT_COLOR = '#0F172A'
const TABLE_CELL_FONT_SIZE = 16
const TABLE_CELL_PADDING_X = 8
const TABLE_MIN_ROWS = 1
const TABLE_MIN_COLS = 1
const DUPLICATE_OFFSET = 20
const NUDGE_HISTORY_DEBOUNCE_MS = 500

export interface SelectedObjectSnapshot {
  id: string
  type: string
  elementKind?: string
  tableRows?: number
  tableCols?: number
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
  textBackgroundColor?: string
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
  // The zoom actually applied right now (kept in sync whether it came from
  // auto-fit-to-container or a manual override below).
  zoom: number
  // null = auto-fit to the container, recomputed on resize/page-size change.
  // A number pins the zoom manually until zoomToFit() clears it.
  zoomOverride: number | null
  setZoom: (scale: number) => void
  zoomIn: () => void
  zoomOut: () => void
  zoomToFit: () => void
  reportFitZoom: (scale: number) => void
  isPageLocked: boolean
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
  addTableRow: () => void
  removeTableRow: () => void
  addTableColumn: () => void
  removeTableColumn: () => void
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
  loadDesign: (data: {
    canvasJSON: object
    canvasSize: { width: number; height: number }
    locked?: boolean
  }) => Promise<void>
  exportPNG: (opts?: { transparent?: boolean; multiplier?: number }) => Promise<string>
  exportJPG: (opts?: { quality?: number; multiplier?: number }) => Promise<string>
  exportPDF: () => Promise<Blob>
  commitImageEdit: (mutate: () => void | Promise<void>) => Promise<void>
  isCropping: boolean
  beginImageCrop: () => void
  applyImageCrop: () => void
  cancelImageCrop: () => void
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
// Once locked onto a candidate, a drag must move this much farther away
// before the lock releases - without this hysteresis, a raw drag position
// hovering right at SNAP_PX (or equidistant between two candidates) flips
// the chosen candidate every mousemove tick, which reads as the object
// vibrating in place instead of snapping cleanly. The lock also pins which
// edge (start/center/end) is doing the snapping - without that, once locked
// onto a guide value both the object's center and its near edge can sit
// within the release threshold of it, and re-picking whichever is closest
// each tick flips which edge touches the guide, jumping the object by half
// its width/height in a single frame.
let snapLockX: SnapLock | null = null
let snapLockY: SnapLock | null = null
let clipboard: Record<string, unknown>[] = []
let nudgeHistoryTimer: ReturnType<typeof setTimeout> | null = null
let cropSession: { image: FabricImage; rect: Rect; detach: () => void } | null = null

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

function buildTableChildren(
  rows: number,
  cols: number,
  cellWidth: number,
  cellHeight: number,
  cellTexts?: string[][]
): FabricObject[] {
  const children: FabricObject[] = []

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const rect = new Rect({
        left: col * cellWidth,
        top: row * cellHeight,
        width: cellWidth,
        height: cellHeight,
        originX: 'left',
        originY: 'top',
        fill: TABLE_CELL_FILL,
        stroke: TABLE_STROKE_COLOR,
        strokeWidth: 1,
        hasControls: false,
        // hasControls only hides resize/rotate handles - without locking
        // movement too, a stray click-drag on a cell (easy to do while
        // aiming to click into it) drags just that cell out of the grid,
        // permanently breaking the table's tiling.
        lockMovementX: true,
        lockMovementY: true,
      })
      rect.set('elementKind', 'table-cell-rect')
      assignId(rect)

      const text = new Textbox(cellTexts?.[row]?.[col] ?? '', {
        left: col * cellWidth + TABLE_CELL_PADDING_X,
        top: row * cellHeight + cellHeight / 2,
        originX: 'left',
        originY: 'center',
        width: Math.max(10, cellWidth - TABLE_CELL_PADDING_X * 2),
        fontSize: TABLE_CELL_FONT_SIZE,
        fill: TABLE_CELL_TEXT_COLOR,
        editable: true,
        splitByGrapheme: false,
        hasControls: false,
        lockMovementX: true,
        lockMovementY: true,
      })
      text.set('elementKind', 'table-cell-text')
      text.set('tableRow', row)
      text.set('tableCol', col)
      assignId(text)

      children.push(rect, text)
    }
  }

  return children
}

function buildTableGroup(
  rows: number,
  cols: number,
  cellWidth: number,
  cellHeight: number,
  cellTexts?: string[][]
): Group {
  const children = buildTableChildren(rows, cols, cellWidth, cellHeight, cellTexts)
  const table = new Group(children, {
    subTargetCheck: true,
    interactive: true,
  })
  table.set('elementKind', 'table')
  table.set('tableRows', rows)
  table.set('tableCols', cols)
  assignId(table)
  return table
}

function getTableMeta(table: FabricObject): { rows: number; cols: number } | null {
  const raw = table as unknown as { tableRows?: number; tableCols?: number }
  if (typeof raw.tableRows !== 'number' || typeof raw.tableCols !== 'number') return null
  return { rows: raw.tableRows, cols: raw.tableCols }
}

function readTableCellTexts(table: Group, rows: number, cols: number): string[][] {
  const grid: string[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''))
  for (const child of table.getObjects()) {
    const raw = child as unknown as { elementKind?: string; tableRow?: number; tableCol?: number; text?: string }
    if (raw.elementKind !== 'table-cell-text') continue
    if (typeof raw.tableRow !== 'number' || typeof raw.tableCol !== 'number') continue
    if (raw.tableRow < rows && raw.tableCol < cols) {
      grid[raw.tableRow][raw.tableCol] = raw.text ?? ''
    }
  }
  return grid
}

// Rebuilding (rather than incrementally mutating group children) sidesteps
// Fabric's group layout manager repositioning existing children in ways
// that are hard to predict reliably - a fresh group with known cell
// coordinates is simpler to reason about and just as fast for table sizes
// this app deals with.
function rebuildTable(canvas: FabricCanvas, table: Group, nextRows: number, nextCols: number): Group | null {
  const meta = getTableMeta(table)
  if (!meta) return null

  const rows = Math.max(TABLE_MIN_ROWS, meta.rows)
  const cols = Math.max(TABLE_MIN_COLS, meta.cols)
  const cellWidth = (table.width ?? TABLE_WIDTH) / cols
  const cellHeight = (table.height ?? TABLE_HEIGHT) / rows

  const cellTexts = readTableCellTexts(table, Math.min(rows, nextRows), Math.min(cols, nextCols))
  const before = table.getBoundingRect()
  const scaleX = table.scaleX ?? 1
  const scaleY = table.scaleY ?? 1
  const angle = table.angle ?? 0

  const nextTable = buildTableGroup(nextRows, nextCols, cellWidth, cellHeight, cellTexts)
  nextTable.set({ scaleX, scaleY, angle })
  nextTable.setCoords()

  const after = nextTable.getBoundingRect()
  nextTable.set({
    left: (nextTable.left ?? 0) + (before.left - after.left),
    top: (nextTable.top ?? 0) + (before.top - after.top),
  })
  nextTable.setCoords()

  canvas.remove(table)
  canvas.add(nextTable)
  return nextTable
}

// Maps the crop-selection rect's on-screen corners into the image's own
// local coordinate space (via its transform matrix, so this stays correct
// regardless of the image's current scale/rotation) and derives the new
// cropX/cropY/width/height plus the on-screen center to reposition it at.
// Only shrinks within the currently-visible crop window - it doesn't
// resurrect pixels a prior crop already cut away.
function computeCropFromRect(image: FabricImage, rect: FabricObject): {
  cropX: number
  cropY: number
  width: number
  height: number
  center: Point
} {
  const matrix = image.calcTransformMatrix()
  const inverted = util.invertTransform(matrix)
  const localCorners = rect.getCoords().map((corner) => util.transformPoint(corner, inverted))

  const xs = localCorners.map((p) => p.x)
  const ys = localCorners.map((p) => p.y)
  const localMinX = Math.min(...xs)
  const localMaxX = Math.max(...xs)
  const localMinY = Math.min(...ys)
  const localMaxY = Math.max(...ys)

  const currentWidth = image.width ?? 1
  const currentHeight = image.height ?? 1

  const offsetX = Math.max(0, localMinX + currentWidth / 2)
  const offsetY = Math.max(0, localMinY + currentHeight / 2)
  const width = Math.max(1, Math.min(currentWidth - offsetX, localMaxX - localMinX))
  const height = Math.max(1, Math.min(currentHeight - offsetY, localMaxY - localMinY))

  return {
    cropX: (image.cropX ?? 0) + offsetX,
    cropY: (image.cropY ?? 0) + offsetY,
    width,
    height,
    center: rect.getCenterPoint(),
  }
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
  const infos = canvas
    .getObjects()
    .filter((obj) => getElementKind(obj) !== 'crop-overlay')
    .map(buildLayerInfo)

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

  if (typeof raw.elementKind === 'string') snapshot.elementKind = raw.elementKind
  if (typeof raw.tableRows === 'number') snapshot.tableRows = raw.tableRows
  if (typeof raw.tableCols === 'number') snapshot.tableCols = raw.tableCols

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
  if (typeof raw.textBackgroundColor === 'string') snapshot.textBackgroundColor = raw.textBackgroundColor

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

interface SnapLock {
  guide: number
  edgeIndex: number
}

interface SnapMatch {
  distance: number
  delta: number
  guide: number
  edgeIndex: number
}

function findBestSnap(edgeValues: number[], candidates: number[], threshold: number): SnapMatch | null {
  let best: SnapMatch | null = null
  for (let edgeIndex = 0; edgeIndex < edgeValues.length; edgeIndex++) {
    const edgeValue = edgeValues[edgeIndex]
    for (const candidate of candidates) {
      const distance = Math.abs(candidate - edgeValue)
      if (distance <= threshold && (!best || distance < best.distance)) {
        best = { distance, delta: candidate - edgeValue, guide: candidate, edgeIndex }
      }
    }
  }
  return best
}

// Resolves one axis with hysteresis: while locked onto a candidate, keep
// snapping to that same value (even if another candidate is now nearer)
// until the drag moves past the wider release threshold, instead of
// re-picking the globally-nearest candidate fresh on every tick. Without
// this, a drag position hovering near the snap boundary - or equidistant
// between two candidates - flips the chosen candidate every mousemove,
// which reads as the object vibrating in place.
//
// The lock also pins which edge (start/center/end) is doing the snapping,
// and while locked only that one edge is checked against the release
// threshold - never re-picking the closest edge via findBestSnap. Both the
// object's center and its near edge can land within the release threshold
// of the same guide value at once; letting the closest-edge choice float
// tick to tick would snap the object to a different edge mid-drag, which
// jumps its position by half its width/height in a single frame.
function resolveSnapAxis(
  edgeValues: number[],
  candidates: number[],
  threshold: number,
  releaseThreshold: number,
  currentLock: SnapLock | null
): { match: SnapMatch | null; lock: SnapLock | null } {
  if (currentLock !== null) {
    const edgeValue = edgeValues[currentLock.edgeIndex]
    const distance = Math.abs(currentLock.guide - edgeValue)
    if (distance <= releaseThreshold) {
      return {
        match: { distance, delta: currentLock.guide - edgeValue, guide: currentLock.guide, edgeIndex: currentLock.edgeIndex },
        lock: currentLock,
      }
    }
  }
  const fresh = findBestSnap(edgeValues, candidates, threshold)
  return { match: fresh, lock: fresh ? { guide: fresh.guide, edgeIndex: fresh.edgeIndex } : null }
}

function applySnapping(canvas: FabricCanvas, target: FabricObject, guides: Guide[]) {
  // Fabric's drag handler sets target.left/top via `.set()`, which per its
  // own docs does not refresh the object's cached corner coordinates, then
  // fires object:moving immediately - without this, getBoundingRect() below
  // reads stale coordinates left over from whenever setCoords() last ran
  // (our own call further down, only on a match), one tick behind the
  // object's actual current raw position. That turns this into a feedback
  // loop: each tick's snapped output becomes the stale input the next tick
  // computes edges from, even while the raw mouse position hasn't moved at
  // all, which reads as the object vibrating in place.
  target.setCoords()

  const zoom = canvas.getZoom() || 1
  const threshold = SNAP_PX / zoom
  const releaseThreshold = threshold * SNAP_RELEASE_MULTIPLIER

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

  const xEdgeValues = [targetEdges.left, targetEdges.centerX, targetEdges.right]
  const yEdgeValues = [targetEdges.top, targetEdges.centerY, targetEdges.bottom]

  const xResolved = resolveSnapAxis(xEdgeValues, xCandidates, threshold, releaseThreshold, snapLockX)
  const yResolved = resolveSnapAxis(yEdgeValues, yCandidates, threshold, releaseThreshold, snapLockY)
  snapLockX = xResolved.lock
  snapLockY = yResolved.lock

  const bestX = xResolved.match
  const bestY = yResolved.match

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
  snapLockX = null
  snapLockY = null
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
      // loadFromJSON sets backgroundColor from the JSON's `background` field
      // verbatim, including to undefined when that field is absent (e.g. a
      // page whose JSON was hand-built rather than produced by toJSON) -
      // this app has no per-canvas background color to preserve, so it's
      // always meant to be white regardless of what the JSON did or didn't
      // specify.
      canvas.backgroundColor = '#ffffff'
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
    isCropping: false,
    zoom: 1,
    zoomOverride: null,
    isPageLocked: false,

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
      snapLockX = null
      snapLockY = null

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

    // Manually pins the zoom (slider, +/-, or trackpad pinch). Canvas.tsx's
    // resize effect stops recomputing fit-to-container while this is set.
    setZoom: (scale) => {
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale))
      set({ zoom: clamped, zoomOverride: clamped })
    },
    zoomIn: () => {
      get().setZoom(get().zoom * ZOOM_STEP_MULTIPLIER)
    },
    zoomOut: () => {
      get().setZoom(get().zoom / ZOOM_STEP_MULTIPLIER)
    },
    zoomToFit: () => {
      set({ zoomOverride: null })
    },
    // Canvas.tsx calls this to report the scale it just computed while
    // auto-fitting, so the zoom % display stays accurate in auto mode
    // without that recompute being mistaken for a manual override.
    reportFitZoom: (scale) => {
      set({ zoom: scale })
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

      // Stacked as separate objects (not a Group) so each line stays
      // independently double-click editable afterwards - Fabric can't enter
      // edit mode on a Textbox nested inside a Group without ungrouping
      // first. They're positioned relative to a shared center and dropped in
      // as one multi-selection so the insert still reads as a single block.
      const heights = boxes.map((box) => box.height || box.fontSize * 1.16)
      const totalHeight = heights.reduce((sum, h) => sum + h, 0)
      const vpCenter = canvas.getVpCenter()
      let cursorTop = vpCenter.y - totalHeight / 2
      boxes.forEach((box, index) => {
        box.set({ left: vpCenter.x, top: cursorTop + heights[index] / 2, originX: 'center', originY: 'center' })
        cursorTop += heights[index]
        assignId(box)
      })

      withHistoryBatch(canvas, () => {
        boxes.forEach((box) => canvas.add(box))
      })

      canvas.setActiveObject(
        boxes.length === 1 ? boxes[0] : new ActiveSelection(boxes, { canvas })
      )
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
      const table = buildTableGroup(rows, cols, cellWidth, cellHeight)

      canvas.viewportCenterObject(table)
      canvas.add(table)
      canvas.setActiveObject(table)
      canvas.requestRenderAll()
    },

    addTableRow: () => {
      const canvas = get().canvas
      const active = canvas?.getActiveObject()
      if (!canvas || !active || getElementKind(active) !== 'table') return
      const meta = getTableMeta(active)
      if (!meta) return

      const nextTable = rebuildTable(canvas, active as Group, meta.rows + 1, meta.cols)
      if (!nextTable) return
      canvas.setActiveObject(nextTable)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    removeTableRow: () => {
      const canvas = get().canvas
      const active = canvas?.getActiveObject()
      if (!canvas || !active || getElementKind(active) !== 'table') return
      const meta = getTableMeta(active)
      if (!meta || meta.rows <= TABLE_MIN_ROWS) return

      const nextTable = rebuildTable(canvas, active as Group, meta.rows - 1, meta.cols)
      if (!nextTable) return
      canvas.setActiveObject(nextTable)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    addTableColumn: () => {
      const canvas = get().canvas
      const active = canvas?.getActiveObject()
      if (!canvas || !active || getElementKind(active) !== 'table') return
      const meta = getTableMeta(active)
      if (!meta) return

      const nextTable = rebuildTable(canvas, active as Group, meta.rows, meta.cols + 1)
      if (!nextTable) return
      canvas.setActiveObject(nextTable)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
    },

    removeTableColumn: () => {
      const canvas = get().canvas
      const active = canvas?.getActiveObject()
      if (!canvas || !active || getElementKind(active) !== 'table') return
      const meta = getTableMeta(active)
      if (!meta || meta.cols <= TABLE_MIN_COLS) return

      const nextTable = rebuildTable(canvas, active as Group, meta.rows, meta.cols - 1)
      if (!nextTable) return
      canvas.setActiveObject(nextTable)
      canvas.requestRenderAll()
      pushHistory(canvas)
      refreshLayers(canvas)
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
        // See the identical assignment in restore() above: a page JSON
        // without a `background` field (e.g. a hand-built blank page) makes
        // loadFromJSON clear backgroundColor to undefined instead of
        // leaving it white.
        canvas.backgroundColor = '#ffffff'
        for (const obj of canvas.getObjects()) {
          if (!getObjectId(obj)) assignId(obj)
        }
        canvas.requestRenderAll()
      } finally {
        isRestoring = false
      }

      undoStack = [JSON.stringify(canvas.toJSON())]
      redoStack = []

      const locked = data.locked ?? false
      for (const obj of canvas.getObjects()) {
        obj.set({ selectable: !locked, evented: !locked, lockMovementX: locked, lockMovementY: locked })
      }
      canvas.selection = !locked
      canvas.discardActiveObject()

      set({
        canUndo: false,
        canRedo: false,
        selected: null,
        selectedLayerId: null,
        guides: [],
        isPageLocked: locked,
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

    beginImageCrop: () => {
      const canvas = get().canvas
      const activeObject = canvas?.getActiveObject()
      if (!canvas || !activeObject || activeObject.type !== 'image' || cropSession) return

      const image = activeObject as FabricImage
      const rect = new Rect({
        left: image.left,
        top: image.top,
        width: image.width,
        height: image.height,
        scaleX: image.scaleX,
        scaleY: image.scaleY,
        angle: image.angle,
        originX: image.originX,
        originY: image.originY,
        fill: 'rgba(0,0,0,0.01)',
        stroke: '#FFFFFF',
        strokeWidth: 2,
        strokeDashArray: [6, 4],
        cornerColor: '#FFFFFF',
        cornerStrokeColor: '#4F46E5',
        transparentCorners: false,
      })
      rect.set('elementKind', 'crop-overlay')
      assignId(rect)

      image.set({ selectable: false, evented: false })

      isBatchingHistory = true
      canvas.add(rect)
      isBatchingHistory = false

      canvas.setActiveObject(rect)
      canvas.requestRenderAll()

      const handleClear = () => get().cancelImageCrop()
      canvas.on('selection:cleared', handleClear)
      const detach = () => canvas.off('selection:cleared', handleClear)

      cropSession = { image, rect, detach }
      set({ isCropping: true })
    },

    applyImageCrop: () => {
      const canvas = get().canvas
      if (!canvas || !cropSession) return
      const { image, rect, detach } = cropSession
      detach()

      const result = computeCropFromRect(image, rect)

      withHistoryBatch(canvas, () => {
        canvas.remove(rect)
        image.set({
          cropX: result.cropX,
          cropY: result.cropY,
          width: result.width,
          height: result.height,
          selectable: true,
          evented: true,
        })
        image.setPositionByOrigin(result.center, 'center', 'center')
        image.setCoords()
        canvas.setActiveObject(image)
      })

      canvas.requestRenderAll()
      cropSession = null
      set({ isCropping: false })
    },

    cancelImageCrop: () => {
      const canvas = get().canvas
      if (!canvas || !cropSession) return
      const { image, rect, detach } = cropSession
      detach()

      isBatchingHistory = true
      canvas.remove(rect)
      isBatchingHistory = false

      image.set({ selectable: true, evented: true })
      canvas.discardActiveObject()
      canvas.requestRenderAll()

      cropSession = null
      set({ isCropping: false })
    },
  }
})
