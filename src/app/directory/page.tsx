import type { Metadata } from "next";
import Link from "next/link";
import { Placeholder } from "@/components/Placeholder";
import { EXTERNAL_LINK_PROPS, getLens, getLenses, getProjectsByLens, profile, site } from "@/lib/content";

export const metadata: Metadata = {
  title: "Conventional view",
  description: "Every environment, project and contact link of The Engineering Frontier as a plain page.",
};

export default function Directory() {
  return (
    <div className="page">
      <header className="page__head">
        <p className="page__kicker">{site.facility}</p>
        <h1>{site.name}</h1>
        <p className="page__lede">{site.tagline}</p>
        <div className="actions">
          <Link href="/" className="btn btn--primary">
            Enter the 3D facility
          </Link>
        </div>
      </header>

      <main>
        <section className="block" aria-labelledby="narrative">
          <h2 id="narrative">Sense, think, verify</h2>
          <dl className="decisions">
            {site.narrative.map((n) => (
              <div key={n.id}>
                <dt>{n.label}</dt>
                <dd>{n.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        {getLenses().map((l) => (
          <section key={l.id} className="block" aria-labelledby={`lens-${l.id}`}>
            <h2 id={`lens-${l.id}`}>{l.name}</h2>
            <p>{l.summary}</p>
            <p className="muted">{l.disciplines.join(", ")}</p>
            <ul className="cards">
              {getProjectsByLens(l.id).map((p) => (
                <li key={p.slug} className="card">
                  <h3>
                    <Link href={`/projects/${p.slug}`}>{p.name}</Link>
                  </h3>
                  <p>{p.tagline ?? <Placeholder>Description pending</Placeholder>}</p>
                  <p className="badge" data-kind={p.deployment.kind}>
                    {p.deployment.label}
                  </p>
                  {p.home !== l.id && <p className="muted">Installed in {p.home === "hall" ? "the Integrated Experiences gallery" : getLens(p.home).name}.</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="block" aria-labelledby="engineer">
          <h2 id="engineer">The engineer</h2>
          <p className="page__name">{profile.name ?? <Placeholder>Name pending</Placeholder>}</p>
          <p>{profile.title}</p>
          <p>{profile.background.summary ?? <Placeholder>Background pending</Placeholder>}</p>
          <ul className="plain">
            {profile.capabilities.map((c) => (
              <li key={c.label}>{c.label}</li>
            ))}
          </ul>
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
            <p>
              <Placeholder>LinkedIn and contact email not supplied yet. Add them in content/profile.json.</Placeholder>
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
