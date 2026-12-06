"use client";
/**
 * The 3D world: builds the facility in stages, runs the camera director (arrival dolly or scroll tour), lights,
 * post-processing, picking and adaptive quality. Loaded with next/dynamic (client only); the three wings are
 * code-split and built one after another once the hall is ready.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ENV_IDS, zoneAt } from "./layout";
import type { EnvId, HomeId, ZoneId } from "./layout";
import { damp, mixPose, smooth, smoother } from "./math";
import type { Pose, V3 } from "./math";
import { evaluateIntro } from "./intro";
import { runtime } from "./runtime";
import type { Tour } from "./tour";
import { createLib } from "./gfx/kit";
import type { Built, FrameCtx, HitTarget, Lib, Machine, Quality } from "./gfx/kit";
import { buildExterior } from "./gfx/exterior";
import { buildHall } from "./gfx/hall";
import { buildInstallation } from "./gfx/installation";
import { LightRig } from "./gfx/lighting";
import type { TerminalSpec } from "./gfx/terminal";
import { getState, setState } from "@/experience/store";

export interface WorldProject extends TerminalSpec {
  home: HomeId;
}
export interface WorldProps {
  quality: Quality;
  tour: Tour;
  projects: WorldProject[];
  gateNames: Record<EnvId, { code: string; name: string }>;
  galleryName: string;
  exposure: number;
  onGate: (env: EnvId) => void;
  onProject: (slug: string) => void;
  onReady: () => void;
  onError: (e: unknown) => void;
}

const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
const idle = (): Promise<void> =>
  new Promise((r) => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(() => r(), { timeout: 1200 });
    else setTimeout(r, 120);
  });

function WorldRoot(props: WorldProps) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const setDpr = useThree((s) => s.setDpr);

  const pr = useRef(props);
  pr.current = props;
  const reg = useRef<{ machines: Machine[]; hits: HitTarget[] }>({ machines: [], hits: [] });
  const built = useRef(false);
  const rig = useRef<LightRig | null>(null);
  const composer = useRef<EffectComposer | null>(null);
  const bloom = useRef<UnrealBloomPass | null>(null);
  const st = useRef({ zone: "exterior" as ZoneId, station: -1, frames: 0, accum: 0, snapped: false });
  const ctx = useRef<FrameCtx | null>(null);
  const tmp = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3() });

  /* ---- build the world in stages ---- */
  useEffect(() => {
    let cancelled = false;
    const disposers: Array<() => void> = [];
    const r = reg.current;
    runtime.invalidate = invalidate;
    (async () => {
      try {
        const q = pr.current.quality;
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = pr.current.exposure;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        setState({ loadStage: "Calibrating materials", loadProgress: 0.08 });
        await frame();
        if (cancelled) return;
        if (typeof document !== "undefined" && document.fonts) await document.fonts.ready;
        if (cancelled) return;
        const lib: Lib = createLib(gl, q);
        disposers.push(() => lib.dispose());
        scene.environment = lib.env;
        scene.environmentIntensity = 0.8;
        scene.background = new THREE.Color(0x07080a);
        scene.fog = new THREE.FogExp2(0x0a0b0d, 0.006);
        disposers.push(() => {
          scene.environment = null;
          scene.fog = null;
        });
        const add = (b: Built) => {
          scene.add(b.root);
          r.machines.push(...b.machines);
          r.hits.push(...b.hits);
          disposers.push(() => {
            scene.remove(b.root);
            b.dispose();
          });
        };
        const lights = new LightRig(q);
        scene.add(lights.group);
        rig.current = lights;
        disposers.push(() => {
          scene.remove(lights.group);
          rig.current = null;
        });

        setState({ loadStage: "Raising the facility", loadProgress: 0.25 });
        add(buildExterior(lib, q));
        await frame();
        if (cancelled) return;

        setState({ loadStage: "Machining the central hall", loadProgress: 0.5 });
        const p = pr.current;
        add(
          buildHall(lib, q, {
            gallery: p.projects.filter((x) => x.home === "hall"),
            gateNames: p.gateNames,
            galleryName: p.galleryName,
            onGate: (e) => pr.current.onGate(e),
            onProject: (s) => pr.current.onProject(s),
            getZone: () => getState().zone,
          }),
        );
        await frame();
        if (cancelled) return;

        setState({ loadStage: "Assembling the Meridian Engine", loadProgress: 0.7 });
        add(buildInstallation(lib, q));
        await frame();
        if (cancelled) return;

        if (q.bloom) {
          const c = new EffectComposer(gl);
          c.addPass(new RenderPass(scene, camera));
          const b = new UnrealBloomPass(new THREE.Vector2(size.width, size.height), 0.5, 0.55, 0.92);
          c.addPass(b);
          c.addPass(new OutputPass());
          c.setSize(size.width, size.height);
          composer.current = c;
          bloom.current = b;
          disposers.push(() => {
            c.dispose();
            composer.current = null;
            bloom.current = null;
          });
        }

        setState({ loadStage: "Compiling shaders", loadProgress: 0.88 });
        try {
          await gl.compileAsync(scene, camera);
        } catch {
          gl.compile(scene, camera);
        }
        if (cancelled) return;
        built.current = true;
        setState({ loadStage: "Ready", loadProgress: 1 });
        pr.current.onReady();

        // wings: code-split, built one by one when the browser is idle
        const { buildWing } = await import("./gfx/wings");
        for (const env of ENV_IDS) {
          await idle();
          if (cancelled) return;
          const bays = pr.current.projects.filter((x) => x.home === env);
          add(buildWing(lib, q, { env, bays, onProject: (s) => pr.current.onProject(s) }));
          setState({ wingsReady: { ...getState().wingsReady, [env]: true } });
          runtime.invalidate();
        }
      } catch (e) {
        if (!cancelled) pr.current.onError(e);
      }
    })();
    return () => {
      cancelled = true;
      built.current = false;
      disposers.reverse().forEach((d) => d());
      r.machines.length = 0;
      r.hits.length = 0;
      setState({ wingsReady: { physical: false, autonomous: false, trust: false } });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);

  useEffect(() => {
    composer.current?.setSize(size.width, size.height);
    bloom.current?.setSize(size.width, size.height);
  }, [size]);

  /* ---- picking and pointer parallax ---- */
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pick = (e: MouseEvent): HitTarget | null => {
      const s = getState();
      if (s.phase !== "tour" || s.menuOpen || s.transit) return null;
      const rect = el.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const live = reg.current.hits.filter((h) => h.enabled());
      const hit = ray.intersectObjects(
        live.map((h) => h.proxy),
        false,
      )[0];
      return hit ? live.find((h) => h.proxy === hit.object) ?? null : null;
    };
    const onMove = (e: PointerEvent) => {
      runtime.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      runtime.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
      if (e.pointerType !== "mouse") return;
      const h = pick(e);
      el.style.cursor = h ? "pointer" : "";
      runtime.hover = h && h.kind === "terminal" ? h.id : null;
      const cur = getState().hover;
      if (!h) {
        if (cur) setState({ hover: null });
      } else if (!cur || cur.id !== h.id) setState({ hover: { id: h.id, label: h.label, kind: h.kind } });
      if (getState().reduced) runtime.invalidate();
    };
    const onLeave = () => {
      runtime.hover = null;
      setState({ hover: null });
    };
    const onClick = (e: MouseEvent) => {
      const h = pick(e);
      if (h) h.select();
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("click", onClick);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("click", onClick);
    };
  }, [gl, camera]);

  /* ---- camera director, machines and lights ---- */
  useFrame((state, rawDt) => {
    if (!built.current) return;
    const dt = Math.min(rawDt, 0.1);
    const rt = runtime;
    const { tour, quality: q } = pr.current;
    const s = st.current;
    const t = rt.frozenTime ?? state.clock.elapsedTime;
    let pose: Pose;
    let stationIdx = s.station;
    if (rt.mode === "intro") {
      pose = evaluateIntro(rt.introT);
    } else {
      let cap = 1;
      const ready = getState().wingsReady;
      for (const env of ENV_IDS) {
        if (!ready[env]) {
          const o = tour.offsets[`env:${env}`];
          if (o !== undefined) cap = Math.min(cap, o - 0.012);
        }
      }
      const tgt = Math.min(rt.target, cap);
      const waiting = rt.target > cap + 0.004;
      if (waiting !== getState().waiting) setState({ waiting });
      rt.progress = q.reduced ? tgt : damp(rt.progress, tgt, 4.2, dt);
      const sample = tour.evaluate(rt.progress);
      pose = sample.pose;
      stationIdx = sample.station;
    }
    if (rt.inspect > 0.001 && rt.inspectPose) pose = mixPose(pose, rt.inspectPose, smooth(rt.inspect));
    if (rt.dive > 0.001 && rt.divePose) pose = mixPose(pose, rt.divePose, smoother(rt.dive));

    const m = tmp.current;
    m.pos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    m.tgt.set(pose.target[0], pose.target[1], pose.target[2]);
    if (!q.reduced) {
      const calm = 1 - Math.max(rt.inspect, rt.dive);
      m.dir.subVectors(m.tgt, m.pos).normalize();
      m.right.crossVectors(m.dir, m.up).normalize();
      const px = rt.pointer.x * calm;
      const py = rt.pointer.y * calm;
      m.pos.addScaledVector(m.right, px * 0.35).addScaledVector(m.up, py * 0.18 + Math.sin(t * 0.6) * 0.03);
      m.tgt.addScaledVector(m.right, px * 0.9).addScaledVector(m.up, py * 0.5);
    }
    camera.position.copy(m.pos);
    camera.lookAt(m.tgt);
    const cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(cam.fov - pose.fov) > 0.01) {
      cam.fov = pose.fov;
      cam.updateProjectionMatrix();
    }

    const zone = zoneAt(pose.pos as V3);
    if (zone !== s.zone) {
      s.zone = zone;
      setState({ zone });
    }
    if (rt.mode === "tour" && stationIdx !== s.station) {
      s.station = stationIdx;
      const stn = tour.stations[stationIdx];
      if (stn) setState({ stationId: stn.id });
    }
    const fi = tour.stations[stationIdx]?.focus ?? null;
    rt.focus.sense = damp(rt.focus.sense, fi === "sense" ? 1 : 0, 3, dt);
    rt.focus.think = damp(rt.focus.think, fi === "think" ? 1 : 0, 3, dt);
    rt.focus.verify = damp(rt.focus.verify, fi === "verify" ? 1 : 0, 3, dt);

    const lights = rig.current;
    if (lights) {
      const power = rt.mode === "intro" ? rt.introLight : 1;
      if (!s.snapped) {
        lights.snap(zone, power);
        s.snapped = true;
      }
      lights.update(zone, dt, power);
    }
    if (scene.fog) {
      const fog = scene.fog as THREE.FogExp2;
      fog.density = damp(fog.density, zone === "exterior" ? 0.0055 : 0.0105, 1.5, dt);
    }

    let c = ctx.current;
    if (!c) {
      c = { t, dt, cam: camera, q, rt, zone };
      ctx.current = c;
    }
    c.t = t;
    c.dt = dt;
    c.q = q;
    c.zone = zone;
    for (const mc of reg.current.machines) mc.update(c);

    // adaptive quality: shed bloom, then resolution, if frames stay slow
    if (!q.reduced && state.clock.elapsedTime > 5) {
      s.frames++;
      s.accum += rawDt;
      if (s.frames >= 150) {
        const avg = s.accum / s.frames;
        if (avg > 0.036) {
          if (composer.current) {
            composer.current.dispose();
            composer.current = null;
            bloom.current = null;
          } else if (gl.getPixelRatio() > 1) {
            setDpr(1);
          }
        }
        s.frames = 0;
        s.accum = 0;
      }
    }
  }, -2);

  useFrame(() => {
    const c = composer.current;
    if (c) c.render();
    else gl.render(scene, camera);
  }, 1);

  return null;
}

export default function WorldCanvas(props: WorldProps) {
  const q = props.quality;
  return (
    <Canvas
      frameloop={q.reduced ? "demand" : "always"}
      dpr={q.dpr}
      gl={{ antialias: q.antialias, powerPreference: "high-performance", alpha: false, stencil: false }}
      camera={{ fov: 46, near: 0.1, far: 1500, position: [0, 5.2, 98] }}
      style={{ position: "fixed", inset: 0 }}
      onCreated={({ gl }: { gl: THREE.WebGLRenderer }) => {
        gl.domElement.style.touchAction = "pan-y";
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          props.onError(new Error("WebGL context lost"));
        });
      }}
    >
      <WorldRoot {...props} />
    </Canvas>
  );
}
