import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioClient } from "@/components/studio/StudioClient";
import { LoadingContent } from "@/components/layout/SystemPages";

export const metadata: Metadata = {
  title: "Studio",
  description:
    "Sign to your camera and read Indian Sign Language letters and words as text. Recognition runs entirely in your browser. The model is experimental and not validated.",
};

export default function StudioPage() {
  return (
    <Suspense fallback={<LoadingContent />}>
      <StudioClient />
    </Suspense>
  );
}
