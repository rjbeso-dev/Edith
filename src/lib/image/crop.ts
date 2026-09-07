import { Circle, Rect, Triangle, type FabricImage, type FabricObject } from 'fabric'
import { useEditorStore } from '@/lib/store/editorStore'

export type ImageClipShape = 'none' | 'circle' | 'rounded-rect' | 'triangle'

function buildClipShape(shape: ImageClipShape, width: number, height: number): FabricObject | undefined {
  const shared = {
    originX: 'center' as const,
    originY: 'center' as const,
    absolutePositioned: false,
  }

  switch (shape) {
    case 'circle':
      return new Circle({
        ...shared,
        radius: Math.min(width, height) / 2,
      })
    case 'rounded-rect': {
      const cornerRadius = Math.min(width, height) * 0.15
      return new Rect({
        ...shared,
        width,
        height,
        rx: cornerRadius,
        ry: cornerRadius,
      })
    }
    case 'triangle':
      return new Triangle({
        ...shared,
        width,
        height,
      })
    case 'none':
    default:
      return undefined
  }
}

export function getImageClipShape(image: FabricImage): ImageClipShape {
  const clipType = image.clipPath?.type
  if (clipType === 'circle') return 'circle'
  if (clipType === 'rect') return 'rounded-rect'
  if (clipType === 'triangle') return 'triangle'
  return 'none'
}

export async function setImageClipShape(shape: ImageClipShape): Promise<void> {
  const store = useEditorStore.getState()
  const canvas = store.canvas
  if (!canvas) return

  const activeObject = canvas.getActiveObject()
  if (!activeObject || activeObject.type !== 'image') return

  const image = activeObject as FabricImage

  await store.commitImageEdit(() => {
    const clipPath = buildClipShape(shape, image.width, image.height)
    image.set('clipPath', clipPath)
  })
}
