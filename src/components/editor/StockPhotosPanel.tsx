"use client";

import { useEffect, useState } from "react";
import { ExternalLink, ImageOff, Loader2, Search, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import {
  isUnsplashConfigured,
  searchStockPhotos,
  type UnsplashPhoto,
} from "@/lib/stock/unsplash";

export default function StockPhotosPanel({
  onClose,
  initialQuery,
}: {
  onClose: () => void;
  initialQuery?: string;
}) {
  const configured = isUnsplashConfigured();

  const [query, setQuery] = useState(initialQuery ?? "");
  const [photos, setPhotos] = useState<UnsplashPhoto[]>([]);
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
      const results = await searchStockPhotos(term);
      setPhotos(results);
    } catch {
      setError("Search failed. Please try again.");
      setPhotos([]);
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

  async function handleAddPhoto(photo: UnsplashPhoto) {
    setAddingId(photo.id);
    try {
      // With a frame selected the picture fills the frame, as in Canva;
      // otherwise it drops onto the canvas as a free image.
      const filled = await useEditorStore.getState().fillSelectedFrame(photo.regularUrl);
      if (!filled) await useEditorStore.getState().addImage(photo.regularUrl);
      onClose();
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div className="flex h-full w-80 shrink-0 flex-col overflow-hidden border-r border-hairline bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
        <h2 className="text-sm font-semibold text-ink">Stock photos</h2>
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
              <ImageOff className="h-6 w-6" />
            </div>
            <p className="max-w-sm text-sm text-ink-2">
              Stock photos need an Unsplash API key. Get a free one from{" "}
              <a
                href="https://unsplash.com/developers"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-brand hover:underline"
              >
                unsplash.com/developers
              </a>{" "}
              and add it as <code className="rounded bg-subtle px-1 py-0.5 text-xs">NEXT_PUBLIC_UNSPLASH_ACCESS_KEY</code> in{" "}
              <code className="rounded bg-subtle px-1 py-0.5 text-xs">.env.local</code> to enable this.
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
                    placeholder="Search free photos..."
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
              ) : photos.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {photos.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => handleAddPhoto(photo)}
                      disabled={addingId !== null}
                      title={photo.description}
                      className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-hairline bg-subtle transition-all hover:border-brand hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.thumbUrl}
                        alt={photo.description}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                      {addingId === photo.id && (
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
                    <ImageOff className="h-6 w-6" />
                  </div>
                  <p className="text-sm text-ink-2">No photos found. Try a different search.</p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-ink-2">
                    <Search className="h-6 w-6" />
                  </div>
                  <p className="text-sm text-ink-2">Search for free stock photos to add to your design.</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end border-t border-hairline px-5 py-3">
              <a
                href="https://unsplash.com"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-xs text-ink-3 hover:text-ink"
              >
                Photos from Unsplash
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
        </>
      )}
    </div>
  );
}
