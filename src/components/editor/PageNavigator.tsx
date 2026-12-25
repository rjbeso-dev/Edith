"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Copy, Eye, EyeOff, Grid2x2, Lock, PanelBottomClose, PanelBottomOpen, Plus, Trash2, Unlock, Wand2 } from "lucide-react";
import { useDesignStore } from "@/lib/store/designStore";
import type { PageTransitionType } from "@/lib/storage/designsRepo";
import GridView from "@/components/editor/GridView";
import ZoomControls from "@/components/editor/ZoomControls";

const THUMB_HEIGHT = 34;
const THUMB_MAX_WIDTH = 52;

const TRANSITION_OPTIONS: { value: PageTransitionType; label: string }[] = [
  { value: "none", label: "None" },
  { value: "fade", label: "Fade" },
  { value: "slide-left", label: "Slide left" },
  { value: "slide-up", label: "Slide up" },
];

// Renders through a portal, positioned via a measured fixed rect, so the
// popover escapes PageNavigator's horizontally-scrolling strip instead of
// being clipped by it (an `overflow-x` container also computes `overflow-y`
// as non-visible, which would otherwise cut the popover off).
function TransitionPicker({ index, transition }: { index: number; transition: PageTransitionType }) {
  const setPageTransition = useDesignStore((state) => state.setPageTransition);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; bottom: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        popoverRef.current && !popoverRef.current.contains(target) &&
        buttonRef.current && !buttonRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function handleToggle() {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setCoords({ left: rect.left, bottom: window.innerHeight - rect.top + 6 });
    }
    setOpen((o) => !o);
  }

  const currentLabel = TRANSITION_OPTIONS.find((o) => o.value === transition)?.label ?? "None";
  const isActive = transition !== "none";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggle();
        }}
        title={`Transition: ${currentLabel}`}
        aria-label="Page transition"
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-subtle hover:text-ink ${
          isActive ? "text-brand" : "text-ink-3"
        }`}
      >
        <Wand2 className="h-2.5 w-2.5" />
      </button>
      {open && coords &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: "fixed", left: coords.left, bottom: coords.bottom }}
            className="z-50 w-40 rounded-xl border border-hairline bg-white p-1 shadow-lg"
          >
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-ink-3">
              Transition
            </div>
            {TRANSITION_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPageTransition(index, option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
                  transition === option.value
                    ? "bg-brand-tint text-brand"
                    : "text-ink hover:bg-subtle hover:text-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}

export default function PageNavigator({
  showThumbnails,
  onToggleThumbnails,
}: {
  showThumbnails: boolean;
  onToggleThumbnails: () => void;
}) {
  const pages = useDesignStore((state) => state.pages);
  const activePageIndex = useDesignStore((state) => state.activePageIndex);
  const switchToPage = useDesignStore((state) => state.switchToPage);
  const addPage = useDesignStore((state) => state.addPage);
  const duplicatePage = useDesignStore((state) => state.duplicatePage);
  const removePage = useDesignStore((state) => state.removePage);
  const reorderPage = useDesignStore((state) => state.reorderPage);
  const togglePageHidden = useDesignStore((state) => state.togglePageHidden);
  const togglePageLocked = useDesignStore((state) => state.togglePageLocked);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [gridViewOpen, setGridViewOpen] = useState(false);

  function handleDrop(targetIndex: number) {
    if (dragIndex === null) return;
    reorderPage(dragIndex, targetIndex);
    setDragIndex(null);
    setDropIndex(null);
  }

  return (
    <div className="flex h-14 shrink-0 items-center border-t border-hairline bg-surface px-2">
      {showThumbnails && (
      <div className="flex flex-1 items-center gap-1.5 overflow-x-auto overflow-y-hidden px-3 py-1">
        {pages.map((page, index) => {
          const isActive = index === activePageIndex;
          const isDropTarget = dropIndex === index && dragIndex !== index;
          const aspectRatio = page.canvasSize.width / page.canvasSize.height;
          const thumbWidth = Math.min(THUMB_MAX_WIDTH, THUMB_HEIGHT * aspectRatio);

          return (
            <div
              key={page.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                e.preventDefault();
                setDropIndex(index);
              }}
              onDragLeave={() => {
                setDropIndex((current) => (current === index ? null : current));
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(index);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDropIndex(null);
              }}
              className={`group flex shrink-0 flex-col items-center gap-0.5 rounded-lg border p-1 transition-colors ${
                isActive ? "border-brand-line bg-brand-tint" : "border-transparent hover:bg-subtle"
              } ${isDropTarget ? "border-l-2 border-l-brand" : ""}`}
            >
              <button
                type="button"
                onClick={() => switchToPage(index)}
                title={`Page ${index + 1}`}
                aria-label={`Switch to page ${index + 1}`}
                className={`relative flex items-center justify-center rounded-md border border-hairline bg-white shadow-sm ${
                  page.hidden ? "opacity-40" : ""
                }`}
                style={{ width: thumbWidth, height: THUMB_HEIGHT }}
              >
                <span className="text-[9px] font-medium text-ink-3">{index + 1}</span>
                {page.locked && (
                  <span className="absolute -right-1 -top-1 flex h-3 w-3 items-center justify-center rounded-full bg-ink-2 text-white">
                    <Lock className="h-1.5 w-1.5" />
                  </span>
                )}
              </button>

              <div
                className={`flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${
                  isActive ? "opacity-100" : ""
                }`}
              >
                {index > 0 && <TransitionPicker index={index} transition={page.transition ?? "none"} />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePageHidden(index);
                  }}
                  title={page.hidden ? "Show page" : "Hide page"}
                  aria-label={page.hidden ? "Show page" : "Hide page"}
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-subtle hover:text-ink ${
                    page.hidden ? "text-brand" : "text-ink-3"
                  }`}
                >
                  {page.hidden ? <EyeOff className="h-2.5 w-2.5" /> : <Eye className="h-2.5 w-2.5" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePageLocked(index);
                  }}
                  title={page.locked ? "Unlock page" : "Lock page"}
                  aria-label={page.locked ? "Unlock page" : "Lock page"}
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-subtle hover:text-ink ${
                    page.locked ? "text-brand" : "text-ink-3"
                  }`}
                >
                  {page.locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicatePage(index);
                  }}
                  title="Duplicate page"
                  aria-label="Duplicate page"
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-subtle hover:text-ink"
                >
                  <Copy className="h-2.5 w-2.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removePage(index);
                  }}
                  disabled={pages.length === 1 || page.locked}
                  title="Delete page"
                  aria-label="Delete page"
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-red-50 hover:text-red-600 disabled:pointer-events-none disabled:opacity-30"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={addPage}
          title="Add page"
          aria-label="Add page"
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-hairline text-ink-2 transition-colors hover:border-ink-4 hover:bg-subtle hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      )}

      {!showThumbnails && <div className="flex-1" />}

      <button
        type="button"
        onClick={onToggleThumbnails}
        title={showThumbnails ? "Hide page thumbnails" : "Show page thumbnails"}
        aria-label={showThumbnails ? "Hide page thumbnails" : "Show page thumbnails"}
        className="btn-icon ml-1 shrink-0"
      >
        {showThumbnails ? <PanelBottomClose className="h-4 w-4" /> : <PanelBottomOpen className="h-4 w-4" />}
      </button>

      <button
        type="button"
        onClick={() => setGridViewOpen(true)}
        title="Grid view"
        aria-label="Grid view"
        className="btn-icon ml-1 shrink-0"
      >
        <Grid2x2 className="h-4 w-4" />
      </button>

      <ZoomControls />

      {gridViewOpen && <GridView onClose={() => setGridViewOpen(false)} />}
    </div>
  );
}
