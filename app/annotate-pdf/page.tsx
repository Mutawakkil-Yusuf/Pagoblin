import type { Metadata } from "next";
import { AnnotateTool } from "@/components/tools/AnnotateTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { annotateFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "Annotate a PDF free — highlight, note, mark up",
  description:
    "Highlight, underline, add sticky notes, text and drawings to PDF pages in your browser, or highlight every mention of a term at once. Free, no upload.",
  alternates: { canonical: "/annotate-pdf" },
};

export default function AnnotatePdfPage() {
  return (
    <ToolLanding
      title="Annotate a PDF"
      intro="Highlight, underline, add notes, text and drawings. Annotations are flattened into the pages on output."
      faq={annotateFAQ}
    >
      <AnnotateTool />
    </ToolLanding>
  );
}
