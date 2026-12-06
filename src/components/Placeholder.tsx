/** Clearly marked content placeholder. Shown wherever supplied project or profile information is missing. */
export function Placeholder({ children }: { children: string }) {
  return (
    <span className="placeholder">
      <span className="placeholder__tag">Pending</span>
      {children}
    </span>
  );
}
