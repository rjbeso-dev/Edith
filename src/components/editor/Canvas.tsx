'use client'

import { useCallback, useEffect, useRef } from 'react'
import { Canvas as FabricCanvas } from 'fabric'
import { useEditorStore } from '@/lib/store/editorStore'

const FIT_PADDING = 0.92

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasElRef = useRef<HTMLCanvasElement>(null)
  const fabricCanvasRef = useRef<FabricCanvas | null>(null)
  const setCanvas = useEditorStore((state) => state.setCanvas)
  const canvasSize = useEditorStore((state) => state.canvasSize)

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

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleResize)
      setCanvas(null)
      fabricCanvasRef.current = null
      fabricCanvas.dispose()
    }
  }, [setCanvas, fitToContainer])

  useEffect(() => {
    if (!fabricCanvasRef.current) return
    fitToContainer(canvasSize.width, canvasSize.height)
  }, [canvasSize, fitToContainer])

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center overflow-hidden bg-neutral-100 dark:bg-neutral-900"
    >
      <canvas ref={canvasElRef} />
    </div>
  )
}
