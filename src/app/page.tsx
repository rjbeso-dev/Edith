import Canvas from "@/components/editor/Canvas";
import LayersPanel from "@/components/editor/LayersPanel";
import LeftSidebar from "@/components/editor/LeftSidebar";
import PageNavigator from "@/components/editor/PageNavigator";
import RightSidebar from "@/components/editor/RightSidebar";
import SelectionToolbar from "@/components/editor/SelectionToolbar";
import TopBar from "@/components/editor/TopBar";

export default function EditorPage() {
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden text-slate-900">
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <main className="flex flex-1 flex-col overflow-hidden">
          <SelectionToolbar />
          <div className="flex flex-1 items-center justify-center overflow-hidden p-8">
            <div className="relative h-full w-full">
              <Canvas />
            </div>
          </div>
          <PageNavigator />
        </main>
        <aside className="flex w-72 shrink-0 flex-col overflow-hidden border-l border-slate-200 bg-white shadow-sm">
          <RightSidebar />
          <LayersPanel />
        </aside>
      </div>
    </div>
  );
}
