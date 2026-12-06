import type { Metadata } from "next";
import { FinishTool } from "@/components/tools/FinishTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { finishFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "Add headers, footers and watermarks — free, no upload",
  description:
    "Stamp headers, footers, page numbers, Bates numbers and a diagonal watermark onto every page in your browser. Free, no signup, files never leave your device.",
  alternates: { canonical: "/finish-pdf" },
};

export default function FinishPdfPage() {
  return (
    <ToolLanding
      title="Finish a PDF"
      intro="Add a header, footer, page numbers, Bates numbers or a watermark to every page. Everything happens on this device."
      faq={finishFAQ}
    >
      <FinishTool />
    </ToolLanding>
  );
}
