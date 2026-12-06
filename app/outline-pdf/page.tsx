import type { Metadata } from "next";
import { OutlineTool } from "@/components/tools/OutlineTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { outlineFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "PDF outline and bookmarks — extract sections free",
  description:
    "Read a PDF's embedded bookmarks and pull whole sections out as separate files, locally in your browser. Free, no signup, no upload.",
  alternates: { canonical: "/outline-pdf" },
};

export default function OutlinePdfPage() {
  return (
    <ToolLanding
      title="Outline and sections"
      intro="Read the bookmarks embedded in your PDF and extract whole sections, chapter by chapter."
      faq={outlineFAQ}
    >
      <OutlineTool />
    </ToolLanding>
  );
}
