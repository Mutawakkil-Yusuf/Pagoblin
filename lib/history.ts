/**
 * Opt-in recent-files history (IndexedDB, this device only).
 * Off by default; enabling it stores file copies locally so work can be
 * resumed from Home. Nothing leaves the device, and Clear wipes it.
 */
import { openDB, type IDBPDatabase } from "idb";
import type { FileItem } from "@/lib/files";
import type { ToolKey } from "@/lib/toolRouting";
import { useSettings } from "@/lib/store/settings";

export type HistoryEntry = {
  id: string;
  name: string;
  size: number;
  type: string;
  at: number;
  href: string;
  blob: Blob;
};

const MAX_ENTRIES = 24;
let dbPromise: Promise<IDBPDatabase> | null = null;

function db() {
  if (!dbPromise) {
    dbPromise = openDB("pagoblin-history", 1, {
      upgrade(d) {
        d.createObjectStore("files", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

export const TOOL_HREF_BY_KEY: Record<ToolKey, string> = {
  home: "/app/tools",
  merge: "/merge-pdf",
  split: "/split-pdf",
  compress: "/compress-pdf",
  convert: "/convert-pdf",
  sign: "/sign-pdf",
  flows: "/flows",
  share: "/app/tools",
  organize: "/organize-pdf",
  protect: "/protect-pdf",
  metadata: "/pdf-metadata",
  sanitize: "/sanitize-pdf",
  verify: "/verify-pdf",
  text: "/pdf-to-text",
  redact: "/redact-pdf",
  form: "/form-pdf",
  ocr: "/ocr-pdf",
  batch: "/batch-pdf",
  finish: "/finish-pdf",
  repair: "/repair-pdf",
  annotate: "/annotate-pdf",
  diff: "/diff-pdf",
  crop: "/crop-pdf",
  print: "/print-pdf",
  outline: "/outline-pdf",
};

export async function recordFilesToHistory(items: FileItem[], href: string): Promise<void> {
  if (typeof window === "undefined" || !window.indexedDB) return;
  try {
    if (!useSettings.getState().historyEnabled) return;
    const store = await db();
    const at = Date.now();
    for (const item of items) {
      const entry: HistoryEntry = {
        id: `${item.name}:${item.size}:${at}`,
        name: item.name,
        size: item.size,
        type: item.file.type || "application/pdf",
        at,
        href,
        blob: item.file,
      };
      await store.put("files", entry);
    }
    const all = (await store.getAll("files")) as HistoryEntry[];
    all.sort((a, b) => b.at - a.at);
    for (const old of all.slice(MAX_ENTRIES)) {
      await store.delete("files", old.id);
    }
  } catch {
    /* history is a nicety; never block file work on it */
  }
}

export async function listHistory(): Promise<HistoryEntry[]> {
  if (typeof window === "undefined" || !window.indexedDB) return [];
  try {
    const store = await db();
    const all = (await store.getAll("files")) as HistoryEntry[];
    return all.sort((a, b) => b.at - a.at).slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  try {
    const store = await db();
    await store.delete("files", id);
  } catch {
    /* ignore */
  }
}

export async function clearHistory(): Promise<void> {
  try {
    const store = await db();
    await store.clear("files");
  } catch {
    /* ignore */
  }
}
