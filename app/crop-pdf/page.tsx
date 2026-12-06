import type { Metadata } from "next";
import { CropTool } from "@/components/tools/CropTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { cropFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "Crop a PDF free — trim margins, no upload",
  description:
    "Trim margins on every page or a range, with a live shaded preview. Runs in your browser, files never leave your device. Free, no signup.",
  alternates: { canonical: "/crop-pdf" },
};

export default function CropPdfPage() {
  return (
    <ToolLanding
      title="Crop a PDF"
      intro="Shave margins off scans and exports, page by page or all at once, with a live preview."
      faq={cropFAQ}
    >
      <CropTool />
    </ToolLanding>
  );
}
