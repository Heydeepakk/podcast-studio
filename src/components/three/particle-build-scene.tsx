"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import "./three-console";
import { isLiteDevice } from "./scene-controls";
import { useSceneTheme } from "./scene-theme";

/**
 * "Code becomes product" particle wall. Tens of thousands of points sit on a grid;
 * each one samples two textures: the code being typed and the product screenshot.
 * Typing lights up the particles under each glyph; deploying explodes them into a
 * swirling galaxy that reassembles as the live website. The cursor pushes them away.
 * Everything is driven by a plain state object that the DOM timeline (GSAP) tweens.
 */

export type BuildProject = { client: string; tags: string[]; cover: string | null; accent: string };
export type BuildState = {
  /** Characters of code typed so far. */
  typed: number;
  /** 0 = code colours, 1 = product screenshot. */
  mix: number;
  /** 0 = assembled, 1 = exploded galaxy. */
  burst: number;
  /** 1 = scattered in depth (first load), 0 = in place. */
  intro: number;
  /** Global particle opacity. */
  alpha: number;
  project: number;
  /** Pointer over the stage, -1…1, and whether it's there at all. */
  mx: number;
  my: number;
  hover: number;
  /** Shockwave: where (−1…1) and when (performance.now ms) it was fired. */
  shockX: number;
  shockY: number;
  shockAt: number;
  /** 1 while the pointer is held down: a vortex pulls particles around it. */
  hold: number;
};

type Kind = "kw" | "fn" | "str" | "txt";
type Seg = { t: string; k: Kind };

export function codeLines(p: BuildProject): Seg[][] {
  const name = p.client.length > 14 ? `${p.client.slice(0, 13)}…` : p.client;
  // Whole tech names only, as many as fit on the line.
  const stack: string[] = [];
  for (const t of p.tags.length ? p.tags : ["Next.js", "Node"]) {
    if (stack.join('", "').length + t.length > 18 || stack.length === 2) break;
    stack.push(t);
  }
  if (!stack.length) stack.push((p.tags[0] ?? "Next.js").slice(0, 16));
  return [
    [{ t: "const ", k: "kw" }, { t: "app", k: "txt" }, { t: " = ", k: "txt" }, { t: "create", k: "fn" }, { t: "({", k: "txt" }],
    [{ t: "  name: ", k: "txt" }, { t: `"${name}"`, k: "str" }, { t: ",", k: "txt" }],
    [{ t: "  stack: ", k: "txt" }, { t: `[${stack.map((s) => `"${s}"`).join(", ")}]`, k: "str" }],
    [{ t: "  mobile: ", k: "txt" }, { t: "true", k: "kw" }],
    [{ t: "});", k: "txt" }],
    [{ t: "await ", k: "kw" }, { t: "ship", k: "fn" }, { t: "(app);", k: "txt" }],
  ];
}

export const codeLength = (p: BuildProject) => codeLines(p).reduce((n, l) => n + l.reduce((m, s) => m + s.t.length, 0) + 1, 0);

const PW = 8;
const PH = 5;
const CW = 1024;
const CH = 640;
const FOV = 35;

const PALETTE = {
  dark: { kw: "#c792ea", fn: "#82aaff", str: "#c3e88d", txt: "#eeeef2", num: "rgba(255,255,255,0.28)" },
  light: { kw: "#7c3aed", fn: "#1d4ed8", str: "#15803d", txt: "#1f2230", num: "rgba(20,20,40,0.25)" },
};

function drawCode(ctx: CanvasRenderingContext2D, lines: Seg[][], n: number, dark: boolean, caret: boolean, accent: string) {
  const pal = dark ? PALETTE.dark : PALETTE.light;
  ctx.clearRect(0, 0, CW, CH);
  ctx.font = "700 50px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  ctx.textBaseline = "top";
  const x0 = 40;
  const gutter = 74;
  const y0 = 66;
  const lh = 88;
  let left = n;
  let cx = x0 + gutter;
  let cy = y0;
  lines.forEach((segs, li) => {
    const y = y0 + li * lh;
    ctx.fillStyle = pal.num;
    ctx.fillText(String(li + 1), x0, y);
    let x = x0 + gutter;
    for (const s of segs) {
      if (left <= 0) break;
      const txt = s.t.slice(0, left);
      ctx.fillStyle = pal[s.k];
      ctx.fillText(txt, x, y);
      x += ctx.measureText(txt).width;
      left -= txt.length;
    }
    if (left >= 0) {
      cx = x;
      cy = y;
    }
    left -= 1;
  });
  if (caret) {
    ctx.fillStyle = accent;
    ctx.fillRect(cx + 4, cy - 4, 26, 58);
  }
}

/** Deterministic 0…1 noise (render must be pure, so no Math.random). */
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** A branded placeholder when a project has no cover yet. */
function placeholder(p: BuildProject) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 400;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 640, 400);
  g.addColorStop(0, p.accent);
  g.addColorStop(1, "#14121c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 400);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "700 120px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(p.client.slice(0, 2).toUpperCase(), 320, 200);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const vert = /* glsl */ `
  uniform sampler2D uCode;
  uniform sampler2D uSite;
  uniform vec4 uCover;
  uniform float uMix, uBurst, uIntro, uAlpha, uTime, uScale, uSpacing;
  uniform vec3 uMouse;
  uniform vec3 uAccent;
  uniform vec4 uShock; // xy = centre, z = seconds since fired, w = strength
  uniform float uHold;
  attribute vec2 aUv;
  attribute vec4 aRand;
  varying vec4 vColor;

  void main() {
    vec4 code = texture2D(uCode, aUv);
    vec3 site = texture2D(uSite, aUv * uCover.xy + uCover.zw).rgb;
    vec3 col = mix(code.rgb, site, uMix);
    float a = mix(code.a, 1.0, uMix);

    vec3 p = position;
    // Idle shimmer
    p.z += sin(uTime * 1.6 + aRand.x * 6.2831) * 0.035;

    // Burst: swirl outward into a tilted galaxy
    float b = uBurst;
    float r = length(p.xy);
    float ang = atan(p.y, p.x) + b * (2.2 + aRand.w * 3.4);
    float rad = r * (1.0 + b * (0.5 + aRand.y * 1.6)) + b * aRand.z * 2.2;
    vec3 swirl = vec3(cos(ang) * rad, sin(ang) * rad * 0.62, (aRand.x - 0.5) * 7.0 * b + sin(uTime * 0.9 + aRand.y * 12.0) * 0.6 * b);
    p = mix(p, swirl, smoothstep(0.0, 1.0, b));

    // Intro: fly in from deep space
    vec3 scatter = (aRand.xyz - 0.5) * vec3(22.0, 14.0, 34.0) + vec3(0.0, 0.0, -8.0);
    p = mix(p, scatter, uIntro * uIntro);

    // Cursor pushes particles away and lifts them toward you
    vec2 d = p.xy - uMouse.xy;
    float dist = length(d);
    float push = smoothstep(1.5, 0.0, dist) * uMouse.z * (1.0 - b);
    p.xy += normalize(d + 1e-4) * push * 0.55;
    p.z += push * 1.4;

    // Vortex while holding: particles orbit and get sucked toward the cursor
    float pull = smoothstep(2.6, 0.0, dist) * uHold * (1.0 - b);
    vec2 perp = vec2(-d.y, d.x);
    p.xy += (perp * 0.9 - d * 0.35) * pull * (0.6 + aRand.w * 0.6);
    p.z += pull * (aRand.x - 0.3) * 2.2;

    // Shockwave ring from a click
    vec2 sd = position.xy - uShock.xy;
    float sdist = length(sd);
    float front = uShock.z * 5.5;
    float ring = exp(-pow((sdist - front) * 1.6, 2.0)) * uShock.w * exp(-uShock.z * 1.4);
    p.xy += normalize(sd + 1e-4) * ring * 0.55;
    p.z += ring * (1.6 + aRand.y);
    push += ring * 0.6 + pull * 0.4;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSpacing * 1.55 * uScale / -mv.z * (1.0 + b * 0.9 + push * 0.45 + uIntro * 1.5);

    col = mix(col, uAccent, clamp(b * 0.55 * aRand.y + push * 0.12, 0.0, 1.0));
    float fadeHot = 1.0 - clamp(push, 0.0, 1.0) * 0.35; // keep the effect glowing, not blinding
    vColor = vec4(col, a * uAlpha * (1.0 - uIntro * 0.5) * fadeHot);
  }
`;

const frag = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float alpha = vColor.a * smoothstep(0.5, 0.18, d);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(vColor.rgb, alpha);
    #include <colorspace_fragment>
  }
`;

function Wall({ state, projects, accent, dark, lite }: { state: MutableRefObject<BuildState>; projects: BuildProject[]; accent: string; dark: boolean; lite: boolean }) {
  const cols = lite ? 150 : 224;
  const rows = Math.round(cols / (PW / PH));
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const code = useRef<{ ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; key: string } | null>(null);
  const sites = useRef<{ tex: THREE.Texture; cover: THREE.Vector4 }[]>([]);
  const local = useRef({ hover: 0, project: -1, hold: 0 });

  const geometry = useMemo(() => {
    const n = cols * rows;
    const pos = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const rnd = new Float32Array(n * 4);
    let i = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const u = (x + 0.5) / cols;
        const v = (y + 0.5) / rows;
        pos.set([(u - 0.5) * PW, (v - 0.5) * PH, 0], i * 3);
        uv.set([u, v], i * 2);
        rnd.set([hash(i * 4 + 1), hash(i * 4 + 2), hash(i * 4 + 3), hash(i * 4 + 4)], i * 4);
        i++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aUv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("aRand", new THREE.BufferAttribute(rnd, 4));
    return g;
  }, [cols, rows]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uCode: { value: new THREE.Texture() },
      uSite: { value: new THREE.Texture() },
      uCover: { value: new THREE.Vector4(1, 1, 0, 0) },
      uMix: { value: 0 },
      uBurst: { value: 0 },
      uIntro: { value: 1 },
      uAlpha: { value: 1 },
      uTime: { value: 0 },
      uScale: { value: 500 },
      uSpacing: { value: PW / 224 },
      uMouse: { value: new THREE.Vector3(0, 0, 0) },
      uAccent: { value: new THREE.Color() },
      uShock: { value: new THREE.Vector4(0, 0, 99, 0) },
      uHold: { value: 0 },
    }),
    [],
  );

  // Code canvas texture.
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = CW;
    c.height = CH;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    code.current = { ctx: c.getContext("2d")!, tex, key: "" };
    if (mat.current) mat.current.uniforms.uCode.value = tex;
    return () => tex.dispose();
  }, []);

  // Product screenshots (same-origin via the image optimiser, so WebGL can read them).
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const list = projects.map((p) => {
      const entry = { tex: placeholder(p) as THREE.Texture, cover: new THREE.Vector4(1, 1, 0, 0) };
      if (p.cover) {
        const url = p.cover.startsWith("/") ? p.cover : `/_next/image?url=${encodeURIComponent(p.cover)}&w=750&q=75`;
        loader.load(url, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.minFilter = THREE.LinearFilter;
          const img = t.image as HTMLImageElement;
          const ia = img.width / img.height;
          const pa = PW / PH;
          // object-fit: cover, anchored to the top of the page (where the hero is)
          if (ia > pa) entry.cover.set(pa / ia, 1, (1 - pa / ia) / 2, 0);
          else entry.cover.set(1, ia / pa, 0, 1 - ia / pa);
          entry.tex.dispose();
          entry.tex = t;
          local.current.project = -1; // force re-bind
        });
      }
      return entry;
    });
    sites.current = list;
    local.current.project = -1;
    return () => list.forEach((e) => e.tex.dispose());
  }, [projects]);

  useFrame((three, dt) => {
    const s = state.current;
    const m = mat.current;
    const g = group.current;
    if (!m || !g) return;
    const u = m.uniforms;
    const t = three.clock.elapsedTime;

    // Fit the wall to ~78% of the canvas.
    const cam = three.camera as THREE.PerspectiveCamera;
    const aspect = three.size.width / Math.max(three.size.height, 1);
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist = Math.max(PW / 2 / (0.78 * tan * aspect), PH / 2 / (0.72 * tan));
    cam.position.set(0, 0, dist);
    cam.lookAt(0, 0, 0);
    u.uScale.value = (three.size.height * three.viewport.dpr) / (2 * tan);
    u.uSpacing.value = PW / cols;

    // Code texture: redraw only when something visible changed.
    const p = projects[s.project % Math.max(projects.length, 1)];
    const c = code.current;
    if (c && p) {
      const typed = Math.floor(s.typed);
      const caret = typed < codeLength(p) || Math.floor(t * 2) % 2 === 0;
      const key = `${s.project}|${typed}|${caret}|${dark}`;
      if (key !== c.key) {
        drawCode(c.ctx, codeLines(p), typed, dark, caret, accent);
        c.tex.needsUpdate = true;
        c.key = key;
        if (u.uCode.value !== c.tex) u.uCode.value = c.tex;
      }
    }
    // Screenshot for the current project.
    if (local.current.project !== s.project && sites.current.length) {
      const e = sites.current[s.project % sites.current.length];
      u.uSite.value = e.tex;
      u.uCover.value.copy(e.cover);
      local.current.project = s.project;
    }

    const k = 1 - Math.exp(-dt * 6);
    local.current.hover += (s.hover - local.current.hover) * k;
    const halfH = tan * dist;
    u.uMouse.value.set(s.mx * halfH * aspect, s.my * halfH, local.current.hover);
    local.current.hold += (s.hold - local.current.hold) * (1 - Math.exp(-dt * 3));
    u.uHold.value = local.current.hold;
    const since = (performance.now() - s.shockAt) / 1000;
    u.uShock.value.set(s.shockX * halfH * aspect, s.shockY * halfH, since, since < 3 ? 1 : 0);
    u.uMix.value = s.mix;
    u.uBurst.value = s.burst;
    u.uIntro.value = s.intro;
    u.uAlpha.value = s.alpha;
    u.uTime.value = t;
    u.uAccent.value.set(accent);

    // Gentle 3D sway + tilt toward the pointer; spins a little while exploding.
    const ty = s.mx * 0.16 * local.current.hover + Math.sin(t * 0.35) * 0.05;
    const tx = -s.my * 0.1 * local.current.hover + Math.cos(t * 0.3) * 0.03;
    g.rotation.y += (ty - g.rotation.y) * k;
    g.rotation.x += (tx - g.rotation.x) * k;
    g.rotation.z = s.burst * 0.25;
  });

  return (
    <group ref={group}>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={mat}
          uniforms={uniforms}
          vertexShader={vert}
          fragmentShader={frag}
          transparent
          depthWrite={false}
          blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
        />
      </points>
    </group>
  );
}

export default function ParticleBuildScene({ state, projects, className }: { state: MutableRefObject<BuildState>; projects: BuildProject[]; className?: string }) {
  const [lite] = useState(isLiteDevice);
  const { dark, accent } = useSceneTheme();
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrap} className={className}>
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={lite ? [1, 1.5] : [1, 2]}
        gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
        camera={{ fov: FOV, position: [0, 0, 12], near: 0.1, far: 100 }}
        aria-hidden
      >
        <Wall state={state} projects={projects} accent={accent} dark={dark} lite={lite} />
      </Canvas>
    </div>
  );
}
