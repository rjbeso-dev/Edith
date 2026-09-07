'use client'

import { useEffect, useRef } from 'react'
import { Canvas as FabricCanvas } from 'fabric'
import { useEditorStore } from '@/lib/store/editorStore'

const DESIGN_WIDTH = 1080
const DESIGN_HEIGHT = 1080
const FIT_PADDING = 0.92

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasElRef = useRef<HTMLCanvasElement>(null)
  const fabricCanvasRef = useRef<FabricCanvas | null>(null)
  const setCanvas = useEditorStore((state) => state.setCanvas)

  useEffect(() => {
    if (!canvasElRef.current || !containerRef.current) return

    const fabricCanvas = new FabricCanvas(canvasElRef.current, {
      width: DESIGN_WIDTH,
      height: DESIGN_HEIGHT,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
    })

    fabricCanvasRef.current = fabricCanvas
    setCanvas(fabricCanvas)

    const fitToContainer = () => {
      const container = containerRef.current
      if (!container) return

      const availableWidth = container.clientWidth * FIT_PADDING
      const availableHeight = container.clientHeight * FIT_PADDING
      if (availableWidth <= 0 || availableHeight <= 0) return

      const scale = Math.min(
        availableWidth / DESIGN_WIDTH,
        availableHeight / DESIGN_HEIGHT
      )

      fabricCanvas.setDimensions({
        width: DESIGN_WIDTH * scale,
        height: DESIGN_HEIGHT * scale,
      })
      fabricCanvas.setZoom(scale)
      fabricCanvas.requestRenderAll()
    }

    fitToContainer()

    const resizeObserver = new ResizeObserver(fitToContainer)
    resizeObserver.observe(containerRef.current)
    window.addEventListener('resize', fitToContainer)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', fitToContainer)
      setCanvas(null)
      fabricCanvasRef.current = null
      fabricCanvas.dispose()
    }
  }, [setCanvas])

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center overflow-hidden bg-neutral-100 dark:bg-neutral-900"
    >
      <canvas ref={canvasElRef} />
    </div>
  )
}
