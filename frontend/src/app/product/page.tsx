import type { Metadata } from "next";
import { HowItWorksPage } from "@/components/marketing/HowItWorksPage";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How RTSLR turns Indian Sign Language letters and words into text: five steps in your browser, what it can read, and what leaves your device. The model is experimental and not validated.",
};

export default function Page() {
  return (
    <PageTransition>
      <HowItWorksPage />
    </PageTransition>
  );
}
