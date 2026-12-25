"use client";

import { useEffect, useRef, useState } from "react";
import { StaticCanvas } from "fabric";
import type { PageData } from "@/lib/storage/designsRepo";
import { playEntryAnimations } from "@/lib/animation/play";

/**
 * One presentation slide, rendered as a live Fabric canvas so element
 * animations can actually play. The flattened PNG stays underneath until
 * the live canvas is ready, so the slide never shows blank while loading.
 */
export default function PresentSlide({
  page,
  fallbackDataUrl,
  visible,
}: {
  page: PageData;
  fallbackDataUrl: string;
  visible: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const el = canvasElRef.current;
    if (!host || !el) return;

    let disposed = false;
    let stopAnimations: (() => void) | null = null;
    let canvas: StaticCanvas | null = null;

    const { width: pageWidth, height: pageHeight } = page.canvasSize;

    function fit(target: StaticCanvas) {
      const box = host!.getBoundingClientRect();
      if (box.width < 1 || box.height < 1) return;
      const scale = Math.min(box.width / pageWidth, box.height / pageHeight);
      target.setDimensions({ width: pageWidth * scale, height: pageHeight * scale });
      target.setZoom(scale);
      target.renderAll();
    }

    const instance = new StaticCanvas(el, {
      width: pageWidth,
      height: pageHeight,
      renderOnAddRemove: false,
    });
    canvas = instance;

    instance
      .loadFromJSON(page.canvasJSON)
      .then(() => {
        if (disposed) return;
        fit(instance);
        setReady(true);
        stopAnimations = playEntryAnimations(instance);
      })
      .catch(() => {
        // A page that will not deserialize still presents as its PNG.
      });

    const observer = new ResizeObserver(() => {
      if (!disposed && canvas) fit(canvas);
    });
    observer.observe(host);

    return () => {
      disposed = true;
      observer.disconnect();
      stopAnimations?.();
      void instance.dispose();
    };
    // Remounting per page id is what restarts the animations on each slide.
  }, [page.id, page.canvasJSON, page.canvasSize]);

  return (
    <div
      ref={hostRef}
      className={`flex h-full w-full items-center justify-center transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {!ready && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fallbackDataUrl} alt="" className="max-h-full max-w-full object-contain shadow-2xl" />
      )}
      <canvas ref={canvasElRef} className={ready ? "shadow-2xl" : "hidden"} />
    </div>
  );
}
