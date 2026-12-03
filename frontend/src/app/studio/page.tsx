import type { Metadata } from "next";
import { Suspense } from "react";
import { StudioClient } from "@/components/studio/StudioClient";
import { LoadingContent } from "@/components/layout/SystemPages";

export const metadata: Metadata = {
  title: "Recognition Studio",
  description:
    "Camera-based sign recognition that runs entirely in your browser. The default model recognises supported Indian Sign Language alphabet poses.",
};

export default function StudioPage() {
  return (
    <Suspense fallback={<LoadingContent />}>
      <StudioClient />
    </Suspense>
  );
}
