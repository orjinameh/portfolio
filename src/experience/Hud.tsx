"use client";
/** Persistent facility interface: loading, top bar, caption, destination dock, progress rail and hints. */
import { getLens, getProject, galleryList, site } from "@/lib/content";
import type { Tour } from "@/world/tour";
import { useExperience } from "./store";
import { ZONE_LABEL, captionFor } from "./captions";

export const destinationOf = (stationId: string): string => {
  if (stationId.startsWith("env:")) return stationId.slice(4);
  if (stationId.startsWith("bay:")) {
    const p = getProject(stationId.slice(4));
    return p ? (p.home === "hall" ? "gallery" : p.home) : "hall";
  }
  if (stationId === "profile") return "profile";
  return "hall";
};

export function LoadingScreen({ onSkipToDirectory }: { onSkipToDirectory: () => void }) {
  const ready = useExperience((s) => s.ready);
  const phase = useExperience((s) => s.phase);
  const stage = useExperience((s) => s.loadStage);
  const progress = useExperience((s) => s.loadProgress);
  const hidden = ready && phase !== "boot";
  return (
    <div className="loading" data-hidden={hidden ? "true" : "false"} role="status" aria-live="polite">
      <div className="loading__inner">
        <p className="loading__name">{site.name}</p>
        <div className="loading__bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${Math.max(0.04, progress)})` }} />
        </div>
        <p className="loading__stage">{stage}</p>
        <button type="button" className="link-button" onClick={onSkipToDirectory}>
          Open the conventional view instead
        </button>
      </div>
    </div>
  );
}

export function TopBar({ onMenu, onSkip, onHome }: { onMenu: () => void; onSkip: () => void; onHome: () => void }) {
  const zone = useExperience((s) => s.zone);
  const phase = useExperience((s) => s.phase);
  const menuOpen = useExperience((s) => s.menuOpen);
  return (
    <header className="topbar">
      <button type="button" className="brand" onClick={onHome} aria-label="Return to the central hall">
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
          <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="8" fill="none" stroke="var(--amber)" strokeWidth="1.5" strokeDasharray="3 2.2" />
          <circle cx="16" cy="16" r="3" fill="var(--cyan)" />
        </svg>
        <span>{site.name}</span>
      </button>
      <p className="location" aria-label="Current location">
        <span className="location__label">Location</span>
        <strong>{ZONE_LABEL(zone)}</strong>
      </p>
      <div className="topbar__actions">
        {phase === "intro" && (
          <button type="button" className="btn btn--ghost" onClick={onSkip}>
            Skip intro
          </button>
        )}
        <button type="button" className="btn" onClick={onMenu} aria-expanded={menuOpen} aria-controls="facility-menu">
          Menu
        </button>
      </div>
    </header>
  );
}

export function CaptionBlock() {
  const station = useExperience((s) => s.stationId);
  const phase = useExperience((s) => s.phase);
  const selected = useExperience((s) => s.selected);
  const waiting = useExperience((s) => s.waiting);
  if (phase !== "tour") return null;
  const c = captionFor(station);
  const isProject = station.startsWith("bay:");
  return (
    <div className="caption" data-hidden={selected || station === "profile" ? "true" : "false"} key={station}>
      <h2 className="caption__title">{c.title}</h2>
      <p className="caption__body">{c.body}</p>
      {isProject && <p className="caption__hint">Select the installation to inspect it.</p>}
      {waiting && <p className="caption__hint" role="status">The next wing is still being built. Hold on a moment.</p>}
    </div>
  );
}

export function Dock({ onGo }: { onGo: (dest: string) => void }) {
  const station = useExperience((s) => s.stationId);
  const phase = useExperience((s) => s.phase);
  const lens = useExperience((s) => s.lens);
  const current = destinationOf(station);
  const items = [
    { id: "hall", label: "Central hall" },
    { id: "physical", label: getLens("physical").name },
    { id: "autonomous", label: getLens("autonomous").name },
    { id: "trust", label: getLens("trust").name },
    ...(galleryList().length > 0 ? [{ id: "gallery", label: "Integrated Experiences" }] : []),
    { id: "profile", label: "Engineer profile" },
  ];
  if (phase !== "tour") return null;
  return (
    <nav className="dock" aria-label="Facility destinations">
      {items.map((it) => (
        <button key={it.id} type="button" className="dock__item" aria-current={current === it.id ? "true" : undefined} data-lens={lens && (lens === it.id || (lens === "integrated" && it.id === "gallery")) ? "on" : undefined} onClick={() => onGo(it.id)}>
          {it.label}
        </button>
      ))}
    </nav>
  );
}

export function Rail({ tour, onGoStation }: { tour: Tour; onGoStation: (id: string) => void }) {
  const station = useExperience((s) => s.stationId);
  const phase = useExperience((s) => s.phase);
  if (phase !== "tour") return null;
  return (
    <div className="rail" role="group" aria-label="Journey progress">
      <div className="rail__line" />
      {tour.stations.map((s) => {
        const label = s.kind === "bay" ? getProject(s.slug ?? "")?.name ?? s.id : s.kind === "wing" && s.env ? getLens(s.env).name : s.id === "hall" ? "Central hall" : s.id === "profile" ? "Profile" : s.id;
        return (
          <button key={s.id} type="button" className="rail__tick" data-kind={s.kind} aria-current={station === s.id ? "true" : undefined} style={{ left: `${(tour.offsets[s.id] ?? 0) * 100}%` }} onClick={() => onGoStation(s.id)} aria-label={`Go to ${label}`} title={label} />
        );
      })}
    </div>
  );
}

export function Hint({ reduced }: { reduced: boolean }) {
  const phase = useExperience((s) => s.phase);
  const station = useExperience((s) => s.stationId);
  if (phase !== "tour" || station !== "hall") return null;
  return <p className="hint">{reduced ? "Use the destinations below to move through the facility." : "Scroll to travel through the facility. Select any installation or doorway to go straight there."}</p>;
}
