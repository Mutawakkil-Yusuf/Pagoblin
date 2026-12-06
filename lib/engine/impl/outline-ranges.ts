/**
 * Pure outline helpers: flatten pdf.js outline trees and turn bookmarks
 * into page ranges (each top-level bookmark runs to the next top-level one).
 */
import type { OutlineEntry } from "../types";

export function sectionsFromOutline(
  entries: OutlineEntry[],
  totalPages: number,
): { title: string; start: number; end: number }[] {
  const tops = entries.filter((e) => e.depth === 0 && e.page >= 1 && e.page <= totalPages);
  const out: { title: string; start: number; end: number }[] = [];
  for (let i = 0; i < tops.length; i++) {
    const start = tops[i].page;
    const end = i + 1 < tops.length ? Math.min(totalPages, tops[i + 1].page - 1) : totalPages;
    if (end >= start) out.push({ title: tops[i].title, start, end });
  }
  return out;
}

/** Ranges for a subset of section indices (by position in sectionsFromOutline output). */
export function rangesForSections(
  sections: { title: string; start: number; end: number }[],
  picked: ReadonlySet<number>,
): { start: number; end: number }[] {
  return sections.filter((_, i) => picked.has(i)).map((s) => ({ start: s.start, end: s.end }));
}
