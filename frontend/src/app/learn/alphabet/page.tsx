import type { Metadata } from "next";
import { CategoryStudy } from "@/components/learning/CategoryStudy";
import { PageTransition } from "@/components/ui";

export const metadata: Metadata = {
  title: "Letters and numbers — Learn ISL",
  description:
    "The 26 ISL letters as drawings measured from photos, and the numbers 0 to 9 as a list. ISL fingerspelling is largely two-handed and differs from ASL.",
};

export default function Page() {
  return (
    <PageTransition>
      <CategoryStudy variant="alphabet" />
    </PageTransition>
  );
}
