/**
 * Unified tool library for the landing shell: sidebar groups, tool rows and
 * the Ctrl+K palette all read from here. Hrefs must match PRIMARY_TOOL_PATHS
 * in lib/seo/tools.ts (guarded by tests/unit/landingTools.test.ts), plus the
 * Flows entry which lives outside the SEO primary list.
 */
export type ToolEntry = {
  href: string;
  name: string;
  short: string;
  group: string;
};

export type ToolGroup = {
  id: string;
  label: string;
  /** Stroke path data for the group icon (24px, stroke 1.7 style). */
  icon: string;
  tools: ToolEntry[];
};

const DOC = "M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z M14 3v4h4";

export const TOOL_GROUPS: ToolGroup[] = [
  {
    id: "pages",
    label: "Pages",
    icon: DOC,
    tools: [
      { href: "/merge-pdf", name: "Merge", short: "Combine files in the order you choose", group: "Pages" },
      { href: "/split-pdf", name: "Split", short: "Extract the pages you need", group: "Pages" },
      { href: "/organize-pdf", name: "Organize", short: "Reorder, rotate and remove pages", group: "Pages" },
      { href: "/crop-pdf", name: "Crop", short: "Trim page margins", group: "Pages" },
    ],
  },
  {
    id: "shrink",
    label: "Shrink and convert",
    icon: "M15 4h5v5M20 4l-6.5 6.5M9 20H4v-5M4 20l6.5-6.5M15 20h5v-5M20 20l-6.5-6.5M9 4H4v5M4 4l6.5 6.5",
    tools: [
      { href: "/compress-pdf", name: "Compress", short: "Reduce a file to a target size", group: "Shrink and convert" },
      { href: "/convert-pdf", name: "Convert", short: "PDF to images and images to PDF", group: "Shrink and convert" },
      { href: "/batch-pdf", name: "Batch", short: "Queue files and download a zip", group: "Shrink and convert" },
    ],
  },
  {
    id: "fill",
    label: "Fill and sign",
    icon: "M12 20h9 M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
    tools: [
      { href: "/sign-pdf", name: "Sign", short: "Draw, type or upload a signature", group: "Fill and sign" },
      { href: "/form-pdf", name: "Forms", short: "Fill and flatten form fields", group: "Fill and sign" },
    ],
  },
  {
    id: "protect",
    label: "Protect and check",
    icon: "M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z M9 12l2 2 4-4",
    tools: [
      { href: "/protect-pdf", name: "Protect", short: "Add or remove a password", group: "Protect and check" },
      { href: "/pdf-metadata", name: "Metadata", short: "Inspect and edit document properties", group: "Protect and check" },
      { href: "/sanitize-pdf", name: "Sanitize", short: "Remove scripts, attachments and hidden data", group: "Protect and check" },
      { href: "/verify-pdf", name: "Verify", short: "Hashes, signature checks and comparison", group: "Protect and check" },
      { href: "/redact-pdf", name: "Redact", short: "Remove content permanently", group: "Protect and check" },
      { href: "/repair-pdf", name: "Repair", short: "Rebuild damaged files", group: "Protect and check" },
      { href: "/outline-pdf", name: "Outline", short: "Bookmarks and sections", group: "Protect and check" },
      { href: "/diff-pdf", name: "Compare visually", short: "See what changed, page by page", group: "Protect and check" },
    ],
  },
  {
    id: "review",
    label: "Review & finish",
    icon: "M12 20h9 M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
    tools: [
      { href: "/annotate-pdf", name: "Annotate", short: "Highlight, note and mark up", group: "Review & finish" },
      { href: "/finish-pdf", name: "Finish", short: "Headers, footers and stamps", group: "Review & finish" },
      { href: "/print-pdf", name: "Print packs", short: "2-up, 4-up and booklet layouts", group: "Review & finish" },
    ],
  },
  {
    id: "read",
    label: "Read",
    icon: "M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5z M4 19.5A2.5 2.5 0 006.5 22H20v-5",
    tools: [
      { href: "/pdf-to-text", name: "PDF to text", short: "Extract text or Markdown", group: "Read" },
      { href: "/ocr-pdf", name: "OCR", short: "Make scanned documents searchable", group: "Read" },
    ],
  },
];

/** The 15 primary tools, grouped. */
export const ALL_TOOLS: ToolEntry[] = TOOL_GROUPS.flatMap((g) => g.tools);

export const FLOWS_TOOL: ToolEntry = {
  href: "/flows",
  name: "Flows",
  short: "Chain tools and save the sequence",
  group: "Saved",
};

/** Everything the palette and Recent can surface: tools plus Flows. */
export const LIBRARY_TOOLS: ToolEntry[] = [...ALL_TOOLS, FLOWS_TOOL];

export const PRIMARY_COUNT = ALL_TOOLS.length;

/** Case-insensitive substring match over name, short copy and group. */
export function filterTools(query: string, entries: readonly ToolEntry[]): ToolEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [...entries];
  return entries.filter((t) => `${t.name} ${t.short} ${t.group}`.toLowerCase().includes(needle));
}

const RECENT_KEY = "pagoblin.recent-tools";
const RECENT_MAX = 3;

function readRecentHrefs(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** Resolve stored hrefs to entries. Tool paths only, never file names. */
export function readRecentTools(): ToolEntry[] {
  if (typeof window === "undefined") return [];
  const byHref = new Map(LIBRARY_TOOLS.map((t) => [t.href, t]));
  return readRecentHrefs()
    .map((href) => byHref.get(href))
    .filter((t): t is ToolEntry => Boolean(t));
}

/** Record a tool as most-recently used. Returns the new recent list. */
export function recordRecentTool(href: string): ToolEntry[] {
  if (typeof window === "undefined") return [];
  if (!LIBRARY_TOOLS.some((t) => t.href === href)) return readRecentTools();
  const next = [href, ...readRecentHrefs().filter((h) => h !== href)].slice(0, RECENT_MAX);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Private mode / quota: recent is a nicety, never block navigation on it.
  }
  return readRecentTools();
}
