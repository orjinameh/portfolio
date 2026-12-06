"use client";
/** Mechanical shutter used for transits between wings and for route changes. Pure CSS transitions. */
export function ShutterView({ closed, label }: { closed: boolean; label: string }) {
  return (
    <div className="shutter" data-closed={closed ? "true" : "false"} aria-hidden="true">
      <div className="shutter__plate shutter__plate--top" />
      <div className="shutter__plate shutter__plate--bottom" />
      <div className="shutter__label">{label}</div>
    </div>
  );
}
