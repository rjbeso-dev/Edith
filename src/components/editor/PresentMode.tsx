"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { useDesignStore } from "@/lib/store/designStore";
import type { PageData } from "@/lib/storage/designsRepo";

interface Slide {
  page: PageData;
  dataUrl: string;
}

export default function PresentMode({ onClose }: { onClose: () => void }) {
  const renderPageThumbnails = useDesignStore((state) => state.renderPageThumbnails);

  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [index, setIndex] = useState(0);
  const [slideVisible, setSlideVisible] = useState(true);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Adjust state during render (rather than in an effect) when the slide
  // changes: dropping opacity to 0 immediately, in the same commit as the
  // index change, so there's no flash of the old slide at full opacity.
  const [prevIndex, setPrevIndex] = useState(index);
  if (prevIndex !== index) {
    setPrevIndex(index);
    if (slideVisible) setSlideVisible(false);
  }

  useEffect(() => {
    if (slideVisible) return;
    const raf = requestAnimationFrame(() => setSlideVisible(true));
    return () => cancelAnimationFrame(raf);
  }, [slideVisible]);

  useEffect(() => {
    // See the identical fix (and its comment) in GridView - React StrictMode's
    // dev-only double-invoke would otherwise let two renderPageThumbnails()
    // calls race, both repeatedly reloading the one shared live canvas.
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      renderPageThumbnails().then((results) => {
        if (cancelled) return;
        const visible = results.filter(({ page }) => !page.hidden);
        setSlides(visible.length > 0 ? visible : results);
      });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [renderPageThumbnails]);

  useEffect(() => {
    const el = rootRef.current;
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        // Fullscreen can be denied (e.g. iframe sandboxing) - presentation
        // still works as a plain full-viewport overlay in that case.
      });
    }
    return () => {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setIndex((i) => (slides ? Math.min(i + 1, slides.length - 1) : i));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIndex((i) => Math.max(i - 1, 0));
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, slides]);

  const total = slides?.length ?? 0;
  const current = slides?.[index];

  function goNext() {
    setIndex((i) => Math.min(i + 1, total - 1));
  }
  function goPrev() {
    setIndex((i) => Math.max(i - 1, 0));
  }

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex flex-col bg-black"
      onClick={(e) => {
        // Click anywhere but the controls advances, like Canva's present mode.
        if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "IMG") goNext();
      }}
    >
      <div className="flex shrink-0 items-center justify-between px-4 py-3">
        <span className="text-xs text-white/60">
          {slides ? `${index + 1} / ${total}` : ""}
        </span>
        <button
          type="button"
          onClick={onClose}
          title="Exit presentation (Esc)"
          aria-label="Exit presentation"
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-16">
        {!slides ? (
          <Loader2 className="h-6 w-6 animate-spin text-white/50" />
        ) : current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current.page.id}
            src={current.dataUrl}
            alt={`Slide ${index + 1}`}
            className={`max-h-full max-w-full object-contain shadow-2xl transition-opacity duration-200 ${
              slideVisible ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : null}

        {slides && total > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              disabled={index === 0}
              title="Previous slide"
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:pointer-events-none disabled:opacity-20"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              disabled={index === total - 1}
              title="Next slide"
              aria-label="Next slide"
              className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:pointer-events-none disabled:opacity-20"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
