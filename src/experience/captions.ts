import { getLens, getProject, profile, site } from "@/lib/content";
import type { EnvId, ZoneId } from "@/world/layout";

export interface Caption {
  title: string;
  body: string;
}

export const ZONE_LABEL = (zone: ZoneId): string => {
  switch (zone) {
    case "exterior":
      return "Approach";
    case "entrance":
      return "Entrance";
    case "hall":
      return "Central hall";
    case "deck":
      return "Observation centre";
    default:
      return getLens(zone as EnvId).name;
  }
};

export function captionFor(stationId: string): Caption {
  const n = (id: "sense" | "think" | "verify") => site.narrative.find((x) => x.id === id);
  if (stationId === "hall")
    return {
      title: "Central engineering hall",
      body: `The ${site.installation.name} stands at the centre. Three wings lead off the hall, and a gallery of integrated experiences runs along its wall.`,
    };
  if (stationId === "sense" || stationId === "think" || stationId === "verify") {
    const x = n(stationId);
    return { title: x ? x.label : stationId, body: x ? x.text : "" };
  }
  if (stationId.startsWith("env:")) {
    const lens = getLens(stationId.slice(4) as EnvId);
    return { title: lens.name, body: `${lens.summary} ${lens.disciplines.join(", ")}.` };
  }
  if (stationId.startsWith("bay:")) {
    const p = getProject(stationId.slice(4));
    if (p) return { title: p.name, body: p.tagline ?? "Description pending." };
  }
  if (stationId === "profile")
    return { title: profile.name ?? "Engineer profile", body: profile.philosophy };
  return { title: site.name, body: site.tagline };
};

/** Station id for a destination key used in navigation and in ?at= deep links. */
export function stationForDestination(dest: string): string | null {
  if (dest === "hall" || dest === "profile" || dest === "sense" || dest === "think" || dest === "verify") return dest;
  if (dest === "physical" || dest === "autonomous" || dest === "trust") return `env:${dest}`;
  if (getProject(dest)) return `bay:${dest}`;
  return null;
}
export const DESTINATIONS: { id: string; label: string; station: string }[] = [
  { id: "hall", label: "Central hall", station: "hall" },
  { id: "physical", label: "Physical", station: "env:physical" },
  { id: "autonomous", label: "Autonomous", station: "env:autonomous" },
  { id: "trust", label: "Trust", station: "env:trust" },
  { id: "gallery", label: "Gallery", station: "" },
  { id: "profile", label: "Profile", station: "profile" },
];
