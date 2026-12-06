/** Content model. Everything shown about a project comes from `content/projects/*.json`. */
import type { EnvId, HomeId } from "@/world/layout";

export type { EnvId, HomeId };
export type LensId = EnvId | "integrated";
export const LENS_IDS: readonly LensId[] = ["physical", "autonomous", "trust", "integrated"];

/** What kind of exhibit the 3D installation for a project is built as. */
export type ExhibitId =
  | "vision"
  | "embedded"
  | "roads"
  | "agents"
  | "tug"
  | "duel"
  | "arena"
  | "mesh"
  | "quiet"
  | "grants"
  | "generic";

export type CapabilityStatus = "working" | "tested" | "testnet" | "simulated" | "unverified" | "proposed";
export type DeploymentKind = "live" | "testnet" | "prototype" | "tool" | "source-only" | "pending";

export interface ProjectLinks {
  repository: string | null;
  live: string | null;
  demo: string | null;
}
export interface MediaItem {
  type: "screenshot" | "diagram" | "photo" | "video" | "test-evidence";
  src: string;
  alt: string;
  caption: string | null;
}
export interface ArchNode {
  id: string;
  label: string;
  layer: number;
  kind?: "physical" | "compute" | "trust" | "interface" | "service";
}
export interface ArchEdge {
  from: string;
  to: string;
  label?: string;
}
export interface Capability {
  label: string;
  status: CapabilityStatus;
  note?: string | null;
}
export interface Decision {
  decision: string;
  rationale: string;
}
export interface EvidenceItem {
  label: string;
  detail: string;
  source: string | null;
}

export interface CaseStudy {
  problem: string | null;
  objective: string | null;
  architecture: { summary: string | null; nodes: ArchNode[]; edges: ArchEdge[] };
  implementation: string[];
  decisions: Decision[];
  demonstration: string | null;
  capabilities: Capability[];
  evidence: EvidenceItem[];
  limitations: string[];
  future: string[];
}

export interface Project {
  slug: string;
  name: string;
  order: number;
  /** Where the project's single canonical installation stands: a wing, or the central hall gallery. */
  home: HomeId;
  /** Browsing lenses the project appears under (always includes its wing). */
  lenses: LensId[];
  exhibit: ExhibitId;
  tagline: string | null;
  summary: string | null;
  deployment: { kind: DeploymentKind; label: string };
  technologies: string[];
  links: ProjectLinks;
  testInstructions: string[] | null;
  thumbnail: string | null;
  media: MediaItem[];
  caseStudy: CaseStudy;
  /** Where the facts on this page were read from. */
  sources: string[];
  /** Plain-language note on what is still missing (shown on the page when set). */
  pending: string | null;
}

export interface Narrative {
  id: "sense" | "think" | "verify";
  label: string;
  text: string;
}
export interface LensDef {
  id: LensId;
  name: string;
  code: string;
  narrative: "sense" | "think" | "verify" | "all";
  summary: string;
  disciplines: string[];
}
export interface SiteContent {
  name: string;
  facility: string;
  tagline: string;
  description: string;
  narrative: Narrative[];
  installation: { name: string; summary: string };
  lenses: LensDef[];
}
export interface Profile {
  name: string | null;
  title: string;
  background: { discipline: string; institution: string | null; summary: string | null };
  philosophy: string;
  capabilities: { label: string; stage: "sense" | "think" | "verify" | "all" }[];
  links: { github: string | null; linkedin: string | null; email: string | null };
}
