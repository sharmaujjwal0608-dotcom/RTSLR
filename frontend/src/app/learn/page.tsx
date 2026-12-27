import type { Metadata } from "next";
import { LearnOverview } from "@/components/learning/LearnOverview";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: "Learn ISL",
  description:
    "The 26 letters of Indian Sign Language as drawings, a word list with English and Hindi meanings, and practice. It has no pictures or videos of word signs yet.",
};

export default function Page() {
  return (
    <PageTransition>
      <LearnOverview />
    </PageTransition>
  );
}
