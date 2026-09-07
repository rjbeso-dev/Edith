"use client";

import type { LucideIcon } from "lucide-react";
import { Image as ImageIcon, LayoutTemplate, Shapes, Sparkles, Type } from "lucide-react";
import { useEditorStore } from "@/lib/store/editorStore";

interface NavItem {
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
}

export default function LeftSidebar() {
  const addText = useEditorStore((state) => state.addText);
  const addRectangle = useEditorStore((state) => state.addRectangle);

  const items: NavItem[] = [
    { label: "Text", icon: Type, onClick: addText },
    { label: "Shapes", icon: Shapes, onClick: addRectangle },
    { label: "Images", icon: ImageIcon },
    { label: "Templates", icon: LayoutTemplate },
    { label: "Stock", icon: Sparkles },
  ];

  return (
    <nav className="flex w-20 shrink-0 flex-col items-center gap-1 border-r border-zinc-200 bg-white py-3">
      {items.map(({ label, icon: Icon, onClick }) => {
        const disabled = !onClick;
        return (
          <button
            key={label}
            type="button"
            disabled={disabled}
            onClick={onClick}
            title={disabled ? `${label} (coming soon)` : label}
            className={`flex w-16 flex-col items-center gap-1 rounded-md py-2.5 text-xs font-medium transition-colors ${
              disabled
                ? "cursor-not-allowed text-zinc-300"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
