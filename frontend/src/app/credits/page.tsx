import type { Metadata } from "next";
import { CreditsPage } from "@/components/marketing/CreditsPage";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: "Credits",
  description:
    "The datasets, models, fonts and code libraries RTSLR is built on, each with its author, its licence and what was changed.",
};

export default function Page() {
  return (
    <PageTransition>
      <CreditsPage />
    </PageTransition>
  );
}
