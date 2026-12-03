"use client";

import { RotateCw } from "lucide-react";
import { useEffect } from "react";
import { Button, Container, Heading, Lead } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import { BrandMark } from "./BrandMark";
import { STUDIO_HREF } from "./navigation";

const messages = defineMessages({
  en: {
    notFoundTitle: "Page not found",
    notFoundLead: "Check the address for a typo, or head back to RTSLR.",
    home: "Back to home",
    studio: "Open the studio",
    errorTitle: "This page could not be shown",
    errorLead:
      "Something went wrong while loading it. Your camera data is not affected: it never leaves your browser. Try again, or go back to the home page.",
    retry: "Try again",
    reference: "Error reference",
    loading: "Loading the page…",
  },
  hi: {
    notFoundTitle: "पन्ना नहीं मिला",
    notFoundLead: "पता दोबारा जाँचें या RTSLR के होम पेज पर लौटें।",
    home: "होम पर जाएँ",
    studio: "स्टूडियो खोलें",
    errorTitle: "यह पन्ना दिखाया नहीं जा सका",
    errorLead:
      "इसे लोड करते समय कुछ गड़बड़ हुई। आपके कैमरे के डेटा पर इसका कोई असर नहीं है: वह कभी आपके ब्राउज़र से बाहर नहीं जाता। दोबारा कोशिश करें, या होम पर लौटें।",
    retry: "दोबारा कोशिश करें",
    reference: "त्रुटि संदर्भ",
    loading: "पन्ना लोड हो रहा है…",
  },
});

export function NotFoundContent() {
  const t = useMessages(messages);

  return (
    <Container className="grid flex-1 content-center items-center gap-8 py-section-tight md:grid-cols-12">
      <div aria-hidden="true" className="flex items-center justify-center gap-[0.08em] rounded-panel bg-background-secondary py-10 text-[clamp(6rem,14vw,13rem)] leading-none font-bold md:col-span-5 md:py-20">
        4<BrandMark className="size-[0.75em] rounded-full" />4
      </div>
      <div className="md:col-span-6 md:col-start-7">
        <Heading size="h1"><span className="sr-only">404 </span>{t.notFoundTitle}</Heading>
        <Lead className="mt-4">{t.notFoundLead}</Lead>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button href="/" size="lg" variant="accent">{t.home}</Button>
          <Button href={STUDIO_HREF} size="lg" variant="secondary">{t.studio}</Button>
        </div>
      </div>
    </Container>
  );
}

export function ErrorContent({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useMessages(messages);
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container size="narrow" className="flex flex-1 flex-col justify-center gap-8 py-section">
      <div role="alert" className="flex flex-col gap-6">
        <Heading size="h1">{t.errorTitle}</Heading>
        <Lead>{t.errorLead}</Lead>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button size="lg" leadingIcon={<RotateCw />} onClick={() => retry()}>
          {t.retry}
        </Button>
        <Button href="/" size="lg" variant="secondary">
          {t.home}
        </Button>
      </div>
      {digest ? (
        <p className="font-mono text-label text-muted">
          {t.reference}: {digest}
        </p>
      ) : null}
    </Container>
  );
}

export function LoadingContent() {
  const t = useMessages(messages);
  return (
    <Container className="flex flex-1 flex-col justify-center py-section">
      <p role="status" className="animate-fade-in text-small font-semibold text-muted">
        {t.loading}
      </p>
    </Container>
  );
}
