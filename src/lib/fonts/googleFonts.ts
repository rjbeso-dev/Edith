export const GOOGLE_FONTS = [
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Playfair Display',
  'Inter',
  'Merriweather',
  'Oswald',
  'Raleway',
  'Nunito',
  'Work Sans',
] as const

export type GoogleFontFamily = (typeof GOOGLE_FONTS)[number]

const requestedFonts = new Set<string>()
const loadPromises = new Map<string, Promise<void>>()

function injectLinkTag(fontFamily: string) {
  if (requestedFonts.has(fontFamily)) return
  requestedFonts.add(fontFamily)

  const encodedFamily = fontFamily.replace(/ /g, '+')
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${encodedFamily}:wght@400;700&display=swap`
  document.head.appendChild(link)
}

async function waitUntilUsable(fontFamily: string) {
  injectLinkTag(fontFamily)

  await Promise.all([
    document.fonts.load(`400 16px "${fontFamily}"`),
    document.fonts.load(`700 16px "${fontFamily}"`),
  ])
  await document.fonts.ready
}

export function loadGoogleFont(fontFamily: string): Promise<void> {
  const existing = loadPromises.get(fontFamily)
  if (existing) return existing

  const promise = waitUntilUsable(fontFamily)
  loadPromises.set(fontFamily, promise)
  return promise
}
