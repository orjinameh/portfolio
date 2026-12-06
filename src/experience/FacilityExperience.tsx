"use client";
/**
 * Client root of the home page. Owns the experience controller: environment detection, the arrival
 * timeline, the scroll tour (GSAP ScrollTrigger), direct navigation, project inspection and the
 * transition into case studies. Per-frame values live in `world/runtime`; discrete state in the store.
 */
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { bayMap, galleryList, getLens, getProject, getProjects } from "@/lib/content";
import { bayPose, galleryPose } from "@/world/layout";
import type { EnvId } from "@/world/layout";
import { clamp } from "@/world/math";
import { INTRO_SECONDS, introDoorU } from "@/world/intro";
import { detectQuality } from "@/world/quality";
import type { Quality } from "@/world/quality";
import { runtime } from "@/world/runtime";
import { buildTour } from "@/world/tour";
import type { Tour } from "@/world/tour";
import type { WorldProject } from "@/world/WorldCanvas";
import { ShutterView } from "@/components/Shutter";
import { useTransition } from "@/components/TransitionProvider";
import { getState, resetState, setState, useExperience } from "./store";
import { ZONE_LABEL, stationForDestination } from "./captions";
import { CaptionBlock, Dock, Hint, LoadingScreen, Rail, TopBar } from "./Hud";
import { Fallback, MenuPanel, ProfilePanel, ProjectPanel } from "./Panels";
import type { LensId } from "@/lib/types";

const WorldCanvas = dynamic(() => import("@/world/WorldCanvas"), { ssr: false });

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const ls = {
  get: (k: string): string | null => {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string): void => {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      /* storage can be unavailable (private mode); the experience still works */
    }
  },
};
const maxScroll = (): number => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

function projectPoses(slug: string) {
  const p = getProject(slug);
  if (!p) return null;
  if (p.home === "hall") return galleryPose(Math.max(0, galleryList().indexOf(slug)));
  return bayPose(p.home, Math.max(0, bayMap()[p.home].indexOf(slug)));
}

export default function FacilityExperience() {
  const { go } = useTransition();
  const webgl = useExperience((s) => s.webgl);
  const reduced = useExperience((s) => s.reduced);
  const ready = useExperience((s) => s.ready);
  const phase = useExperience((s) => s.phase);
  const zone = useExperience((s) => s.zone);
  const transit = useExperience((s) => s.transit);
  const [q, setQ] = useState<Quality | null>(null);
  const [exposure, setExposure] = useState(1.1);
  const tour = useMemo<Tour | null>(() => (q ? buildTour({ bays: bayMap(), gallery: galleryList(), mobile: q.mobile }) : null), [q]);
  const tourRef = useRef<Tour | null>(null);
  tourRef.current = tour;
  const proxyRef = useRef<HTMLDivElement>(null);
  const introTl = useRef<gsap.core.Timeline | null>(null);
  const scrollAtOpen = useRef(0);

  const worldProjects = useMemo<WorldProject[]>(
    () =>
      getProjects().map((p) => ({
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        place: p.home === "hall" ? "Integrated Experiences" : getLens(p.home).name,
        deployment: p.deployment.label,
        pending: p.pending !== null,
        exhibit: p.exhibit,
        lenses: p.lenses,
        home: p.home,
      })),
    [],
  );
  const gateNames = useMemo(() => {
    const out = {} as Record<EnvId, { code: string; name: string }>;
    for (const e of ["physical", "autonomous", "trust"] as EnvId[]) out[e] = { code: getLens(e).code, name: getLens(e).name };
    return out;
  }, []);

  /* ---------- controller (functions read refs and the store, so they never go stale) ---------- */
  const cover = (label: string, mid: () => void) => {
    const fast = getState().reduced;
    setState({ transit: label });
    window.setTimeout(
      () => {
        mid();
        window.setTimeout(() => setState({ transit: null }), fast ? 30 : 170);
      },
      fast ? 60 : 520,
    );
  };

  const animate = (to: Partial<{ inspect: number; dive: number }>, duration: number) => {
    gsap.killTweensOf(runtime, "inspect,dive");
    if (getState().reduced) {
      Object.assign(runtime, to);
      runtime.invalidate();
      return;
    }
    gsap.to(runtime, { ...to, duration, ease: "power2.out" });
  };

  const unlockScroll = () => {
    if (!getState().reduced) document.documentElement.classList.remove("ef-locked");
  };

  const startTour = (stationId: string | null) => {
    const t = tourRef.current;
    if (!t) return;
    const rt = runtime;
    rt.mode = "tour";
    rt.introT = 1;
    rt.introLight = 1;
    rt.doorUnlock = 1;
    rt.doorOpen = 1;
    const id = stationId && t.offsets[stationId] !== undefined ? stationId : "hall";
    const p = stationId ? t.offsets[id] : 0;
    setState({ phase: "tour", stationId: id, ready: true });
    unlockScroll();
    window.requestAnimationFrame(() => {
      if (!getState().reduced) {
        window.scrollTo(0, p * maxScroll());
        ScrollTrigger.refresh();
      }
      rt.target = p;
      rt.progress = p;
      rt.invalidate();
    });
  };

  const playIntro = () => {
    const rt = runtime;
    rt.mode = "intro";
    rt.introT = 0;
    rt.introLight = 0;
    rt.doorUnlock = 0;
    rt.doorOpen = 0;
    document.documentElement.classList.add("ef-locked");
    window.scrollTo(0, 0);
    setState({ phase: "intro", stationId: "hall", ready: true });
    const T = INTRO_SECONDS;
    const doorT = introDoorU() * T;
    introTl.current?.kill();
    const tl = gsap.timeline({
      delay: 0.5,
      onComplete: () => {
        ls.set("ef.intro", "1");
        startTour(null);
      },
    });
    tl.to(rt, { introLight: 1, duration: 3.4, ease: "power1.inOut" }, 1.0);
    tl.to(rt, { doorUnlock: 1, duration: 1.2, ease: "none" }, Math.max(2.5, doorT - 6.2));
    tl.to(rt, { doorOpen: 1, duration: 3.2, ease: "power2.inOut" }, Math.max(3.8, doorT - 4.4));
    tl.to(rt, { introT: 1, duration: T, ease: "none" }, 0);
    introTl.current = tl;
  };

  const onReady = () => {
    const at = new URLSearchParams(window.location.search).get("at");
    const dest = at ? stationForDestination(at) : null;
    if (getState().reduced || dest || ls.get("ef.intro") === "1") startTour(dest);
    else playIntro();
  };

  const skipIntro = () => {
    cover("", () => {
      introTl.current?.progress(1);
    });
  };

  const closeProject = () => {
    if (!getState().selected) return;
    runtime.selected = null;
    setState({ selected: null });
    animate({ inspect: 0, dive: 0 }, 0.6);
  };

  const goStation = (stationId: string, opts: { open?: string } = {}) => {
    const t = tourRef.current;
    if (!t || getState().phase === "boot") return;
    if (getState().phase === "intro") introTl.current?.progress(1);
    const p = t.offsets[stationId];
    if (p === undefined) return;
    closeProject();
    setState({ menuOpen: false });
    const idx = t.indexOf(stationId);
    const cur = Math.max(0, t.indexOf(getState().stationId));
    const finish = () => {
      if (opts.open) openProject(opts.open, true);
    };
    const jump = () => {
      if (!getState().reduced) {
        window.scrollTo(0, p * maxScroll());
        ScrollTrigger.update();
      }
      runtime.target = p;
      runtime.progress = p;
      setState({ stationId });
      runtime.invalidate();
    };
    if (getState().reduced) {
      jump();
      finish();
      return;
    }
    if (Math.abs(idx - cur) > 3) {
      const st = t.stations[idx];
      const label = st.kind === "bay" ? getProject(st.slug ?? "")?.name ?? "" : st.env ? getLens(st.env).name : st.id === "profile" ? "Observation centre" : "Central hall";
      cover(label, jump);
      window.setTimeout(finish, 1000);
      return;
    }
    gsap.to(window, { scrollTo: { y: p * maxScroll(), autoKill: true }, duration: clamp(0.9 + Math.abs(idx - cur) * 0.5, 1, 3), ease: "power2.inOut", onComplete: finish });
  };

  const goDest = (dest: string) => {
    if (dest === "gallery") {
      const first = galleryList()[0];
      if (first) goStation(`bay:${first}`);
      return;
    }
    const st = stationForDestination(dest);
    if (st) goStation(st);
  };

  function openProject(slug: string, arrived = false) {
    const t = tourRef.current;
    const p = getProject(slug);
    if (!t || !p) return;
    const id = `bay:${slug}`;
    const here = Math.abs(runtime.target - (t.offsets[id] ?? -1)) < 0.01;
    if (!here && !arrived) {
      goStation(id, { open: slug });
      return;
    }
    const poses = projectPoses(slug);
    if (!poses) return;
    runtime.inspectPose = { pos: poses.inspectCam, target: poses.inspectLook, fov: 42 };
    runtime.divePose = { pos: poses.diveCam, target: poses.inspectLook, fov: 36 };
    runtime.selected = slug;
    scrollAtOpen.current = window.scrollY;
    setState({ selected: slug, menuOpen: false, stationId: id });
    animate({ inspect: 1 }, 0.9);
  }

  const explore = (slug: string, hash = "") => {
    const p = getProject(slug);
    if (!p) return;
    const href = `/projects/${slug}${hash}`;
    if (getState().reduced) {
      go(href, p.name);
      return;
    }
    gsap.to(runtime, { dive: 1, duration: 0.85, ease: "power2.in" });
    window.setTimeout(() => go(href, p.name), 620);
  };

  const setLens = (l: LensId | null) => {
    runtime.lens = l;
    setState({ lens: l });
    runtime.invalidate();
  };

  const toggleMotion = () => {
    ls.set("ef.motion", getState().reduced ? "full" : "reduced");
    window.location.reload();
  };
  const replay = () => {
    ls.set("ef.intro", "0");
    closeProject();
    setState({ menuOpen: false });
    playIntro();
  };

  // Keep the latest controller reachable from callbacks created once (3D canvas, ScrollTrigger).
  const api = useRef({ onReady, goStation, openProject, closeProject });
  api.current = { onReady, goStation, openProject, closeProject };

  /* ---------- lifecycle ---------- */
  useEffect(() => {
    resetState();
    Object.assign(runtime, { introT: 0, introLight: 0, doorUnlock: 0, doorOpen: 0, mode: "intro", target: 0, progress: 0, inspect: 0, dive: 0, inspectPose: null, divePose: null, lens: null, hover: null, selected: null, frozenTime: null });
    const sys = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ov = ls.get("ef.motion");
    const isReduced = ov ? ov === "reduced" : sys;
    const quality = detectQuality(isReduced);
    let gl = false;
    try {
      const c = document.createElement("canvas");
      gl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      gl = false;
    }
    const ex = parseFloat(new URLSearchParams(window.location.search).get("exposure") ?? "");
    if (Number.isFinite(ex)) setExposure(clamp(ex, 0.4, 2.5));
    if (isReduced) runtime.frozenTime = 4.2;
    document.documentElement.classList.add("ef-locked");
    setState({ reduced: isReduced, tier: quality.tier, webgl: gl ? "ok" : "unsupported" });
    setQ(quality);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (getState().menuOpen) setState({ menuOpen: false });
      else api.current.closeProject();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("ef-locked");
      introTl.current?.kill();
      gsap.killTweensOf(runtime);
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  useEffect(() => {
    if (phase !== "tour" || reduced || !tour || !proxyRef.current) return;
    const st = ScrollTrigger.create({
      trigger: proxyRef.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self: { progress: number }) => {
        runtime.target = self.progress;
        if (getState().selected && Math.abs(window.scrollY - scrollAtOpen.current) > 90) api.current.closeProject();
      },
    });
    ScrollTrigger.refresh();
    return () => st.kill();
  }, [phase, reduced, tour]);

  const fallbackReason = webgl === "unsupported" ? "unsupported" : webgl === "error" ? "error" : null;

  return (
    <div className="experience" data-phase={phase} data-reduced={reduced ? "true" : "false"}>
      {q && tour && webgl === "ok" && (
        <WorldCanvas
          quality={q}
          tour={tour}
          projects={worldProjects}
          gateNames={gateNames}
          galleryName="Integrated Experiences"
          exposure={exposure}
          onGate={(env) => api.current.goStation(`env:${env}`)}
          onProject={(slug) => api.current.openProject(slug)}
          onReady={() => api.current.onReady()}
          onError={(e) => {
            console.error(e);
            setState({ webgl: "error" });
          }}
        />
      )}
      {!reduced && tour && ready && <div ref={proxyRef} className="scroll-proxy" style={{ height: `${(tour.total + 1) * 100}vh` }} aria-hidden="true" />}

      {fallbackReason ? (
        <Fallback reason={fallbackReason} />
      ) : (
        <>
          <TopBar onMenu={() => setState({ menuOpen: !getState().menuOpen })} onSkip={skipIntro} onHome={() => goDest("hall")} />
          {phase === "intro" && (
            <div className="intro-title" aria-hidden="true">
              <p>Research facility 01</p>
              <h1>The Engineering Frontier</h1>
            </div>
          )}
          <CaptionBlock />
          <Hint reduced={reduced} />
          {tour && <Rail tour={tour} onGoStation={(id) => goStation(id)} />}
          <Dock onGo={goDest} />
          <MenuPanel onClose={() => setState({ menuOpen: false })} onGoDestination={goDest} onOpenProject={(s) => openProject(s)} onLens={setLens} onReplay={replay} onToggleMotion={toggleMotion} />
          <ProjectPanel onClose={closeProject} onExplore={explore} onNeighbour={(s) => openProject(s)} />
          <ProfilePanel onHall={() => goDest("hall")} />
          <LoadingScreen onSkipToDirectory={() => (window.location.href = "/directory")} />
        </>
      )}
      <ShutterView closed={transit !== null} label={transit ?? ""} />
      <div className="sr-only" aria-live="polite">
        {phase === "tour" ? `Location: ${ZONE_LABEL(zone)}` : ""}
      </div>
    </div>
  );
}
