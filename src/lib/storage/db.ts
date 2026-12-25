import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type PageTransitionType = "none" | "fade" | "slide-left" | "slide-up";

export interface PageData {
  id: string;
  canvasJSON: object;
  canvasSize: { width: number; height: number };
  // How this page enters when advancing from the previous one during
  // playback/video export. Absent/undefined means "none" - older saved
  // designs predate this field.
  transition?: PageTransitionType;
  // Excluded from Present mode and from PDF/video export, but still shown
  // (dimmed) and editable in the page strip/grid view.
  hidden?: boolean;
  // Freezes this page's canvas objects against selection/move/edit while
  // it's the active page.
  locked?: boolean;
}

export interface StoredDesign {
  id: string;
  name: string;
  pages: PageData[];
  activePageIndex: number;
  thumbnail: string;
  updatedAt: number;
}

export interface StoredUpload {
  id: string;
  name: string;
  // Uploads never leave the browser, so the bytes live in the record itself
  // as a data URL rather than as an object URL that would die on reload.
  dataUrl: string;
  width: number;
  height: number;
  // Byte length of the original file, for the storage-used readout.
  size: number;
  createdAt: number;
}

export interface EdithDB extends DBSchema {
  designs: {
    key: string;
    value: StoredDesign;
  };
  uploads: {
    key: string;
    value: StoredUpload;
    indexes: { createdAt: number };
  };
}

const DB_NAME = "edith";
const DB_VERSION = 3;

export const DESIGNS_STORE = "designs" as const;
export const UPLOADS_STORE = "uploads" as const;

let dbPromise: Promise<IDBPDatabase<EdithDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<EdithDB>> {
  if (!dbPromise) {
    dbPromise = openDB<EdithDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // v1 stored a single canvasJSON/canvasSize per design; v2 moved to a
        // pages array. No release has shipped yet, so old records are simply
        // dropped rather than migrated.
        if (oldVersion < 2 && db.objectStoreNames.contains(DESIGNS_STORE)) {
          db.deleteObjectStore(DESIGNS_STORE);
        }
        if (!db.objectStoreNames.contains(DESIGNS_STORE)) {
          db.createObjectStore(DESIGNS_STORE, { keyPath: "id" });
        }
        // v3 added user uploads. Designs are untouched by this upgrade -
        // an upload library is purely additive.
        if (!db.objectStoreNames.contains(UPLOADS_STORE)) {
          const uploads = db.createObjectStore(UPLOADS_STORE, { keyPath: "id" });
          uploads.createIndex("createdAt", "createdAt");
        }
      },
    });
  }
  return dbPromise;
}
