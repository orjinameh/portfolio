/** Custom GLSL materials. Each fragment shader ends with the colour-space and tone-mapping includes so it renders correctly with or without post-processing. */
import * as THREE from "three";
import { COLORS, hdr } from "./kit";

const TAIL = "#include <tonemapping_fragment>\n#include <colorspace_fragment>";

export const skyMaterial = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 }, uLight: { value: 0 } },
    vertexShader: `varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform float uTime; uniform float uLight;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 zenith = vec3(0.010, 0.014, 0.024);
  vec3 mid = vec3(0.040, 0.046, 0.062);
  vec3 horizon = mix(vec3(0.10, 0.055, 0.02), vec3(0.30, 0.15, 0.045), uLight);
  vec3 col = mix(horizon, mid, smoothstep(0.0, 0.2, h));
  col = mix(col, zenith, smoothstep(0.16, 0.75, h));
  vec2 g = floor(vDir.xz / max(vDir.y + 0.3, 0.06) * 80.0);
  float s = step(0.9968, hash(g)) * smoothstep(0.08, 0.4, h);
  col += vec3(s) * (0.55 + 0.45 * sin(uTime * 1.7 + hash(g) * 40.0));
  gl_FragColor = vec4(col, 1.0);
  ${TAIL}
}`,
  });

/** Additive grid and ring overlay laid just above a floor. */
export const gridMaterial = (cx: number, cz: number, radius: number, hex: string = COLORS.amber): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: hdr(hex, 1.0) }, uCenter: { value: new THREE.Vector2(cx, cz) }, uR: { value: radius }, uTime: { value: 0 }, uGain: { value: 1 } },
    vertexShader: `varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform vec3 uColor; uniform vec2 uCenter; uniform float uR; uniform float uTime; uniform float uGain;
void main(){
  vec2 p = vW.xz - uCenter;
  float r = length(p);
  vec2 q = p / 2.0;
  vec2 gr = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(0.0001));
  float line = 1.0 - min(min(gr.x, gr.y), 1.0);
  float major = 1.0 - min(min(abs(fract(p.x / 10.0 - 0.5) - 0.5) / max(fwidth(p.x / 10.0), 0.0001), abs(fract(p.y / 10.0 - 0.5) - 0.5) / max(fwidth(p.y / 10.0), 0.0001)), 1.0);
  float ring = 1.0 - min(abs(fract(r / 6.0 - 0.5) - 0.5) / max(fwidth(r / 6.0), 0.0001), 1.0);
  float fade = smoothstep(uR, uR * 0.35, r);
  float pulse = 0.65 + 0.35 * sin(r * 0.35 - uTime * 0.9);
  float a = (line * 0.10 + major * 0.22 + ring * 0.30 * pulse) * fade * uGain;
  gl_FragColor = vec4(uColor * a, a);
  ${TAIL}
}`,
  });

/** Edge pulses for lattices and meshes: LineSegments with aT (0..1 along the edge) and aSeed attributes. */
export const pulseMaterial = (hex: string = COLORS.cyan, speed = 0.28): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(hex) }, uBoost: { value: 1 }, uSpeed: { value: speed } },
    vertexShader: `attribute float aT; attribute float aSeed; varying float vT; varying float vS;
void main(){ vT = aT; vS = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vT; varying float vS; uniform float uTime; uniform vec3 uColor; uniform float uBoost; uniform float uSpeed;
void main(){
  float head = fract(uTime * uSpeed + vS);
  float d = abs(vT - head);
  float glow = smoothstep(0.2, 0.0, d);
  float a = (0.16 + glow * 0.9) * uBoost;
  gl_FragColor = vec4(uColor * (0.55 + glow * 2.6) * uBoost, a);
  ${TAIL}
}`,
  });

/** Soft volumetric light shaft on an open cylinder or cone (fades with uv.y). */
export const beamMaterial = (hex: string = COLORS.warm, intensity = 0.22): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(hex) }, uI: { value: intensity }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uI; uniform float uTime;
void main(){
  float f = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6);
  float flick = 0.9 + 0.1 * sin(uTime * 0.7 + vUv.x * 12.0);
  float a = uI * f * flick;
  gl_FragColor = vec4(uColor * a, a);
  ${TAIL}
}`,
  });

/** A moving scan band across a plane (uv.x) or a fan. */
export const scanMaterial = (hex: string = COLORS.amber): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: hdr(hex, 1.0) }, uTime: { value: 0 }, uSpeed: { value: 0.25 }, uGain: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uTime; uniform float uSpeed; uniform float uGain;
void main(){
  float pos = fract(uTime * uSpeed);
  float band = smoothstep(0.08, 0.0, abs(vUv.x - pos));
  float trail = smoothstep(0.0, 0.5, pos - vUv.x) * smoothstep(0.5, 0.0, pos - vUv.x) * 0.0;
  float edge = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  float a = (band + trail + 0.04) * edge * uGain;
  gl_FragColor = vec4(uColor * a, a);
  ${TAIL}
}`,
  });

/** Radial pool of light on the ground (additive decal). */
export const poolMaterial = (hex: string = COLORS.amber, gain = 0.5): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(hex) }, uGain: { value: gain } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uGain;
void main(){
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.2) * uGain;
  gl_FragColor = vec4(uColor * a, a);
  ${TAIL}
}`,
  });
