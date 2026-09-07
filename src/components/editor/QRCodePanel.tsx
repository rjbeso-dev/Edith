"use client";

import { useState } from "react";
import { Loader2, QrCode, X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";
import { generateQRCodeDataURL } from "@/lib/qrcode/qrcode";

export default function QRCodePanel({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setGenerating(true);
    setError(null);
    try {
      const dataUrl = await generateQRCodeDataURL(trimmed);
      setPreviewUrl(dataUrl);
    } catch {
      setError("Could not generate a QR code for that text.");
      setPreviewUrl(null);
    } finally {
      setGenerating(false);
    }
  }

  async function handleAddToCanvas() {
    if (!previewUrl) return;

    setAdding(true);
    try {
      await useEditorStore.getState().addImage(previewUrl);
      onClose();
    } finally {
      setAdding(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl shadow-violet-900/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">QR code</h2>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 px-5 py-5">
          <form onSubmit={handleGenerate} className="flex flex-col gap-2">
            <label htmlFor="qr-text" className="text-xs font-medium text-slate-600">
              URL or text
            </label>
            <div className="flex items-center gap-2">
              <input
                id="qr-text"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
              />
              <button
                type="submit"
                disabled={generating || !text.trim()}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-3 py-2 text-sm font-medium text-white shadow-md shadow-violet-500/25 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Generate
              </button>
            </div>
          </form>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="QR code preview"
                className="h-full w-full object-contain p-4"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-300">
                <QrCode className="h-10 w-10" />
                <span className="text-xs text-slate-400">Preview appears here</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAddToCanvas}
            disabled={!previewUrl || adding}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-3 py-1.5 text-sm font-medium text-white shadow-md shadow-violet-500/25 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {adding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {adding ? "Adding..." : "Add to canvas"}
          </button>
        </div>
      </div>
    </div>
  );
}
