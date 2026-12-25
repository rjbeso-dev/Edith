"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Loader2, Search, VideoOff, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import {
  isPexelsConfigured,
  searchStockVideos,
  type PexelsVideo,
} from "@/lib/stock/pexels";

function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function StockVideosPanel({
  onClose,
  initialQuery,
}: {
  onClose: () => void;
  initialQuery?: string;
}) {
  const configured = isPexelsConfigured();

  const [query, setQuery] = useState(initialQuery ?? "");
  const [videos, setVideos] = useState<PexelsVideo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  async function runSearch(term: string) {
    if (!term) return;
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const results = await searchStockVideos(term);
      setVideos(results);
    } catch {
      setError("Search failed. Please try again.");
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!configured || !initialQuery) return;
    const timer = setTimeout(() => void runSearch(initialQuery), 0);
    return () => clearTimeout(timer);
    // Only auto-run the search this component was opened with, once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    await runSearch(query.trim());
  }

  // Inserted as a static thumbnail image rather than a playable clip - this
  // app's export pipeline (PNG/PDF, Present mode) works entirely from
  // rendered snapshots, not embedded video playback.
  async function handleAddVideo(video: PexelsVideo) {
    setAddingId(video.id);
    try {
      // With a frame selected the picture fills the frame, as in Canva;
      // otherwise it drops onto the canvas as a free image.
      const filled = await useEditorStore.getState().fillSelectedFrame(video.thumbnailUrl);
      if (!filled) await useEditorStore.getState().addImage(video.thumbnailUrl);
      onClose();
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="flex h-full w-80 shrink-0 flex-col overflow-hidden border-r border-hairline bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">Stock videos</h2>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          aria-label="Close"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-subtle hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!configured ? (
        <div className="flex flex-col items-center justify-center gap-3 px-8 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-ink-2">
            <VideoOff className="h-6 w-6" />
          </div>
          <p className="max-w-sm text-sm text-ink-2">
            Stock videos need a Pexels API key. Get a free one from{" "}
            <a
              href="https://www.pexels.com/api/"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand hover:underline"
            >
              pexels.com/api
            </a>{" "}
            and add it as <code className="rounded bg-subtle px-1 py-0.5 text-xs">NEXT_PUBLIC_PEXELS_API_KEY</code> in{" "}
            <code className="rounded bg-subtle px-1 py-0.5 text-xs">.env.local</code> to enable this.
          </p>
          <p className="max-w-sm text-xs text-ink-3">
            Videos are added as a static preview image - this editor exports flattened pages, not embedded playable video.
          </p>
        </div>
      ) : (
        <>
          <div className="border-b border-hairline px-5 py-4">
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search free videos..."
                  className="w-full rounded-xl border border-hairline py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Search
              </button>
            </form>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5">
            {error && <p className="mb-3 text-xs text-red-600">{error}</p>}

            {loading ? (
              <div className="flex items-center justify-center py-16 text-sm text-ink-3">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Searching...
              </div>
            ) : videos.length > 0 ? (
              <div className="grid grid-cols-2 gap-3">
                {videos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => handleAddVideo(video)}
                    disabled={addingId !== null}
                    title={video.description}
                    className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-hairline bg-subtle transition-all hover:border-brand hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={video.thumbnailUrl}
                      alt={video.description}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                    <span className="absolute bottom-1.5 right-1.5 rounded-md bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                      {formatDuration(video.durationSeconds)}
                    </span>
                    {addingId === video.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-ink/40">
                        <Loader2 className="h-5 w-5 animate-spin text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            ) : searched ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-ink-2">
                  <VideoOff className="h-6 w-6" />
                </div>
                <p className="text-sm text-ink-2">No videos found. Try a different search.</p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-ink-2">
                  <Search className="h-6 w-6" />
                </div>
                <p className="text-sm text-ink-2">Search for free stock videos to add to your design.</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end border-t border-hairline px-5 py-3">
            <a
              href="https://www.pexels.com"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-xs text-ink-3 hover:text-ink"
            >
              Videos from Pexels
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </>
      )}
    </div>
  );
}
