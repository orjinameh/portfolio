"use client";
import { useTransition } from "./TransitionProvider";

/** Returns to the 3D facility (landing at a chosen destination) through the shutter transition. */
export function ReturnLink({ to = "hall", label = "Return to the facility", className = "btn" }: { to?: string; label?: string; className?: string }) {
  const { go } = useTransition();
  return (
    <button type="button" className={className} onClick={() => go(`/?at=${encodeURIComponent(to)}`, "Central hall")}>
      {label}
    </button>
  );
}
