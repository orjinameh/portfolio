import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchitectureDiagram } from "@/components/ArchitectureDiagram";
import { MediaFigure } from "@/components/MediaFigure";
import { Placeholder } from "@/components/Placeholder";
import { ReturnLink } from "@/components/ReturnLink";
import { SectionNav } from "@/components/SectionNav";
import { EXTERNAL_LINK_PROPS, getLens, getNeighbours, getProject, getProjects } from "@/lib/content";
import type { CapabilityStatus } from "@/lib/types";

export const dynamicParams = false;
export const generateStaticParams = () => getProjects().map((p) => ({ slug: p.slug }));
export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const p = getProject(params.slug);
  return { title: p?.name ?? "Project", description: p?.tagline ?? p?.summary ?? undefined };
}

const STATUS: Record<CapabilityStatus, string> = {
  working: "Working",
  tested: "Tested",
  testnet: "Testnet only",
  simulated: "Simulated",
  unverified: "Not yet verified",
  proposed: "Proposed",
};

export default function ProjectPage({ params }: { params: { slug: string } }) {
  const p = getProject(params.slug);
  if (!p) notFound();
  const cs = p.caseStudy;
  const place = p.home === "hall" ? "Integrated Experiences" : getLens(p.home).name;
  const { prev, next } = getNeighbours(p.slug);
  const sections = [
    { id: "overview", label: "Overview" },
    { id: "problem", label: "Problem" },
    { id: "objective", label: "Engineering objective" },
    { id: "architecture", label: "System architecture" },
    { id: "technologies", label: "Technologies" },
    { id: "implementation", label: "Implementation" },
    { id: "decisions", label: "Technical decisions" },
    { id: "demonstration", label: "Demonstration" },
    { id: "evidence", label: "Evidence and verification" },
    { id: "limitations", label: "Limitations and future" },
  ];

  return (
    <div className="case">
      <header className="case__bar">
        <ReturnLink to={p.slug} label="Return to the installation" />
        <ReturnLink to="hall" label="Central hall" className="btn btn--ghost" />
        <Link href="/directory" className="btn btn--ghost">
          Conventional view
        </Link>
      </header>

      <div className="case__layout">
        <SectionNav items={sections} />
        <main className="case__main">
          <section className="hero" aria-labelledby="title">
            <p className="hero__place">{place}</p>
            <h1 id="title" className="hero__title">
              {p.name}
            </h1>
            <p className="hero__tagline">{p.tagline ?? <Placeholder>Tagline pending</Placeholder>}</p>
            <p className="badge" data-kind={p.deployment.kind}>
              {p.deployment.label}
            </p>
            <ul className="tags tags--lens" aria-label="Browsing lenses">
              {p.lenses.map((l) => (
                <li key={l}>{getLens(l).name}</li>
              ))}
            </ul>
            <div className="actions">
              {p.links.live && (
                <a className="btn btn--primary" href={p.links.live} {...EXTERNAL_LINK_PROPS}>
                  Open live demo
                </a>
              )}
              {p.links.demo && (
                <a className={p.links.live ? "btn" : "btn btn--primary"} href={p.links.demo} {...EXTERNAL_LINK_PROPS}>
                  Watch demo video
                </a>
              )}
              {!p.links.live && (
                <a className="btn" href="#test-instructions">
                  Test instructions
                </a>
              )}
              {p.links.repository && (
                <a className="btn btn--ghost" href={p.links.repository} {...EXTERNAL_LINK_PROPS}>
                  Source repository
                </a>
              )}
            </div>
          </section>

          {p.pending && (
            <aside className="notice" role="note">
              <p className="notice__title">Content pending</p>
              <p>{p.pending}</p>
            </aside>
          )}

          <section id="overview" className="block">
            <h2>Overview</h2>
            <p>{p.summary ?? <Placeholder>Summary pending</Placeholder>}</p>
          </section>

          <section id="problem" className="block">
            <h2>Problem</h2>
            <p>{cs.problem ?? <Placeholder>Problem statement pending</Placeholder>}</p>
          </section>

          <section id="objective" className="block">
            <h2>Engineering objective</h2>
            <p>{cs.objective ?? <Placeholder>Engineering objective pending</Placeholder>}</p>
          </section>

          <section id="architecture" className="block">
            <h2>System architecture</h2>
            {cs.architecture.summary && <p>{cs.architecture.summary}</p>}
            {cs.architecture.nodes.length > 0 ? (
              <ArchitectureDiagram nodes={cs.architecture.nodes} edges={cs.architecture.edges} title={p.name} />
            ) : (
              <p>
                <Placeholder>Architecture diagram pending</Placeholder>
              </p>
            )}
          </section>

          <section id="technologies" className="block">
            <h2>Technologies</h2>
            {p.technologies.length > 0 ? (
              <ul className="tags">
                {p.technologies.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : (
              <p>
                <Placeholder>Technology list pending</Placeholder>
              </p>
            )}
          </section>

          <section id="implementation" className="block">
            <h2>Implementation</h2>
            {cs.implementation.length > 0 ? (
              <ul className="plain plain--spaced">
                {cs.implementation.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            ) : (
              <p>
                <Placeholder>Implementation notes pending</Placeholder>
              </p>
            )}
          </section>

          <section id="decisions" className="block">
            <h2>Technical decisions</h2>
            {cs.decisions.length > 0 ? (
              <dl className="decisions">
                {cs.decisions.map((d) => (
                  <div key={d.decision}>
                    <dt>{d.decision}</dt>
                    <dd>{d.rationale}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>
                <Placeholder>Technical decisions pending</Placeholder>
              </p>
            )}
          </section>

          <section id="demonstration" className="block">
            <h2>Demonstration</h2>
            <p>{cs.demonstration ?? <Placeholder>Demonstration description pending</Placeholder>}</p>
            <div className="actions">
              {p.links.live && (
                <a className="btn btn--primary" href={p.links.live} {...EXTERNAL_LINK_PROPS}>
                  Open live demo
                </a>
              )}
              {p.links.demo && (
                <a className="btn" href={p.links.demo} {...EXTERNAL_LINK_PROPS}>
                  Watch demo video
                </a>
              )}
            </div>
            <h3 id="test-instructions">Test instructions</h3>
            {p.testInstructions && p.testInstructions.length > 0 ? (
              <ol className="steps">
                {p.testInstructions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            ) : (
              <p>
                <Placeholder>Reproducible test instructions pending</Placeholder>
              </p>
            )}
          </section>

          <section id="evidence" className="block">
            <h2>Evidence and verification</h2>
            <h3>What works, and how far it has been checked</h3>
            {cs.capabilities.length > 0 ? (
              <ul className="caps">
                {cs.capabilities.map((c) => (
                  <li key={c.label}>
                    <span className="status" data-status={c.status}>
                      {STATUS[c.status]}
                    </span>
                    <span className="caps__label">{c.label}</span>
                    {c.note && <span className="caps__note">{c.note}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                <Placeholder>Capability and verification status pending</Placeholder>
              </p>
            )}
            <h3>Evidence</h3>
            {cs.evidence.length > 0 ? (
              <ul className="evidence">
                {cs.evidence.map((e) => (
                  <li key={e.label}>
                    <strong>{e.label}</strong>
                    <span>{e.detail}</span>
                    {e.source && (
                      <a href={e.source} {...EXTERNAL_LINK_PROPS}>
                        Source
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                <Placeholder>Evidence pending</Placeholder>
              </p>
            )}
            <h3>Screenshots and media</h3>
            {p.media.length > 0 ? (
              <div className="media-grid">
                {p.media.map((m) => (
                  <MediaFigure key={m.src} item={m} />
                ))}
              </div>
            ) : (
              <p>
                <Placeholder>No screenshots or media have been supplied yet</Placeholder>
              </p>
            )}
          </section>

          <section id="limitations" className="block">
            <h2>Limitations and future improvements</h2>
            <h3>Limitations</h3>
            {cs.limitations.length > 0 ? (
              <ul className="plain plain--spaced">
                {cs.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : (
              <p>
                <Placeholder>Limitations pending. They must be stated before this page is final.</Placeholder>
              </p>
            )}
            <h3>Future improvements</h3>
            {cs.future.length > 0 ? (
              <ul className="plain plain--spaced">
                {cs.future.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">None are documented for this project. Nothing has been proposed on its behalf.</p>
            )}
          </section>

          <footer className="case__foot">
            {prev ? (
              <Link href={`/projects/${prev.slug}`} className="btn btn--ghost">
                Previous: {prev.name}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/projects/${next.slug}`} className="btn btn--ghost">
                Next: {next.name}
              </Link>
            )}
          </footer>
        </main>
      </div>
    </div>
  );
}
