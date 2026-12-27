import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SignDetail } from "@/components/learning/SignDetail";
import { PageTransition } from "@/components/ui";
import { SIGNS, getCategory, getSign } from "@/features/learning/content";
import { modelSupport } from "@/features/learning/modelSupport";

type Props = { params: Promise<{ id: string }> };

/**
 * Every sign id is known at build time, so each page is prerendered.
 * (`dynamicParams` is not supported with `cacheComponents`; an unknown id
 * reaches `notFound()` below instead.)
 */
export function generateStaticParams(): { id: string }[] {
  return SIGNS.map((sign) => ({ id: sign.id }));
}

/**
 * The page reads the id before it renders anything, so that an unknown id
 * gets the 404 page with a 404 status. In development Next.js reports a page
 * that reads `params` outside `<Suspense>`; `false` tells it this page may
 * wait. Nothing slow is behind the wait: every known id is prerendered.
 */
export const instant = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const sign = getSign(id);
  if (!sign) return { title: "Sign not found — Learn ISL" };
  return {
    title: `${sign.en} — Learn ISL`,
    description: sign.kind === "letter"
      ? `The ISL letter ${sign.en} as a drawing measured from a photo, with its source, and how to practise it in the Studio.`
      : `“${sign.en}” (${sign.hi}) in the ${getCategory(sign.category).title.en} category: English and Hindi meaning, where to look the sign up, and whether a Studio model reads it. No picture or video of the sign yet.`,
  };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const sign = getSign(id);
  if (!sign) notFound();
  // Worked out here so that the models' word lists stay out of the browser bundle.
  return (
    <PageTransition>
      <SignDetail signId={id} support={modelSupport(sign)} />
    </PageTransition>
  );
}
