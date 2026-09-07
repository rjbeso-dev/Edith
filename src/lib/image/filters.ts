import { filters as fabricFilters, type FabricImage } from 'fabric'
import { useEditorStore } from '@/lib/store/editorStore'

export interface ImageAdjustments {
  brightness: number
  contrast: number
  saturation: number
  blur: number
}

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
}

export function getImageAdjustments(image: FabricImage): ImageAdjustments {
  const adjustments = { ...DEFAULT_IMAGE_ADJUSTMENTS }

  for (const filter of image.filters ?? []) {
    const typed = filter as { type: string; brightness?: number; contrast?: number; saturation?: number; blur?: number }
    if (typed.type === 'Brightness' && typeof typed.brightness === 'number') {
      adjustments.brightness = typed.brightness
    } else if (typed.type === 'Contrast' && typeof typed.contrast === 'number') {
      adjustments.contrast = typed.contrast
    } else if (typed.type === 'Saturation' && typeof typed.saturation === 'number') {
      adjustments.saturation = typed.saturation
    } else if (typed.type === 'Blur' && typeof typed.blur === 'number') {
      adjustments.blur = typed.blur
    }
  }

  return adjustments
}

export async function applyImageAdjustments(values: ImageAdjustments): Promise<void> {
  const store = useEditorStore.getState()
  const canvas = store.canvas
  if (!canvas) return

  const activeObject = canvas.getActiveObject()
  if (!activeObject || activeObject.type !== 'image') return

  const image = activeObject as FabricImage

  await store.commitImageEdit(() => {
    const nextFilters = []

    if (values.brightness !== 0) {
      nextFilters.push(new fabricFilters.Brightness({ brightness: values.brightness }))
    }
    if (values.contrast !== 0) {
      nextFilters.push(new fabricFilters.Contrast({ contrast: values.contrast }))
    }
    if (values.saturation !== 0) {
      nextFilters.push(new fabricFilters.Saturation({ saturation: values.saturation }))
    }
    if (values.blur !== 0) {
      nextFilters.push(new fabricFilters.Blur({ blur: values.blur }))
    }

    image.filters = nextFilters
    image.applyFilters()
  })
}
