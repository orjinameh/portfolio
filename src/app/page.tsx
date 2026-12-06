import Link from "next/link";
import FacilityExperience from "@/experience/FacilityExperience";
import { getLens, getLenses, getProjectsByLens, site } from "@/lib/content";

export default function Home() {
  return (
    <main>
      <FacilityExperience />
      {/* Crawlable, no-JavaScript and screen-reader route into the same content. */}
      <nav className="sr-only" aria-label="Conventional navigation">
        <h1>{site.name}</h1>
        <p>{site.tagline}</p>
        <ul>
          {getLenses().map((l) => (
            <li key={l.id}>
              {getLens(l.id).name}
              <ul>
                {getProjectsByLens(l.id).map((p) => (
                  <li key={p.slug}>
                    <Link href={`/projects/${p.slug}`}>{p.name}</Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <Link href="/directory">Open the conventional view</Link>
      </nav>
      <noscript>
        <div className="noscript">
          <p>The 3D facility needs JavaScript. The conventional view works without it.</p>
          <p>
            <a href="/directory">Open the conventional view</a>
          </p>
        </div>
      </noscript>
    </main>
  );
}
