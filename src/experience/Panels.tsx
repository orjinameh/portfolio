"use client";
/** Overlay panels: menu and project directory, project inspector, engineer profile and the conventional-view fallback. */
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { getLens, getLenses, getNeighbours, getProject, getProjects, getProjectsByLens, profile, site } from "@/lib/content";
import { EXTERNAL_LINK_PROPS } from "@/lib/content";
import type { LensId, Project } from "@/lib/types";
import { Placeholder } from "@/components/Placeholder";
import { useExperience } from "./store";
import { DESTINATIONS } from "./captions";

const placeOf = (p: Project): string => (p.home === "hall" ? "Integrated Experiences" : getLens(p.home).name);

function useSlide() {
  const reduce = useReducedMotion();
  return {
    initial: { opacity: 0, x: reduce ? 0 : 28 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: reduce ? 0 : 28 },
    transition: { duration: reduce ? 0 : 0.28, ease: [0.2, 0.7, 0.2, 1] as [number, number, number, number] },
  };
}

export function MenuPanel(props: {
  onClose: () => void;
  onGoDestination: (dest: string) => void;
  onOpenProject: (slug: string) => void;
  onLens: (l: LensId | null) => void;
  onReplay: () => void;
  onToggleMotion: () => void;
}) {
  const open = useExperience((s) => s.menuOpen);
  const lens = useExperience((s) => s.lens);
  const reduced = useExperience((s) => s.reduced);
  const phase = useExperience((s) => s.phase);
  const slide = useSlide();
  const list = lens ? getProjectsByLens(lens) : getProjects();
  return (
    <AnimatePresence>
      {open && (
        <motion.aside id="facility-menu" className="panel panel--menu" role="dialog" aria-label="Facility menu" {...slide}>
          <div className="panel__head">
            <h2 className="panel__title">Facility directory</h2>
            <button type="button" className="btn btn--ghost" onClick={props.onClose} autoFocus>
              Close
            </button>
          </div>

          <section aria-labelledby="menu-go">
            <h3 id="menu-go" className="panel__sub">Go to</h3>
            <ul className="list list--grid">
              {DESTINATIONS.map((d) => (
                <li key={d.id}>
                  <button type="button" className="list__btn" onClick={() => props.onGoDestination(d.id)} disabled={phase !== "tour"}>
                    {d.label}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="menu-lens">
            <h3 id="menu-lens" className="panel__sub">Browse by lens</h3>
            <div className="chips" role="group" aria-label="Browsing lenses">
              <button type="button" className="chip" aria-pressed={lens === null} onClick={() => props.onLens(null)}>
                All projects
              </button>
              {getLenses().map((l) => (
                <button key={l.id} type="button" className="chip" aria-pressed={lens === l.id} onClick={() => props.onLens(lens === l.id ? null : l.id)}>
                  {l.name}
                </button>
              ))}
            </div>
            {lens && <p className="panel__note">{getLens(lens).summary} Matching installations glow in the facility.</p>}
            <ul className="list">
              {list.map((p) => (
                <li key={p.slug}>
                  <button type="button" className="list__btn list__btn--project" onClick={() => props.onOpenProject(p.slug)} disabled={phase !== "tour"}>
                    <span className="list__name">{p.name}</span>
                    <span className="list__meta">{placeOf(p)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel__foot">
            <Link href="/directory" className="btn">
              Conventional view
            </Link>
            <button type="button" className="btn btn--ghost" onClick={props.onReplay} disabled={reduced}>
              Replay arrival
            </button>
            <button type="button" className="btn btn--ghost" onClick={props.onToggleMotion} aria-pressed={reduced}>
              {reduced ? "Motion: reduced (switch to full)" : "Motion: full (switch to reduced)"}
            </button>
          </section>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function ProjectPanel(props: { onClose: () => void; onExplore: (slug: string, hash?: string) => void; onNeighbour: (slug: string) => void }) {
  const slug = useExperience((s) => s.selected);
  const slide = useSlide();
  const p = slug ? getProject(slug) : undefined;
  const nb = slug ? getNeighbours(slug) : { prev: null, next: null };
  const shot = p?.media.find((m) => m.type !== "video");
  return (
    <AnimatePresence>
      {p && (
        <motion.aside key={p.slug} className="panel panel--project" role="dialog" aria-label={`${p.name} details`} {...slide}>
          <div className="panel__head">
            <p className="panel__kicker">{placeOf(p)}</p>
            <button type="button" className="btn btn--ghost" onClick={props.onClose} autoFocus>
              Close
            </button>
          </div>
          <h2 className="panel__name">{p.name}</h2>
          <p className="badge" data-kind={p.deployment.kind}>{p.deployment.label}</p>
          <p className="panel__summary">{p.summary ?? <Placeholder>Description pending</Placeholder>}</p>

          <h3 className="panel__sub">Technology</h3>
          {p.technologies.length > 0 ? (
            <ul className="tags">
              {p.technologies.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ) : (
            <p><Placeholder>Technology labels pending</Placeholder></p>
          )}

          <h3 className="panel__sub">Lenses</h3>
          <ul className="tags tags--lens">
            {p.lenses.map((l) => (
              <li key={l}>{getLens(l).name}</li>
            ))}
          </ul>

          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="panel__shot" src={shot.src} alt={shot.alt} loading="lazy" onError={(e: { currentTarget: HTMLImageElement }) => (e.currentTarget.style.display = "none")} />
          ) : (
            <p className="panel__noshot">No screenshots have been supplied for this project yet.</p>
          )}

          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={() => props.onExplore(p.slug)}>
              Explore project
            </button>
            {p.links.live ? (
              <a className="btn" href={p.links.live} {...EXTERNAL_LINK_PROPS}>
                Open live demo
              </a>
            ) : (
              <button type="button" className="btn" onClick={() => props.onExplore(p.slug, "#test-instructions")}>
                Test instructions
              </button>
            )}
            {p.links.demo && (
              <a className="btn btn--ghost" href={p.links.demo} {...EXTERNAL_LINK_PROPS}>
                Watch demo video
              </a>
            )}
            {p.links.repository && (
              <a className="btn btn--ghost" href={p.links.repository} {...EXTERNAL_LINK_PROPS}>
                Source repository
              </a>
            )}
          </div>
          {(nb.prev || nb.next) && (
            <div className="neighbours">
              {nb.prev ? (
                <button type="button" className="link-button" onClick={() => props.onNeighbour(nb.prev!.slug)}>
                  Previous: {nb.prev.name}
                </button>
              ) : (
                <span />
              )}
              {nb.next && (
                <button type="button" className="link-button" onClick={() => props.onNeighbour(nb.next!.slug)}>
                  Next: {nb.next.name}
                </button>
              )}
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function ProfilePanel({ onHall }: { onHall: () => void }) {
  const station = useExperience((s) => s.stationId);
  const phase = useExperience((s) => s.phase);
  const menu = useExperience((s) => s.menuOpen);
  const slide = useSlide();
  const show = phase === "tour" && station === "profile" && !menu;
  const groups: { id: "sense" | "think" | "verify" | "all"; label: string }[] = [
    { id: "sense", label: "Sense" },
    { id: "think", label: "Think" },
    { id: "verify", label: "Verify" },
    { id: "all", label: "Integration" },
  ];
  return (
    <AnimatePresence>
      {show && (
        <motion.aside className="panel panel--profile" role="region" aria-label="Engineer profile" {...slide}>
          <p className="panel__kicker">Observation centre</p>
          <h2 className="panel__name">{profile.name ?? <Placeholder>Name pending</Placeholder>}</h2>
          <p className="panel__role">{profile.title}</p>
          <p className="panel__summary">{profile.background.summary ?? <Placeholder>Background summary pending</Placeholder>}</p>
          <blockquote className="panel__quote">{profile.philosophy}</blockquote>
          {groups.map((g) => {
            const items = profile.capabilities.filter((c) => c.stage === g.id);
            if (items.length === 0) return null;
            return (
              <section key={g.id}>
                <h3 className="panel__sub">{g.label}</h3>
                <ul className="plain">
                  {items.map((c) => (
                    <li key={c.label}>{c.label}</li>
                  ))}
                </ul>
              </section>
            );
          })}
          <h3 className="panel__sub">Find me</h3>
          <div className="actions">
            {profile.links.github && (
              <a className="btn btn--primary" href={profile.links.github} {...EXTERNAL_LINK_PROPS}>
                GitHub
              </a>
            )}
            {profile.links.linkedin && (
              <a className="btn" href={profile.links.linkedin} {...EXTERNAL_LINK_PROPS}>
                LinkedIn
              </a>
            )}
            {profile.links.email && (
              <a className="btn" href={`mailto:${profile.links.email}`}>
                Email
              </a>
            )}
          </div>
          {(!profile.links.linkedin || !profile.links.email) && (
            <p className="panel__note">
              <Placeholder>{`${!profile.links.linkedin ? "LinkedIn" : ""}${!profile.links.linkedin && !profile.links.email ? " and " : ""}${!profile.links.email ? "contact email" : ""} not supplied yet. Add them in content/profile.json.`}</Placeholder>
            </p>
          )}
          <div className="actions">
            <button type="button" className="btn btn--ghost" onClick={onHall}>
              Return to central hall
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function Fallback({ reason }: { reason: "unsupported" | "error" }) {
  return (
    <div className="fallback" role="alert">
      <h1>{site.name}</h1>
      <p>
        {reason === "unsupported"
          ? "This browser cannot draw the 3D facility (WebGL is unavailable)."
          : "The 3D facility stopped because the graphics context failed."}{" "}
        Everything is also available as a conventional page.
      </p>
      <div className="actions">
        <Link href="/directory" className="btn btn--primary">
          Open the conventional view
        </Link>
        {reason === "error" && (
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}
