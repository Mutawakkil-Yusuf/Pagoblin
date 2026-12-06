import type { Metadata } from "next";
import { DiffTool } from "@/components/tools/DiffTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { diffFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "Compare two PDFs visually — free, no upload",
  description:
    "See exactly what changed between two PDF versions, page by page, with changed regions painted red. Runs locally in your browser. Free, no signup.",
  alternates: { canonical: "/diff-pdf" },
};

export default function DiffPdfPage() {
  return (
    <ToolLanding
      title="Compare PDFs visually"
      intro="Add the original and the revised file. Changed pages are marked, with the differing regions painted red."
      faq={diffFAQ}
    >
      <DiffTool />
    </ToolLanding>
  );
}
