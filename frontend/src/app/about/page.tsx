import type { Metadata } from "next";
import { AboutPage } from "@/components/marketing/AboutPage";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why RTSLR is being built for Indian Sign Language, what exists today, what comes next, and the rules the project keeps.",
};

export default function Page() {
  return (
    <PageTransition>
      <AboutPage />
    </PageTransition>
  );
}
