"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";

export default function FindReplaceModal({ onClose }: { onClose: () => void }) {
  const countTextMatches = useEditorStore((state) => state.countTextMatches);
  const replaceText = useEditorStore((state) => state.replaceText);

  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [replaced, setReplaced] = useState<number | null>(null);
  const findRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    findRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // Recounted on every keystroke so the button can say what it will do
  // before the user commits to a replace they cannot preview.
  const matches = useMemo(
    () => (find ? countTextMatches(find, matchCase) : 0),
    [find, matchCase, countTextMatches],
  );

  function handleReplaceAll() {
    if (!find) return;
    setReplaced(replaceText(find, replace, matchCase));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-6 pt-24" onClick={onClose}>
      <div
        className="w-full max-w-sm overflow-hidden rounded-xl border border-hairline bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">Find and replace</h2>
          <button type="button" onClick={onClose} title="Close" aria-label="Close" className="btn-icon">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3 px-4 py-4">
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Find</span>
            <input
              ref={findRef}
              type="text"
              value={find}
              onChange={(e) => {
                setFind(e.target.value);
                setReplaced(null);
              }}
              className="field"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="field-label">Replace with</span>
            <input
              type="text"
              value={replace}
              onChange={(e) => setReplace(e.target.value)}
              className="field"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={matchCase}
              onChange={(e) => {
                setMatchCase(e.target.checked);
                setReplaced(null);
              }}
              className="h-3.5 w-3.5 accent-brand"
            />
            Match case
          </label>

          <p className="min-h-4 text-[11px] text-ink-3">
            {replaced !== null
              ? `Replaced ${replaced} ${replaced === 1 ? "match" : "matches"}.`
              : find
                ? `${matches} ${matches === 1 ? "match" : "matches"} on this page.`
                : "Searches every text box on the current page."}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-hairline bg-subtle px-4 py-3">
          <button type="button" onClick={onClose} className="btn-ghost">
            Close
          </button>
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!find || matches === 0}
            className="btn-primary"
          >
            Replace all
          </button>
        </div>
      </div>
    </div>
  );
}
