"use client";

import { useState } from "react";
import Canvas from "@/components/editor/Canvas";
import ContinuousCanvas from "@/components/editor/ContinuousCanvas";
import LayersPanel from "@/components/editor/LayersPanel";
import LeftSidebar from "@/components/editor/LeftSidebar";
import PageNavigator from "@/components/editor/PageNavigator";
import RightSidebar from "@/components/editor/RightSidebar";
import SelectionToolbar from "@/components/editor/SelectionToolbar";
import TopBar from "@/components/editor/TopBar";
import { useEditorStore } from "@/lib/store/editorStore";
import { useDesignStore } from "@/lib/store/designStore";

export default function EditorPage() {
  const [showThumbnails, setShowThumbnails] = useState(true);

  const handleToggleThumbnails = () => {
    if (showThumbnails) {
      // Entering continuous-scroll mode: designStore.pages only reflects
      // the single active canvas's content as of the last explicit sync
      // (a page switch, save, etc.) - live edits since then only exist on
      // the canvas itself. ContinuousCanvas mounts its own independent
      // canvas per page from designStore.pages, so without this sync it
      // would silently load stale content for whichever page is active.
      const editor = useEditorStore.getState();
      const design = useDesignStore.getState();
      if (editor.canvas) {
        const pages = design.pages.slice();
        pages[design.activePageIndex] = { ...pages[design.activePageIndex], canvasJSON: editor.canvas.toJSON() };
        useDesignStore.setState({ pages });
      }
    }
    setShowThumbnails((v) => !v);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden text-slate-900">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <main className="flex flex-1 flex-col overflow-hidden">
          <SelectionToolbar />
          <div className="flex flex-1 items-center justify-center overflow-hidden p-8">
            <div className="relative h-full w-full">
              {showThumbnails ? <Canvas /> : <ContinuousCanvas />}
            </div>
          </div>
          <PageNavigator showThumbnails={showThumbnails} onToggleThumbnails={handleToggleThumbnails} />
        </main>
        <aside className="flex w-72 shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-sm">
          <RightSidebar />
          <LayersPanel />
        </aside>
      </div>
    </div>
  );
}
