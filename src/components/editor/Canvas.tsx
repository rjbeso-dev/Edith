'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { Canvas as FabricCanvas } from 'fabric'
import { useEditorStore, PLACED_GUIDE_COLOR } from '@/lib/store/editorStore'

const FIT_PADDING = 0.92
const RULER_SIZE = 22
const GUIDE_HIT_PX = 6
const MIN_LABEL_SPACING_PX = 50
const NICE_STEPS = [5, 10, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]

interface RulerViewport {
  scale: number
  offsetX: number
  offsetY: number
  containerWidth: number
  containerHeight: number
}

type GuideDrag =
  | { mode: 'create'; orientation: 'horizontal' | 'vertical' }
  | { mode: 'move'; orientation: 'horizontal' | 'vertical'; guideId: string }

type PreviewLine = { orientation: 'horizontal' | 'vertical'; pos: number } | null

function pickInterval(scale: number): number {
  for (const step of NICE_STEPS) {
    if (step * scale >= MIN_LABEL_SPACING_PX) return step
  }
  return NICE_STEPS[NICE_STEPS.length - 1]
}

function buildTicks(min: number, max: number, interval: number): number[] {
  if (interval <= 0 || max < min) return []
  const start = Math.ceil(min / interval) * interval
  const ticks: number[] = []
  for (let v = start; v <= max; v += interval) {
    ticks.push(v)
  }
  return ticks
}

function RulerTicks({
  orientation,
  viewport,
  designSize,
}: {
  orientation: 'horizontal' | 'vertical'
  viewport: RulerViewport
  designSize: number
}) {
  const { scale } = viewport
  const offset = orientation === 'horizontal' ? viewport.offsetX : viewport.offsetY
  const length = orientation === 'horizontal' ? viewport.containerWidth : viewport.containerHeight

  if (scale <= 0 || length <= 0) return null

  const interval = pickInterval(scale)
  const minorStep = interval / 5
  const minDesign = (0 - offset) / scale
  const maxDesign = (length - offset) / scale
  const majorTicks = buildTicks(minDesign, maxDesign, interval)
  const minorTicks =
    minorStep * scale >= 8
      ? buildTicks(minDesign, maxDesign, minorStep).filter((v) => v % interval !== 0)
      : []

  return (
    <>
      <div
        className="absolute bg-violet-50"
        style={
          orientation === 'horizontal'
            ? { left: offset, width: designSize * scale, top: 0, bottom: 0 }
            : { top: offset, height: designSize * scale, left: 0, right: 0 }
        }
      />
      {minorTicks.map((value) => {
        const pos = offset + value * scale
        return (
          <div
            key={`minor-${value}`}
            className="absolute bg-gray-300"
            style={
              orientation === 'horizontal'
                ? { left: pos, width: 1, bottom: 0, height: 6 }
                : { top: pos, height: 1, right: 0, width: 6 }
            }
          />
        )
      })}
      {majorTicks.map((value) => {
        const pos = offset + value * scale
        return (
          <div
            key={`major-${value}`}
            className="absolute bg-gray-400"
            style={
              orientation === 'horizontal'
                ? { left: pos, width: 1, top: 0, bottom: 0 }
                : { top: pos, height: 1, left: 0, right: 0 }
            }
          >
            <span
              className="absolute select-none whitespace-nowrap text-[9px] leading-none text-gray-500"
              style={
                orientation === 'horizontal'
                  ? { left: 3, top: 2 }
                  : {
                      left: 2,
                      top: 3,
                      transform: 'rotate(-90deg)',
                      transformOrigin: 'left top',
                    }
              }
            >
              {value}
            </span>
          </div>
        )
      })}
    </>
  )
}

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasElRef = useRef<HTMLCanvasElement>(null)
  const fabricCanvasRef = useRef<FabricCanvas | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const hRulerRef = useRef<HTMLDivElement>(null)
  const vRulerRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<GuideDrag | null>(null)
  const dragStartRef = useRef<((drag: GuideDrag, e: MouseEvent) => void) | null>(null)
  const setCanvas = useEditorStore((state) => state.setCanvas)
  const canvasSize = useEditorStore((state) => state.canvasSize)
  const [viewport, setViewport] = useState<RulerViewport>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    containerWidth: 0,
    containerHeight: 0,
  })
  const [previewLine, setPreviewLine] = useState<PreviewLine>(null)

  const fitToContainer = useCallback((width: number, height: number) => {
    const container = containerRef.current
    const fabricCanvas = fabricCanvasRef.current
    if (!container || !fabricCanvas) return

    const availableWidth = container.clientWidth * FIT_PADDING
    const availableHeight = container.clientHeight * FIT_PADDING
    if (availableWidth <= 0 || availableHeight <= 0) return

    const scale = Math.min(availableWidth / width, availableHeight / height)

    fabricCanvas.setDimensions({
      width: width * scale,
      height: height * scale,
    })
    fabricCanvas.setZoom(scale)
    fabricCanvas.requestRenderAll()

    setViewport({
      scale,
      offsetX: (container.clientWidth - width * scale) / 2,
      offsetY: (container.clientHeight - height * scale) / 2,
      containerWidth: container.clientWidth,
      containerHeight: container.clientHeight,
    })
  }, [])

  useEffect(() => {
    if (!canvasElRef.current || !containerRef.current) return

    const { width, height } = useEditorStore.getState().canvasSize
    const fabricCanvas = new FabricCanvas(canvasElRef.current, {
      width,
      height,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
    })

    fabricCanvasRef.current = fabricCanvas
    setCanvas(fabricCanvas)

    const handleResize = () => {
      const size = useEditorStore.getState().canvasSize
      fitToContainer(size.width, size.height)
    }

    handleResize()

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(containerRef.current)
    window.addEventListener('resize', handleResize)

    const getWrapperPoint = (e: MouseEvent) => {
      const wrapper = wrapperRef.current
      if (!wrapper) return { x: 0, y: 0 }
      const rect = wrapper.getBoundingClientRect()
      return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }

    const handleDragMove = (e: MouseEvent) => {
      const drag = dragRef.current
      if (!drag) return

      if (drag.mode === 'create') {
        const point = getWrapperPoint(e)
        setPreviewLine({
          orientation: drag.orientation,
          pos: drag.orientation === 'horizontal' ? point.y : point.x,
        })
      } else {
        const scenePoint = fabricCanvas.getScenePoint(e)
        const position = drag.orientation === 'horizontal' ? scenePoint.y : scenePoint.x
        useEditorStore.getState().updateGuidePosition(drag.guideId, position)
      }
    }

    const handleDragEnd = (e: MouseEvent) => {
      const drag = dragRef.current
      dragRef.current = null
      setPreviewLine(null)
      window.removeEventListener('mousemove', handleDragMove)
      window.removeEventListener('mouseup', handleDragEnd)
      if (!drag) return

      const target = e.target as Node | null
      const overCanvas = !!target && !!containerRef.current?.contains(target)
      const overOriginatingRuler =
        !!target &&
        (drag.orientation === 'horizontal'
          ? !!hRulerRef.current?.contains(target)
          : !!vRulerRef.current?.contains(target))

      if (drag.mode === 'create') {
        if (!overCanvas) return
        const scenePoint = fabricCanvas.getScenePoint(e)
        const position = drag.orientation === 'horizontal' ? scenePoint.y : scenePoint.x
        useEditorStore.getState().addGuide(drag.orientation, position)
      } else if (overOriginatingRuler) {
        useEditorStore.getState().removeGuide(drag.guideId)
      }
    }

    const startDrag = (drag: GuideDrag, e: MouseEvent) => {
      dragRef.current = drag
      if (drag.mode === 'create') {
        const point = getWrapperPoint(e)
        setPreviewLine({
          orientation: drag.orientation,
          pos: drag.orientation === 'horizontal' ? point.y : point.x,
        })
      }
      window.addEventListener('mousemove', handleDragMove)
      window.addEventListener('mouseup', handleDragEnd)
    }

    dragStartRef.current = startDrag

    // Fabric registers its own mousedown handler directly on upperCanvasEl
    // inside the Canvas constructor, which runs before this effect body
    // continues - so a listener added here on that same element, even with
    // capture:true, would still fire after Fabric's (same-element listeners
    // run in registration order regardless of capture phase). Attaching to
    // the containerRef ancestor instead means the capture phase genuinely
    // runs first, so stopPropagation here can actually pre-empt Fabric's own
    // target-selection/marquee-select logic when the pointer is on a guide.
    const containerEl = containerRef.current
    const handleCanvasAreaMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      const scenePoint = fabricCanvas.getScenePoint(e)
      const zoom = fabricCanvas.getZoom() || 1
      const threshold = GUIDE_HIT_PX / zoom
      const guides = useEditorStore.getState().guides
      const hit = guides.find((guide) => {
        const guideCoord = guide.orientation === 'horizontal' ? scenePoint.y : scenePoint.x
        return Math.abs(guideCoord - guide.position) <= threshold
      })
      if (!hit) return
      e.preventDefault()
      e.stopPropagation()
      startDrag({ mode: 'move', orientation: hit.orientation, guideId: hit.id }, e)
    }

    containerEl.addEventListener('mousedown', handleCanvasAreaMouseDown, true)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handleDragMove)
      window.removeEventListener('mouseup', handleDragEnd)
      containerEl.removeEventListener('mousedown', handleCanvasAreaMouseDown, true)
      dragStartRef.current = null
      setCanvas(null)
      fabricCanvasRef.current = null
      fabricCanvas.dispose()
    }
  }, [setCanvas, fitToContainer])

  useEffect(() => {
    if (!fabricCanvasRef.current) return
    fitToContainer(canvasSize.width, canvasSize.height)
  }, [canvasSize, fitToContainer])

  useEffect(() => {
    const isTypingTarget = (canvas: FabricCanvas): boolean => {
      const active = document.activeElement
      if (active) {
        const tag = active.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA') return true
        if ((active as HTMLElement).isContentEditable) return true
      }
      // A Textbox in edit mode swallows Backspace as text deletion, not
      // object deletion - isEditing is the v7 signal for that (verified
      // against IText/ITextBehavior in node_modules/fabric).
      const activeObject = canvas.getActiveObject() as unknown as { isEditing?: boolean } | undefined
      return !!activeObject?.isEditing
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const canvas = fabricCanvasRef.current
      if (!canvas) return
      if (isTypingTarget(canvas)) return

      const store = useEditorStore.getState()
      const meta = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        store.deleteSelected()
        return
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        store.nudgeSelected(dx, dy)
        return
      }

      if (meta && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          store.redo()
        } else {
          store.undo()
        }
        return
      }

      if (meta && key === 'y') {
        e.preventDefault()
        store.redo()
        return
      }

      if (meta && key === 'c') {
        store.copySelected()
        return
      }

      if (meta && key === 'v') {
        store.pasteClipboard()
        return
      }

      if (meta && key === 'd') {
        e.preventDefault()
        store.duplicateSelected()
        return
      }

      if (meta && key === 'g') {
        e.preventDefault()
        if (e.shiftKey) {
          store.ungroupSelected()
        } else {
          store.groupSelected()
        }
        return
      }

      if (e.key === 'Escape') {
        canvas.discardActiveObject()
        canvas.requestRenderAll()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleHorizontalRulerMouseDown = (e: ReactMouseEvent) => {
    e.preventDefault()
    dragStartRef.current?.({ mode: 'create', orientation: 'horizontal' }, e.nativeEvent)
  }

  const handleVerticalRulerMouseDown = (e: ReactMouseEvent) => {
    e.preventDefault()
    dragStartRef.current?.({ mode: 'create', orientation: 'vertical' }, e.nativeEvent)
  }

  return (
    <div ref={wrapperRef} className="relative w-full h-full flex flex-col select-none">
      <div className="flex shrink-0" style={{ height: RULER_SIZE }}>
        <div
          className="shrink-0 border-b border-r border-gray-200 bg-gray-50"
          style={{ width: RULER_SIZE, height: RULER_SIZE }}
        />
        <div
          ref={hRulerRef}
          onMouseDown={handleHorizontalRulerMouseDown}
          className="relative flex-1 overflow-hidden border-b border-gray-200 bg-gray-50 cursor-ns-resize"
        >
          <RulerTicks orientation="horizontal" viewport={viewport} designSize={canvasSize.width} />
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div
          ref={vRulerRef}
          onMouseDown={handleVerticalRulerMouseDown}
          className="relative shrink-0 overflow-hidden border-r border-gray-200 bg-gray-50 cursor-ew-resize"
          style={{ width: RULER_SIZE }}
        >
          <RulerTicks orientation="vertical" viewport={viewport} designSize={canvasSize.height} />
        </div>
        <div
          ref={containerRef}
          className="flex-1 h-full flex items-center justify-center overflow-hidden workspace-bg relative"
        >
          <canvas ref={canvasElRef} />
        </div>
      </div>

      {previewLine && (
        <div
          className="absolute pointer-events-none z-20"
          style={
            previewLine.orientation === 'horizontal'
              ? {
                  left: RULER_SIZE,
                  right: 0,
                  top: previewLine.pos,
                  borderTop: `1px dashed ${PLACED_GUIDE_COLOR}`,
                }
              : {
                  top: RULER_SIZE,
                  bottom: 0,
                  left: previewLine.pos,
                  borderLeft: `1px dashed ${PLACED_GUIDE_COLOR}`,
                }
          }
        />
      )}
    </div>
  )
}
