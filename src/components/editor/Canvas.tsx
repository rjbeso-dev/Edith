'use client'

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { Canvas as FabricCanvas } from 'fabric'
import { useEditorStore, PLACED_GUIDE_COLOR } from '@/lib/store/editorStore'
import { useDesignStore } from '@/lib/store/designStore'
import { useEditorKeyboardShortcuts } from '@/lib/hooks/useEditorKeyboardShortcuts'
import { RulerTicks, RULER_SIZE, type RulerViewport } from '@/components/editor/RulerTicks'

const FIT_PADDING = 0.92
const GUIDE_HIT_PX = 6

type GuideDrag =
  | { mode: 'create'; orientation: 'horizontal' | 'vertical' }
  | { mode: 'move'; orientation: 'horizontal' | 'vertical'; guideId: string }

type PreviewLine = { orientation: 'horizontal' | 'vertical'; pos: number } | null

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
  const zoomOverride = useEditorStore((state) => state.zoomOverride)
  const [viewport, setViewport] = useState<RulerViewport>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    containerWidth: 0,
    containerHeight: 0,
  })
  const [previewLine, setPreviewLine] = useState<PreviewLine>(null)

  // Reads the canvas's actual on-screen position/size directly instead of
  // deriving it from container size and centering math, so the ruler stays
  // correct whether the canvas is centered (fits the container) or has been
  // scrolled/panned after zooming in past the container's bounds.
  const measureViewport = useCallback((scale: number) => {
    const container = containerRef.current
    const canvasEl = canvasElRef.current
    if (!container || !canvasEl) return
    const containerRect = container.getBoundingClientRect()
    const canvasRect = canvasEl.getBoundingClientRect()
    setViewport({
      scale,
      offsetX: canvasRect.left - containerRect.left,
      offsetY: canvasRect.top - containerRect.top,
      containerWidth: container.clientWidth,
      containerHeight: container.clientHeight,
    })
  }, [])

  // Auto-fits to the container unless a manual zoom (slider, +/-, or
  // trackpad pinch) is active, in which case that exact scale is used
  // instead - even if the result overflows the container, relying on
  // native scrolling (see the containerRef element's overflow-auto) to pan.
  const applyZoom = useCallback((width: number, height: number) => {
    const container = containerRef.current
    const fabricCanvas = fabricCanvasRef.current
    if (!container || !fabricCanvas) return

    const availableWidth = container.clientWidth * FIT_PADDING
    const availableHeight = container.clientHeight * FIT_PADDING
    if (availableWidth <= 0 || availableHeight <= 0) return

    const fitScale = Math.min(availableWidth / width, availableHeight / height)
    const { zoomOverride } = useEditorStore.getState()
    const scale = zoomOverride ?? fitScale

    fabricCanvas.setDimensions({
      width: width * scale,
      height: height * scale,
    })
    fabricCanvas.setZoom(scale)
    fabricCanvas.requestRenderAll()

    useEditorStore.getState().reportFitZoom(scale)
    measureViewport(scale)
  }, [measureViewport])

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

    // This effect creates a fresh, empty canvas every time it mounts - on
    // first app load that happens to match designStore's own fresh blank
    // page, but remounting after continuous-scroll mode (which independently
    // owns its own live canvases) leaves this new one empty while
    // designStore.pages already holds real content. Reload the currently
    // active page explicitly so returning to single-page mode doesn't blank
    // out whatever was on screen a moment ago.
    //
    // Deferred one tick, checking fabricCanvasRef is still this instance,
    // because React StrictMode's dev-only mount->cleanup->mount double
    //-invoke disposes this canvas synchronously before loadFromJSON (async)
    // resolves - without the check, that leftover call hits Fabric internals
    // on an already-disposed canvas (undefined context).
    const reloadTimer = setTimeout(() => {
      if (fabricCanvasRef.current !== fabricCanvas) return
      const { pages, activePageIndex } = useDesignStore.getState()
      const activePage = pages[activePageIndex]
      if (activePage) {
        void useEditorStore.getState().loadDesign({
          canvasJSON: activePage.canvasJSON,
          canvasSize: activePage.canvasSize,
          locked: activePage.locked,
        })
      }
    }, 0)

    const handleResize = () => {
      const size = useEditorStore.getState().canvasSize
      applyZoom(size.width, size.height)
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

    // Trackpad pinch gestures (and ctrl+wheel on a mouse) arrive as wheel
    // events with ctrlKey set - that's the browser's own signal for "this is
    // a zoom gesture, not a scroll," so a plain two-finger scroll is left
    // alone to pan the now-scrollable container natively.
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()

      const canvasEl = canvasElRef.current
      if (!canvasEl) return

      const store = useEditorStore.getState()
      const oldScale = store.zoom
      const rectBefore = canvasEl.getBoundingClientRect()
      const anchorX = (e.clientX - rectBefore.left) / oldScale
      const anchorY = (e.clientY - rectBefore.top) / oldScale

      store.setZoom(oldScale * Math.exp(-e.deltaY * 0.01))
      const nextScale = useEditorStore.getState().zoom
      const size = useEditorStore.getState().canvasSize
      applyZoom(size.width, size.height)

      // Keep the point under the cursor fixed on screen: measure where it
      // landed after the resize, then scroll by the difference.
      const rectAfter = canvasEl.getBoundingClientRect()
      containerEl.scrollLeft += rectAfter.left + anchorX * nextScale - e.clientX
      containerEl.scrollTop += rectAfter.top + anchorY * nextScale - e.clientY
    }
    containerEl.addEventListener('wheel', handleWheel, { passive: false })

    const handleScroll = () => measureViewport(useEditorStore.getState().zoom)
    containerEl.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      clearTimeout(reloadTimer)
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handleDragMove)
      window.removeEventListener('mouseup', handleDragEnd)
      containerEl.removeEventListener('mousedown', handleCanvasAreaMouseDown, true)
      containerEl.removeEventListener('wheel', handleWheel)
      containerEl.removeEventListener('scroll', handleScroll)
      dragStartRef.current = null
      setCanvas(null)
      fabricCanvasRef.current = null
      fabricCanvas.dispose()
    }
  }, [setCanvas, applyZoom, measureViewport])

  useEffect(() => {
    if (!fabricCanvasRef.current) return
    applyZoom(canvasSize.width, canvasSize.height)
  }, [canvasSize, zoomOverride, applyZoom])

  useEditorKeyboardShortcuts()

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
          className="shrink-0 border-b border-r border-hairline bg-white"
          style={{ width: RULER_SIZE, height: RULER_SIZE }}
        />
        <div
          ref={hRulerRef}
          onMouseDown={handleHorizontalRulerMouseDown}
          className="relative flex-1 overflow-hidden border-b border-hairline bg-white cursor-ns-resize"
        >
          <RulerTicks orientation="horizontal" viewport={viewport} />
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div
          ref={vRulerRef}
          onMouseDown={handleVerticalRulerMouseDown}
          className="relative shrink-0 overflow-hidden border-r border-hairline bg-white cursor-ew-resize"
          style={{ width: RULER_SIZE }}
        >
          <RulerTicks orientation="vertical" viewport={viewport} />
        </div>
        <div
          ref={containerRef}
          className="hide-scrollbar flex-1 h-full flex items-center justify-center overflow-auto workspace-bg relative"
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
