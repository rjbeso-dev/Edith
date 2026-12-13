"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { GOOGLE_FONTS, loadGoogleFont } from "@/lib/fonts/googleFonts";

const WEB_SAFE_FONTS = ["Arial", "Georgia", "Times New Roman", "Courier New", "Verdana"];
const GOOGLE_FONT_SET: ReadonlySet<string> = new Set(GOOGLE_FONTS);

interface FontSelectProps {
  value: string;
  onChange: (fontFamily: string) => void;
  className?: string;
}

export default function FontSelect({ value, onChange, className = "" }: FontSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const trimmed = query.trim().toLowerCase();
  const filteredWebSafe = useMemo(
    () => WEB_SAFE_FONTS.filter((font) => font.toLowerCase().includes(trimmed)),
    [trimmed]
  );
  const filteredGoogle = useMemo(
    () => GOOGLE_FONTS.filter((font) => font.toLowerCase().includes(trimmed)),
    [trimmed]
  );

  function handleSelect(fontFamily: string) {
    onChange(fontFamily);
    setOpen(false);
    setQuery("");
    if (GOOGLE_FONT_SET.has(fontFamily)) {
      loadGoogleFont(fontFamily).then(() => onChange(fontFamily));
    }
  }

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ fontFamily: GOOGLE_FONT_SET.has(value) ? undefined : value }}
        className="flex h-8 w-full items-center justify-between gap-1 rounded-lg border border-slate-200 px-2 text-sm text-slate-700 outline-none transition-colors hover:border-violet-300 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
      >
        <span className="truncate">{value}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 flex max-h-80 w-56 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search fonts"
                className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-1">
            {filteredWebSafe.length === 0 && filteredGoogle.length === 0 && (
              <p className="px-2 py-3 text-center text-xs text-slate-400">No fonts found.</p>
            )}
            {filteredWebSafe.length > 0 && (
              <div className="mb-1">
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Web safe
                </div>
                {filteredWebSafe.map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => handleSelect(font)}
                    style={{ fontFamily: font }}
                    aria-pressed={value === font}
                    className={`flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                      value === font ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            )}
            {filteredGoogle.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Google Fonts
                </div>
                {filteredGoogle.map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => handleSelect(font)}
                    aria-pressed={value === font}
                    className={`flex w-full items-center rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                      value === font ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
