const UNSPLASH_ACCESS_KEY = process.env.NEXT_PUBLIC_UNSPLASH_ACCESS_KEY
const SEARCH_URL = 'https://api.unsplash.com/search/photos'

export interface UnsplashPhoto {
  id: string
  description: string
  thumbUrl: string
  smallUrl: string
  regularUrl: string
  authorName: string
  authorProfileUrl: string
}

interface UnsplashSearchResponseItem {
  id: string
  description: string | null
  alt_description: string | null
  urls: {
    thumb: string
    small: string
    regular: string
  }
  user: {
    name: string
    links: {
      html: string
    }
  }
}

interface UnsplashSearchResponse {
  results: UnsplashSearchResponseItem[]
}

export function isUnsplashConfigured(): boolean {
  return typeof UNSPLASH_ACCESS_KEY === 'string' && UNSPLASH_ACCESS_KEY.length > 0
}

export async function searchStockPhotos(query: string, page = 1): Promise<UnsplashPhoto[]> {
  if (!isUnsplashConfigured()) {
    throw new Error('Unsplash API key is not configured')
  }

  const url = new URL(SEARCH_URL)
  url.searchParams.set('query', query)
  url.searchParams.set('page', String(page))
  url.searchParams.set('per_page', '20')

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}`,
    },
  })

  if (!response.ok) {
    throw new Error(`Unsplash search failed with status ${response.status}`)
  }

  const data = (await response.json()) as UnsplashSearchResponse

  return data.results.map((item) => ({
    id: item.id,
    description: item.description ?? item.alt_description ?? 'Unsplash photo',
    thumbUrl: item.urls.thumb,
    smallUrl: item.urls.small,
    regularUrl: item.urls.regular,
    authorName: item.user.name,
    authorProfileUrl: item.user.links.html,
  }))
}
