/**
 * Typed access to the structured content in /content. Server and client safe (JSON only).
 * To add or change a project, edit its JSON file and register it in PROJECT_FILES below.
 */
import siteJson from "@content/site.json";
import profileJson from "@content/profile.json";
import proofOfRep from "@content/projects/proof-of-rep.json";
import mediwatch from "@content/projects/mediwatch.json";
import stuntman from "@content/projects/stuntman.json";
import perpTugOfWar from "@content/projects/perp-tug-of-war.json";
import qorearena from "@content/projects/qorearena.json";
import dreamduel from "@content/projects/dreamduel.json";
import twinSignal from "@content/projects/twin-signal.json";
import wildroads from "@content/projects/wildroads.json";
import quietcheck from "@content/projects/quietcheck.json";
import milestoneGrants from "@content/projects/milestone-grants.json";
import { ENV_IDS } from "@/world/layout";
import type { EnvId } from "@/world/layout";
import type { HomeId, LensDef, LensId, Profile, Project, SiteContent } from "./types";
import { LENS_IDS } from "./types";

const PROJECT_FILES = [
  proofOfRep,
  mediwatch,
  stuntman,
  perpTugOfWar,
  qorearena,
  dreamduel,
  twinSignal,
  wildroads,
  quietcheck,
  milestoneGrants,
] as unknown as Project[];

const PROJECTS: Project[] = [...PROJECT_FILES].sort((a, b) => a.order - b.order);

export const site = siteJson as unknown as SiteContent;
export const profile = profileJson as unknown as Profile;

export const getProjects = (): Project[] => PROJECTS;
export const getProject = (slug: string): Project | undefined => PROJECTS.find((p) => p.slug === slug);
export const getProjectsByHome = (home: HomeId): Project[] => PROJECTS.filter((p) => p.home === home);
export const getProjectsByEnv = (env: EnvId): Project[] => getProjectsByHome(env);
export const getProjectsByLens = (lens: LensId): Project[] => PROJECTS.filter((p) => p.lenses.includes(lens));
export const getLens = (id: LensId): LensDef => site.lenses.find((l) => l.id === id) as LensDef;
export const getEnvDef = (id: EnvId): LensDef => getLens(id);
export const getLenses = (): LensDef[] => LENS_IDS.map((id) => getLens(id));

/** Slugs of the projects housed in each wing, in tour order. Drives the camera tour and the 3D bays. */
export const bayMap = (): Record<EnvId, string[]> => {
  const out = { physical: [], autonomous: [], trust: [] } as Record<EnvId, string[]>;
  for (const env of ENV_IDS) out[env] = getProjectsByEnv(env).map((p) => p.slug);
  return out;
};

/** Slugs of the Integrated Experiences gallery in the central hall. */
export const galleryList = (): string[] => getProjectsByHome("hall").map((p) => p.slug);

/** Neighbouring installations in the same place (for previous / next navigation). */
export const getNeighbours = (slug: string): { prev: Project | null; next: Project | null } => {
  const p = getProject(slug);
  if (!p) return { prev: null, next: null };
  const list = getProjectsByHome(p.home);
  const i = list.findIndex((x) => x.slug === slug);
  return { prev: i > 0 ? list[i - 1] : null, next: i >= 0 && i < list.length - 1 ? list[i + 1] : null };
};

/** Names of fields that still hold placeholders, for the on-page "content pending" notes. */
export const missingFields = (p: Project): string[] => {
  const m: string[] = [];
  if (!p.summary) m.push("summary");
  if (p.technologies.length === 0) m.push("technology labels");
  const c = p.caseStudy;
  if (!c.problem) m.push("problem");
  if (!c.objective) m.push("engineering objective");
  if (c.architecture.nodes.length === 0) m.push("architecture diagram");
  if (c.implementation.length === 0) m.push("implementation");
  if (c.decisions.length === 0) m.push("technical decisions");
  if (!c.demonstration) m.push("demonstration");
  if (c.evidence.length === 0) m.push("evidence");
  if (c.limitations.length === 0) m.push("limitations");
  if (p.media.length === 0) m.push("screenshots and media");
  return m;
};

export const EXTERNAL_LINK_PROPS = { target: "_blank", rel: "noopener noreferrer" } as const;
