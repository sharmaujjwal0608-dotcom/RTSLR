"use client";

import { Toaster } from "@/components/ui";
import { useMessages } from "@/i18n";
import { layoutMessages } from "./navigation";

/** The one place where `showToast()` messages appear, named in the current language. */
export function SiteToaster() {
  return <Toaster closeLabel={useMessages(layoutMessages).close} />;
}
