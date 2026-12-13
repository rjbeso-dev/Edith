// Shared between Canvas.tsx (single-page mode, where the viewport can be
// offset/centered within a padded container) and ContinuousCanvas.tsx
// (continuous-scroll mode, one ruler pair per page, always at offset 0
// since each page's ruler track is sized exactly to its own canvas).
export const RULER_SIZE = 22
export const MIN_LABEL_SPACING_PX = 50
export const NICE_STEPS = [5, 10, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]

export interface RulerViewport {
  scale: number
  offsetX: number
  offsetY: number
  containerWidth: number
  containerHeight: number
}

export function pickInterval(scale: number): number {
  for (const step of NICE_STEPS) {
    if (step * scale >= MIN_LABEL_SPACING_PX) return step
  }
  return NICE_STEPS[NICE_STEPS.length - 1]
}

export function buildTicks(min: number, max: number, interval: number): number[] {
  if (interval <= 0 || max < min) return []
  const start = Math.ceil(min / interval) * interval
  const ticks: number[] = []
  for (let v = start; v <= max; v += interval) {
    ticks.push(v)
  }
  return ticks
}

export function RulerTicks({
  orientation,
  viewport,
}: {
  orientation: 'horizontal' | 'vertical'
  viewport: RulerViewport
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
