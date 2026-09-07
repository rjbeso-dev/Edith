import Canvas from "@/components/editor/Canvas";
import LayersPanel from "@/components/editor/LayersPanel";
import LeftSidebar from "@/components/editor/LeftSidebar";
import RightSidebar from "@/components/editor/RightSidebar";
import TopBar from "@/components/editor/TopBar";

export default function EditorPage() {
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-white text-zinc-900">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <main className="flex flex-1 items-center justify-center overflow-hidden bg-zinc-100 p-8">
          <div className="relative h-full w-full">
            <Canvas />
          </div>
        </main>
        <aside className="flex w-72 shrink-0 flex-col overflow-hidden border-l border-zinc-200 bg-white">
          <RightSidebar />
          <LayersPanel />
        </aside>
      </div>
    </div>
  );
}
