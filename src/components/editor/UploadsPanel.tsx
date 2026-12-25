"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import PanelShell from "@/components/editor/PanelShell";
import { useEditorStore } from "@/lib/store/editorStore";
import {
  ACCEPTED_UPLOAD_TYPES,
  deleteUpload,
  formatBytes,
  importFile,
  listUploads,
  type StoredUpload,
} from "@/lib/storage/uploadsRepo";

export default function UploadsPanel({ onClose }: { onClose: () => void }) {
  const addImage = useEditorStore((state) => state.addImage);
  const fillSelectedFrame = useEditorStore((state) => state.fillSelectedFrame);

  const [uploads, setUploads] = useState<StoredUpload[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      setUploads(await listUploads());
    } catch {
      setError("Could not read your uploads.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Unmounting mid-read must not write state into a dead component,
    // and the setState calls stay inside the async callback.
    let cancelled = false;
    void (async () => {
      try {
        const rows = await listUploads();
        if (!cancelled) setUploads(rows);
      } catch {
        if (!cancelled) setError("Could not read your uploads.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function ingest(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    // Import every file, but let one bad file report itself without
    // aborting the rest of a multi-file drop.
    const failures: string[] = [];
    for (const file of Array.from(files)) {
      try {
        await importFile(file);
      } catch (cause) {
        failures.push(cause instanceof Error ? cause.message : `Could not add "${file.name}".`);
      }
    }
    await refresh();
    setBusy(false);
    if (failures.length > 0) setError(failures[0]);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { files } = event.target;
    event.target.value = "";
    void ingest(files);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void ingest(event.dataTransfer.files);
  }

  async function place(upload: StoredUpload) {
    setError(null);
    try {
      // With a frame selected, the picture drops into the frame the way it
      // does in Canva; otherwise it lands on the canvas as a free image.
      const filled = await fillSelectedFrame(upload.dataUrl);
      if (!filled) await addImage(upload.dataUrl);
    } catch {
      setError("Could not place that image.");
    }
  }

  async function remove(upload: StoredUpload) {
    await deleteUpload(upload.id);
    await refresh();
  }

  const totalBytes = uploads.reduce((sum, upload) => sum + upload.size, 0);

  return (
    <PanelShell
      title="Uploads"
      onClose={onClose}
      footer={
        uploads.length > 0 ? (
          <p className="text-[11px] text-ink-3">
            {uploads.length} {uploads.length === 1 ? "file" : "files"} · {formatBytes(totalBytes)} stored in this
            browser
          </p>
        ) : undefined
      }
    >
      <div className="px-3 pb-3">
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_UPLOAD_TYPES}
          multiple
          className="hidden"
          onChange={handleChange}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed px-4 py-6 text-center transition-colors ${
            dragging ? "border-brand bg-brand-tint" : "border-hairline bg-surface"
          }`}
        >
          <Upload className="mx-auto mb-2 h-5 w-5 text-ink-3" />
          <p className="mb-3 text-xs text-ink-2">Drag images here, or</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="btn-primary mx-auto h-8 px-3"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {busy ? "Adding…" : "Upload files"}
          </button>
        </div>
        {error && <p className="mt-2 text-[11px] leading-tight text-red-600">{error}</p>}
      </div>

      <div className="px-3 pb-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-ink-3" />
          </div>
        ) : uploads.length === 0 ? (
          <p className="px-1 text-xs leading-relaxed text-ink-3">
            Your uploads stay on this device - nothing is sent anywhere. They are available to every design in
            this browser.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {uploads.map((upload) => (
              <div key={upload.id} className="group relative">
                <button
                  type="button"
                  onClick={() => void place(upload)}
                  title={`Add ${upload.name}`}
                  className="block w-full overflow-hidden rounded-lg border border-hairline bg-sunken transition-colors hover:border-brand"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={upload.dataUrl}
                    alt={upload.name}
                    className="h-24 w-full object-cover"
                    draggable={false}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => void remove(upload)}
                  title={`Delete ${upload.name}`}
                  aria-label={`Delete ${upload.name}`}
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-md bg-surface/90 text-ink-2 opacity-0 shadow-sm transition-opacity hover:text-red-600 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </PanelShell>
  );
}
