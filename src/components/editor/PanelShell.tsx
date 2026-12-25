"use client";

import { ArrowLeft, X } from "lucide-react";
import type { ReactNode } from "react";

/**
  * The flyout that sits between the icon rail and the canvas. Every left-rail
   * panel uses this so their headers, padding and scroll behaviour stay
   * identical - the panel only supplies its own body.
   */
export default function PanelShell({
  title,
  onClose,
  onBack,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex h-full w-80 shrink-0 flex-col overflow-hidden border-r border-hairline bg-surface">
      <div className="flex shrink-0 items-center gap-1 px-3 pb-2 pt-3">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className="btn-icon -ml-1 h-7 w-7">
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <h2 className="flex-1 truncate text-sm font-semibold text-ink">{title}</h2>
        <button type="button" onClick={onClose} aria-label={`Close ${title}`} className="btn-icon h-7 w-7">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="thin-scrollbar flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="shrink-0 border-t border-hairline px-3 py-2">{footer}</div>}
    </div>
  );
}
