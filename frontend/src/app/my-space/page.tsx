import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingContent } from "@/components/layout/SystemPages";
import { SpaceClient } from "@/components/space/SpaceClient";

export const metadata: Metadata = {
  title: "My space",
  description:
    "Sign or type what is on your mind and keep it in your own books. Your notes stay in your browser and are not uploaded. Reading signs is experimental and makes mistakes.",
};

export default function MySpacePage() {
  return (
    <Suspense fallback={<LoadingContent />}>
      <SpaceClient />
    </Suspense>
  );
}
