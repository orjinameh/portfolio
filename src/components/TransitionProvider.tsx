"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShutterView } from "./Shutter";

interface TransitionApi {
  /** Close the shutter, navigate, then open it again once the new route has rendered. */
  go: (href: string, label?: string) => void;
}
const Ctx = createContext<TransitionApi>({ go: () => {} });
export const useTransition = (): TransitionApi => useContext(Ctx);

export function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);
  const [label, setLabel] = useState("");
  const pending = useRef(false);

  const go = useCallback(
    (href: string, lbl = "") => {
      if (pending.current) return;
      const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      pending.current = true;
      setLabel(lbl);
      setClosed(true);
      const samePath = new URL(href, window.location.href).pathname === window.location.pathname;
      window.setTimeout(() => router.push(href), reduced ? 0 : 520);
      window.setTimeout(
        () => {
          if (pending.current) {
            pending.current = false;
            setClosed(false);
          }
        },
        samePath ? 900 : 9000,
      );
    },
    [router],
  );

  useEffect(() => {
    if (!pending.current) return;
    const id = window.setTimeout(() => {
      pending.current = false;
      setClosed(false);
    }, 140);
    return () => window.clearTimeout(id);
  }, [pathname]);

  const api = useMemo(() => ({ go }), [go]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <ShutterView closed={closed} label={label} />
    </Ctx.Provider>
  );
}
