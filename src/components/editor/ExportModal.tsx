"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";

type ExportFormat = "png-transparent" | "png-solid" | "jpg" | "pdf" | "video";

interface FormatOption {
  value: ExportFormat;
  label: string;
}

const FORMAT_OPTIONS: FormatOption[] = [
  { value: "png-transparent", label: "PNG (transparent)" },
  { value: "png-solid", label: "PNG (solid background)" },
  { value: "jpg", label: "JPG" },
  { value: "pdf", label: "PDF" },
  { value: "video", label: "Video (MP4 / WebM)" },
];

function sanitizeFilename(name: string): string {
  const trimmed = name.trim().replace(/[^a-zA-Z0-9-_ ]/g, "").trim();
  return trimmed.length > 0 ? trimmed.replace(/\s+/g, "-") : "edith-design";
}

function downloadFromHref(href: string, filename: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function ExportModal({ onClose }: { onClose: () => void }) {
  const [format, setFormat] = useState<ExportFormat>("png-transparent");
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoProgress, setVideoProgress] = useState(0);

  const exportPNG = useEditorStore((state) => state.exportPNG);
  const exportJPG = useEditorStore((state) => state.exportJPG);
  const exportAllPagesAsPDF = useDesignStore((state) => state.exportAllPagesAsPDF);
  const exportAllPagesAsVideo = useDesignStore((state) => state.exportAllPagesAsVideo);
  const currentDesignName = useDesignStore((state) => state.currentDesignName);

  const baseFilename = sanitizeFilename(currentDesignName);

  async function handleExport() {
    setError(null);
    setExporting(true);
    setVideoProgress(0);
    try {
      if (format === "png-transparent") {
        const dataUrl = await exportPNG({ transparent: true });
        downloadFromHref(dataUrl, `${baseFilename}.png`);
      } else if (format === "png-solid") {
        const dataUrl = await exportPNG({ transparent: false });
        downloadFromHref(dataUrl, `${baseFilename}.png`);
      } else if (format === "jpg") {
        const dataUrl = await exportJPG();
        downloadFromHref(dataUrl, `${baseFilename}.jpg`);
      } else if (format === "pdf") {
        const blob = await exportAllPagesAsPDF();
        const url = URL.createObjectURL(blob);
        downloadFromHref(url, `${baseFilename}.pdf`);
        URL.revokeObjectURL(url);
      } else {
        const { blob, extension } = await exportAllPagesAsVideo(setVideoProgress);
        const url = URL.createObjectURL(blob);
        downloadFromHref(url, `${baseFilename}.${extension}`);
        URL.revokeObjectURL(url);
      }
      onClose();
    } catch {
      setError("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <h2 className="text-sm font-semibold text-ink">Export design</h2>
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

        <div className="flex flex-col gap-2 px-5 py-5">
          {FORMAT_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition-colors ${
                format === option.value
                  ? "border-brand bg-brand-tint text-brand"
                  : "border-hairline text-ink hover:border-hairline"
              }`}
            >
              <input
                type="radio"
                name="export-format"
                value={option.value}
                checked={format === option.value}
                onChange={() => setFormat(option.value)}
                className="accent-brand"
              />
              {option.label}
            </label>
          ))}

          {format === "video" && (
            <p className="px-1 text-xs text-ink-3">
              Plays through every page in order using each page&apos;s transition (set from the
              page bar). Records a real .mp4 in browsers that support it, otherwise a .webm.
            </p>
          )}

          {exporting && format === "video" && (
            <div className="px-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                <div
                  className="h-full rounded-full bg-brand-tint0 transition-all"
                  style={{ width: `${Math.round(videoProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-hairline px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-hairline px-3 py-1.5 text-sm font-medium text-ink-2 transition-colors hover:bg-subtle"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {exporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
