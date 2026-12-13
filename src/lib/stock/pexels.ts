const PEXELS_API_KEY = process.env.NEXT_PUBLIC_PEXELS_API_KEY
const SEARCH_URL = 'https://api.pexels.com/videos/search'

export interface PexelsVideo {
  id: string
  description: string
  thumbnailUrl: string
  durationSeconds: number
  authorName: string
  authorProfileUrl: string
}

interface PexelsSearchResponseItem {
  id: number
  image: string
  duration: number
  user: {
    name: string
    url: string
  }
}

interface PexelsSearchResponse {
  videos: PexelsSearchResponseItem[]
}

export function isPexelsConfigured(): boolean {
  return typeof PEXELS_API_KEY === 'string' && PEXELS_API_KEY.length > 0
}

export async function searchStockVideos(query: string, page = 1): Promise<PexelsVideo[]> {
  if (!isPexelsConfigured()) {
    throw new Error('Pexels API key is not configured')
  }

  const url = new URL(SEARCH_URL)
  url.searchParams.set('query', query)
  url.searchParams.set('page', String(page))
  url.searchParams.set('per_page', '20')

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: PEXELS_API_KEY as string,
    },
  })

  if (!response.ok) {
    throw new Error(`Pexels search failed with status ${response.status}`)
  }

  const data = (await response.json()) as PexelsSearchResponse

  return data.videos.map((item) => ({
    id: String(item.id),
    description: `Video by ${item.user.name}`,
    thumbnailUrl: item.image,
    durationSeconds: item.duration,
    authorName: item.user.name,
    authorProfileUrl: item.user.url,
  }))
}
