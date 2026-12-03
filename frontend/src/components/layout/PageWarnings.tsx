"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const WarningTarget = createContext<HTMLDivElement | null>(null);

export function PageWarnings({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return (
    <WarningTarget.Provider value={target}>
      {children}
      <div ref={setTarget} className="mx-auto grid w-full max-w-page gap-3 px-gutter py-6 empty:hidden" />
    </WarningTarget.Provider>
  );
}

export function PageEndWarning({ children }: { children: ReactNode }) {
  const target = useContext(WarningTarget);
  return target ? createPortal(children, target) : children;
}
