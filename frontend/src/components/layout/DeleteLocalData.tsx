"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Dialog, Notice } from "@/components/ui";
import { defineMessages, useMessages } from "@/i18n";
import { deleteStoredData, type DeleteReport } from "@/lib/storedData";

const messages = defineMessages({
  en: {
    open: "Delete my data",
    body: "This removes your notes and books in My space, the samples you recorded, the transcript history, your learning progress and your settings saved in this browser. It cannot be undone. The page then reloads.",
    confirm: "Delete everything",
    working: "Deleting",
    done: "Your data in this browser is deleted. The page reloads when you close this box.",
    partly: "Some of the data could not be deleted. Close the other RTSLR tabs, then try again.",
    close: "Close",
  },
  hi: {
    open: "मेरा डेटा हटाएँ",
    body: "इससे इस ब्राउज़र में सहेजे गए “मेरा स्पेस” के आपके नोट और किताबें, आपके नमूने, ट्रांसक्रिप्ट का इतिहास, सीखने की प्रगति और सेटिंग हट जाएँगी। इसे वापस नहीं लाया जा सकता। इसके बाद पेज दोबारा लोड होगा।",
    confirm: "सब कुछ हटाएँ",
    working: "हटाया जा रहा है",
    done: "इस ब्राउज़र में आपका डेटा हटा दिया गया है। यह बॉक्स बंद करने पर पेज दोबारा लोड होगा।",
    partly: "कुछ डेटा नहीं हट सका। RTSLR के बाक़ी टैब बंद करें, फिर दोबारा कोशिश करें।",
    close: "बंद करें",
  },
});

/** Footer control: asks first, then deletes everything RTSLR saved in this browser. */
export function DeleteLocalData() {
  const t = useMessages(messages);
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState<DeleteReport | null>(null);
  const [busy, setBusy] = useState(false);

  // Settings held in memory would be written back on their next change, so
  // the page starts again once the data is gone.
  const close = () => {
    setOpen(false);
    if (report) window.location.reload();
  };

  const deleteAll = async () => {
    setBusy(true);
    let run = deleteStoredData;
    try {
      // The full routine also empties the stores open in this page. It imports
      // them, so it is downloaded only now, not with every page.
      run = (await import("@/lib/localData")).deleteAllLocalData;
    } catch {
      // No connection: the stored data is still deleted, and the reload
      // clears what the page holds in memory.
    }
    setReport(await run());
    setBusy(false);
  };

  const failed = report !== null && report.errors.length > 0;

  // "Delete everything" is gone once it has worked, and the focus with it: it goes to the result, which says what
  // happened and what closing does. After a failure the button is still there and keeps the focus.
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (report && report.errors.length === 0) result.current?.focus();
  }, [report]);

  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-11 items-center text-left text-small font-semibold text-ink underline decoration-transparent underline-offset-4 transition-colors hover:decoration-ink"
        onClick={() => setOpen(true)}
      >
        {t.open}
      </button>
      <Dialog
        open={open}
        onClose={close}
        locked={busy}
        title={t.open}
        description={t.body}
        actions={
          <>
            <Button variant="secondary" disabled={busy} onClick={close}>
              {t.close}
            </Button>
            {report && !failed ? null : (
              <Button variant="danger" loading={busy} loadingLabel={t.working} onClick={() => void deleteAll()}>
                {t.confirm}
              </Button>
            )}
          </>
        }
      >
        {report ? (
          <div ref={result} tabIndex={-1}>
            <Notice tone={failed ? "warning" : "success"} compact live="polite">
              {failed ? t.partly : t.done}
            </Notice>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
