import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: { absolute: "RTSLR — Sign to your camera, read it as text" },
  description:
    "Sign Indian Sign Language letters and words to your camera and see them as text. Experimental and not validated. Recognition runs in your browser.",
};

export default function Page() {
  return (
    <PageTransition>
      <HomePage />
    </PageTransition>
  );
}
