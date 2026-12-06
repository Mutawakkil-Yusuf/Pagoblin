import { describe, expect, it } from "vitest";
import { PRIMARY_TOOL_PATHS } from "@/lib/seo/tools";
import {
  ALL_TOOLS,
  LIBRARY_TOOLS,
  PRIMARY_COUNT,
  TOOL_GROUPS,
  filterTools,
  readRecentTools,
} from "@/lib/tools";

describe("landing tool library", () => {
  it("covers exactly the 22 primary tools, grouped", () => {
    expect(PRIMARY_COUNT).toBe(22);
    expect([...ALL_TOOLS.map((t) => t.href)].sort()).toEqual([...PRIMARY_TOOL_PATHS].sort());
    const grouped = TOOL_GROUPS.flatMap((g) => g.tools.map((t) => t.href));
    expect(grouped).toHaveLength(22);
    expect(new Set(grouped).size).toBe(22);
    for (const g of TOOL_GROUPS) {
      expect(g.tools.length).toBeGreaterThan(0);
      expect(g.tools.every((t) => t.group === g.label)).toBe(true);
    }
  });

  it("adds Flows to the searchable library without changing the primary count", () => {
    expect(LIBRARY_TOOLS).toHaveLength(23);
    expect(LIBRARY_TOOLS.some((t) => t.href === "/flows")).toBe(true);
  });

  it("filters by name, short copy and group, case-insensitively", () => {
    expect(filterTools("compress", LIBRARY_TOOLS).map((t) => t.name)).toEqual(["Compress"]);
    expect(filterTools("SIGN", LIBRARY_TOOLS).map((t) => t.name)).toContain("Sign");
    expect(filterTools("password", LIBRARY_TOOLS).map((t) => t.name)).toEqual(["Protect"]);
    expect(filterTools("", LIBRARY_TOOLS)).toHaveLength(23);
    expect(filterTools("no-such-tool", LIBRARY_TOOLS)).toEqual([]);
  });

  it("recent tools are empty outside a browser and never throw", () => {
    expect(readRecentTools()).toEqual([]);
  });
});
