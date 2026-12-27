import type { Metadata } from "next";
import { PracticeHub } from "@/components/learning/PracticeHub";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: "Practice — Learn ISL",
  description:
    "A quiz on what words mean, practice that you rate yourself, and what camera practice in the Studio can and cannot tell you.",
};

export default function Page() {
  return (
    <PageTransition>
      <PracticeHub />
    </PageTransition>
  );
}
