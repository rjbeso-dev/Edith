"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { ImageOff, Loader2, Upload } from "lucide-react";
import PanelShell from "@/components/editor/PanelShell";
import { useEditorStore } from "@/lib/store/editorStore";
import { ACCEPTED_UPLOAD_TYPES, importFile } from "@/lib/storage/uploadsRepo";

const BACKGROUND_SWATCHES = [
  "#ffffff",
  "#f8f8fa",
  "#eeeef2",
  "#1a1a1f",
  "#111827",
  "#fef3c7",
  "#fde68a",
  "#fecaca",
  "#fbcfe8",
  "#ddd6fe",
  "#bfdbfe",
  "#bbf7d0",
  "#a7f3d0",
  "#fed7aa",
  "#e7e5e4",
  "#7c3aed",
  "#2563eb",
  "#0891b2",
  "#16a34a",
  "#dc2626",
];

export default function BackgroundPanel({ onClose }: { onClose: () => void }) {
  const pageBackground = useEditorStore((state) => state.pageBackground);
  const pageBackgroundImage = useEditorStore((state) => state.pageBackgroundImage);
  const setPageBackground = useEditorStore((state) => state.setPageBackground);
  const setPageBackgroundImage = useEditorStore((state) => state.setPageBackgroundImage);
  const removePageBackgroundImage = useEditorStore((state) => state.removePageBackgroundImage);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setError(null);
    try {
      // Reuse the upload library so a background picture is also available
      // later from Uploads rather than being a one-off.
      const upload = await importFile(file);
      await setPageBackgroundImage(upload.dataUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not set that background.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PanelShell title="Background" onClose={onClose}>
      <div className="flex flex-col gap-5 px-3 pb-4">
        <div>
          <div className="mb-2 text-xs font-semibold text-ink-2">Page colour</div>
          <div className="grid grid-cols-5 gap-2">
            {BACKGROUND_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setPageBackground(swatch)}
                title={swatch}
                aria-label={`Page background ${swatch}`}
                className={`h-10 w-full rounded-lg border transition-transform hover:scale-105 ${
                  pageBackground.toLowerCase() === swatch.toLowerCase()
                    ? "border-brand ring-2 ring-brand/30"
                    : "border-hairline"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-ink-2">
            Custom
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(pageBackground) ? pageBackground : "#ffffff"}
              onChange={(e) => setPageBackground(e.target.value)}
              aria-label="Custom page background"
              className="h-8 w-14 cursor-pointer rounded-lg border border-hairline bg-surface p-0.5"
            />
          </label>
        </div>

        <div>
          <div className="mb-2 text-xs font-semibold text-ink-2">Background image</div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED_UPLOAD_TYPES}
            className="hidden"
            onChange={handleFile}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="btn-outline w-full justify-center"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-ink-3" />}
            {busy ? "Applying…" : "Choose image"}
          </button>
          {pageBackgroundImage && (
            <div className="mt-2 flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pageBackgroundImage}
                alt="Current page background"
                className="h-12 w-16 rounded-lg border border-hairline object-cover"
              />
              <button
                type="button"
                onClick={removePageBackgroundImage}
                className="btn-ghost flex-1 justify-center"
              >
                <ImageOff className="h-4 w-4" />
                Remove
              </button>
            </div>
          )}
          {error && <p className="mt-2 text-[11px] leading-tight text-red-600">{error}</p>}
          <p className="mt-2 text-[11px] leading-relaxed text-ink-3">
            The image is scaled to cover the page and sits behind every layer. It applies to the page you are
            on.
          </p>
        </div>
      </div>
    </PanelShell>
  );
}
