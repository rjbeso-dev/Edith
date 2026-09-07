import type { FabricImage } from 'fabric'
import type { InferenceSession } from 'onnxruntime-web'
import { useEditorStore } from '@/lib/store/editorStore'

const MODEL_URL = '/models/u2netp.onnx'
const WASM_PATH_PREFIX = '/ort/'
const MODEL_INPUT_SIZE = 320
const IMAGENET_MEAN = [0.485, 0.456, 0.406]
const IMAGENET_STD = [0.229, 0.224, 0.225]

type Ort = typeof import('onnxruntime-web/wasm')

let ortPromise: Promise<Ort> | null = null
let sessionPromise: Promise<InferenceSession> | null = null

function loadOrt(): Promise<Ort> {
  if (!ortPromise) {
    ortPromise = import('onnxruntime-web/wasm').then((ort) => {
      ort.env.wasm.wasmPaths = WASM_PATH_PREFIX
      // No COOP/COEP headers are set on this app, so SharedArrayBuffer is
      // unavailable and ort would fall back to 1 thread anyway; pinning it
      // explicitly avoids a console warning and keeps behavior deterministic.
      ort.env.wasm.numThreads = 1
      return ort
    })
  }
  return ortPromise
}

function getSession(ort: Ort): Promise<InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ['wasm'],
    })
  }
  return sessionPromise
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = src
  })
}

function preprocess(img: HTMLImageElement): Float32Array {
  const canvas = document.createElement('canvas')
  canvas.width = MODEL_INPUT_SIZE
  canvas.height = MODEL_INPUT_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get 2D context')
  ctx.drawImage(img, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE)

  const { data } = ctx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE)
  const pixelCount = MODEL_INPUT_SIZE * MODEL_INPUT_SIZE

  // U-2-Net's own preprocessing normalizes by the image's actual peak pixel
  // value rather than a flat 255, then applies ImageNet mean/std. Matching
  // that (instead of the more common /255 shortcut) keeps output aligned
  // with the reference pipeline this exact model was exported from.
  let max = 1e-6
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > max) max = data[i]
    if (data[i + 1] > max) max = data[i + 1]
    if (data[i + 2] > max) max = data[i + 2]
  }

  const tensorData = new Float32Array(3 * pixelCount)
  for (let i = 0; i < pixelCount; i++) {
    const r = data[i * 4] / max
    const g = data[i * 4 + 1] / max
    const b = data[i * 4 + 2] / max
    tensorData[i] = (r - IMAGENET_MEAN[0]) / IMAGENET_STD[0]
    tensorData[pixelCount + i] = (g - IMAGENET_MEAN[1]) / IMAGENET_STD[1]
    tensorData[2 * pixelCount + i] = (b - IMAGENET_MEAN[2]) / IMAGENET_STD[2]
  }

  return tensorData
}

function maskToCanvas(maskData: Float32Array, size: number): HTMLCanvasElement {
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < maskData.length; i++) {
    if (maskData[i] < min) min = maskData[i]
    if (maskData[i] > max) max = maskData[i]
  }
  const range = Math.max(max - min, 1e-6)

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Failed to get 2D context')

  const imageData = ctx.createImageData(size, size)
  for (let i = 0; i < maskData.length; i++) {
    const value = Math.round(((maskData[i] - min) / range) * 255)
    imageData.data[i * 4] = value
    imageData.data[i * 4 + 1] = value
    imageData.data[i * 4 + 2] = value
    imageData.data[i * 4 + 3] = 255
  }
  ctx.putImageData(imageData, 0, 0)
  return canvas
}

async function runBackgroundRemoval(source: string): Promise<string> {
  const ort = await loadOrt()
  const [session, img] = await Promise.all([getSession(ort), loadImage(source)])

  const inputName = session.inputNames[0]
  const outputName = session.outputNames[0]

  const inputTensor = new ort.Tensor(
    'float32',
    preprocess(img),
    [1, 3, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE],
  )

  const results = await session.run({ [inputName]: inputTensor })
  const maskTensor = results[outputName]
  const maskData = maskTensor.data as Float32Array
  const maskCanvas = maskToCanvas(maskData, MODEL_INPUT_SIZE)

  const width = img.naturalWidth
  const height = img.naturalHeight

  const resizedMaskCanvas = document.createElement('canvas')
  resizedMaskCanvas.width = width
  resizedMaskCanvas.height = height
  const resizedMaskCtx = resizedMaskCanvas.getContext('2d')
  if (!resizedMaskCtx) throw new Error('Failed to get 2D context')
  resizedMaskCtx.drawImage(maskCanvas, 0, 0, width, height)
  const resizedMask = resizedMaskCtx.getImageData(0, 0, width, height).data

  const outputCanvas = document.createElement('canvas')
  outputCanvas.width = width
  outputCanvas.height = height
  const outputCtx = outputCanvas.getContext('2d')
  if (!outputCtx) throw new Error('Failed to get 2D context')
  outputCtx.drawImage(img, 0, 0, width, height)

  const outputImageData = outputCtx.getImageData(0, 0, width, height)
  for (let i = 0; i < outputImageData.data.length / 4; i++) {
    outputImageData.data[i * 4 + 3] = resizedMask[i * 4]
  }
  outputCtx.putImageData(outputImageData, 0, 0)

  return outputCanvas.toDataURL('image/png')
}

export async function removeBackgroundFromActiveImage(): Promise<void> {
  const store = useEditorStore.getState()
  const canvas = store.canvas
  if (!canvas) return

  const activeObject = canvas.getActiveObject()
  if (!activeObject || activeObject.type !== 'image') return

  const image = activeObject as FabricImage
  const source = image.getSrc()

  const dataUrl = await runBackgroundRemoval(source)

  await store.commitImageEdit(async () => {
    await image.setSrc(dataUrl)
  })
}
