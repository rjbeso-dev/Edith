"use client";

import { useState } from "react";
import { Loader2, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";

type ExportFormat = "png-transparent" | "png-solid" | "jpg" | "pdf";

interface FormatOption {
  value: ExportFormat;
  label: string;
}

const FORMAT_OPTIONS: FormatOption[] = [
  { value: "png-transparent", label: "PNG (transparent)" },
  { value: "png-solid", label: "PNG (solid background)" },
  { value: "jpg", label: "JPG" },
  { value: "pdf", label: "PDF" },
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

  const exportPNG = useEditorStore((state) => state.exportPNG);
  const exportJPG = useEditorStore((state) => state.exportJPG);
  const exportPDF = useEditorStore((state) => state.exportPDF);
  const currentDesignName = useDesignStore((state) => state.currentDesignName);

  const baseFilename = sanitizeFilename(currentDesignName);

  async function handleExport() {
    setError(null);
    setExporting(true);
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
      } else {
        const blob = await exportPDF();
        const url = URL.createObjectURL(blob);
        downloadFromHref(url, `${baseFilename}.pdf`);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-lg bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-zinc-900">Export design</h2>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2 px-5 py-5">
          {FORMAT_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-sm transition-colors ${
                format === option.value
                  ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                  : "border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <input
                type="radio"
                name="export-format"
                value={option.value}
                checked={format === option.value}
                onChange={() => setFormat(option.value)}
                className="accent-indigo-600"
              />
              {option.label}
            </label>
          ))}

          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-indigo-300"
          >
            {exporting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {exporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
