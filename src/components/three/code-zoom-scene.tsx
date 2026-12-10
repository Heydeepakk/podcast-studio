"use client";

/**
 * "Fly through the code": a tunnel of floating editor panels (real, syntax-
 * coloured snippets drawn to canvas textures), code symbols and warp streaks.
 * Scroll progress (0 → 1) zooms the camera through the tunnel and ends on a
 * "Launched" screen. All panels/sprites use basic materials: no lights, cheap.
 * Loaded lazily by <CodeZoom/>.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import "./three-console";
import { isLiteDevice } from "./scene-controls";
import { canUseWebGL } from "./webgl";
import { useSceneTheme } from "./scene-theme";
import { SNIPPETS, glyphTexture, launchTexture, panelTexture } from "./code-textures";

export type ZoomControls = { progress: number; active: boolean };

const NIGHT_BG = "#07070b";
const DAY_BG = "#f7f5f2";
const TUNNEL = 56; // length of the code tunnel
const CAM_START = 9;
const SCREEN_Z = -TUNNEL - 8;
const CAM_END = SCREEN_Z + 13; // stop with the launch screen framed, not filling the view

/* ---------- Scene ---------- */

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function Tunnel({ controls, accent, lite, dark }: { controls: MutableRefObject<ZoomControls>; accent: string; lite: boolean; dark: boolean }) {
  const panelCount = lite ? 12 : 22;

  const panels = useMemo(() => {
    const rnd = rng(7);
    return Array.from({ length: panelCount }, (_, i) => {
      const snip = SNIPPETS[i % SNIPPETS.length];
      const { tex, aspect } = panelTexture(snip.file, snip.code, accent, lite, dark);
      const angle = i * 2.39996; // golden angle spiral
      const r = 2.4 + rnd() * 2.2;
      const x = Math.cos(angle) * r * 1.35;
      const y = Math.sin(angle) * r * 0.85;
      const z = -((i + 0.5) / panelCount) * (TUNNEL - 10); // all panels are passed before the finish
      const scale = 2.4 + rnd() * 1.1;
      return { tex, aspect, pos: new THREE.Vector3(x, y, z), rotY: -x * 0.09, rotX: y * 0.07, rotZ: (rnd() - 0.5) * 0.25, scale, phase: rnd() * 6.28 };
    });
  }, [panelCount, accent, lite, dark]);

  const glyphs = useMemo(() => {
    const rnd = rng(42);
    const marks = ["</>", "{ }", "=>", "( )", ";", "[ ]", "&&", "#", "λ", "∞"];
    const cols = dark ? [accent, "#82aaff", "#c792ea", "#c3e88d", "#89ddff"] : [accent, "#2f6fe4", "#a626a4", "#3f8f3a", "#0b84b5"];
    const n = lite ? 26 : 50;
    return Array.from({ length: n }, (_, i) => ({
      tex: glyphTexture(marks[i % marks.length], cols[i % cols.length], dark),
      pos: new THREE.Vector3((rnd() - 0.5) * 16, (rnd() - 0.5) * 10, -rnd() * (TUNNEL + 6) + 4),
      size: 0.5 + rnd() * 0.8,
      phase: rnd() * 6.28,
    }));
  }, [accent, lite, dark]);

  const launch = useMemo(() => launchTexture(accent, dark), [accent, dark]);

  // Warp streaks: thin lines along z that stretch with scroll speed.
  const streaks = useMemo(() => {
    const rnd = rng(99);
    const n = lite ? 260 : 600;
    const pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 1.5 + rnd() * 9;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.7, z = -rnd() * (TUNNEL + 10) + 8;
      pos.set([x, y, z, x, y, z - 0.3], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [lite]);

  const dust = useMemo(() => {
    const rnd = rng(5);
    const n = lite ? 500 : 1400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([(rnd() - 0.5) * 24, (rnd() - 0.5) * 16, -rnd() * (TUNNEL + 14) + 8], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [lite]);

  useEffect(
    () => () => {
      panels.forEach((p) => p.tex.dispose());
      glyphs.forEach((g) => g.tex.dispose());
      launch.dispose();
      streaks.dispose();
      dust.dispose();
    },
    [panels, glyphs, launch, streaks, dust],
  );

  const panelRefs = useRef<(THREE.Mesh | null)[]>([]);
  const glyphRefs = useRef<(THREE.Sprite | null)[]>([]);
  const streakMat = useRef<THREE.LineBasicMaterial>(null);
  const lastLen = useRef(0.3);
  const screen = useRef<THREE.Mesh>(null);
  const smooth = useRef({ p: 0, v: 0, last: 0 });

  useFrame((state, dt) => {
    const { camera, pointer } = state;
    const target = controls.current.progress;
    const s = smooth.current;
    const k = 1 - Math.pow(0.0015, dt); // frame-rate independent easing
    // Scroll speed (progress per second) drives the warp effect.
    const speed = Math.min((Math.abs(target - s.last) / Math.max(dt, 1e-3)) * 6, 4);
    s.last = target;
    s.v += (speed - s.v) * (1 - Math.pow(0.02, dt));
    s.p += (target - s.p) * k;
    const t = state.clock.elapsedTime;

    // Camera: zoom through the tunnel, slow twist, pointer parallax.
    const ease = s.p < 0.5 ? 2 * s.p * s.p : 1 - Math.pow(-2 * s.p + 2, 2) / 2;
    const cam = camera as THREE.PerspectiveCamera;
    // Narrow (phone) screens stop further back so the launch screen fits.
    const fitDist = 9 / (2 * Math.tan(THREE.MathUtils.degToRad(27.5)) * Math.max(cam.aspect, 0.3));
    const end = Math.max(CAM_END, SCREEN_Z + fitDist);
    camera.position.z = CAM_START + (end - CAM_START) * ease;
    camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.05;
    camera.position.y += (pointer.y * 0.6 - camera.position.y) * 0.05;
    camera.rotation.z = Math.sin(s.p * Math.PI) * 0.35;
    cam.fov = 55 + s.v * 9; // speed → wider FOV = "warp"
    cam.updateProjectionMatrix();

    panels.forEach((p, i) => {
      const m = panelRefs.current[i];
      if (!m) return;
      const dz = p.pos.z - camera.position.z; // negative = ahead
      m.position.y = p.pos.y + Math.sin(t * 0.6 + p.phase) * 0.12;
      m.rotation.y = p.rotY + Math.sin(t * 0.4 + p.phase) * 0.05;
      const mat = m.material as THREE.MeshBasicMaterial;
      // Fade in from the distance, fade out right before the camera passes.
      const far = THREE.MathUtils.smoothstep(-dz, 4, 30);
      const near = THREE.MathUtils.smoothstep(-dz, 0.6, 3.2);
      mat.opacity = (1 - far * 0.85) * near;
      m.visible = mat.opacity > 0.01;
    });

    glyphs.forEach((g, i) => {
      const sp = glyphRefs.current[i];
      if (!sp) return;
      sp.position.y = g.pos.y + Math.sin(t * 0.8 + g.phase) * 0.25;
      (sp.material as THREE.SpriteMaterial).rotation = Math.sin(t * 0.5 + g.phase) * 0.3;
      const dz = g.pos.z - camera.position.z;
      (sp.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.smoothstep(-dz, 0.5, 3) * (1 - THREE.MathUtils.smoothstep(-dz, 10, 32));
    });

    if (streakMat.current) {
      streakMat.current.opacity = (dark ? 0.12 : 0.08) + s.v * (dark ? 0.22 : 0.3);
      // Stretch every streak with scroll speed ("warp").
      const len = 0.3 + s.v * 3.5;
      if (Math.abs(len - lastLen.current) > 0.02) {
        lastLen.current = len;
        const attr = streaks.getAttribute("position") as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < arr.length; i += 6) arr[i + 5] = arr[i + 2] - len;
        attr.needsUpdate = true;
      }
    }

    if (screen.current) {
      const end = THREE.MathUtils.smoothstep(s.p, 0.75, 1);
      screen.current.scale.setScalar(0.85 + end * 0.15);
      screen.current.position.y = 0.9; // sit above the caption
      (screen.current.material as THREE.MeshBasicMaterial).opacity = 0.25 + end * 0.75;
    }
  });

  return (
    <>
      <points geometry={dust}>
        <pointsMaterial color={dark ? "#9aa0c8" : "#8a7f8f"} size={0.035} sizeAttenuation transparent opacity={0.7} depthWrite={false} />
      </points>
      <lineSegments geometry={streaks} frustumCulled={false}>
        <lineBasicMaterial ref={streakMat} color={accent} transparent opacity={0.15} depthWrite={false} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} />
      </lineSegments>

      {panels.map((p, i) => (
        <mesh
          key={i}
          ref={(el) => {
            panelRefs.current[i] = el;
          }}
          position={p.pos}
          rotation={[p.rotX, p.rotY, p.rotZ]}
          scale={[p.scale * p.aspect * 0.62, p.scale * 0.62, 1]}
        >
          <planeGeometry args={[1.6, 1.6]} />
          <meshBasicMaterial map={p.tex} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ))}

      {glyphs.map((g, i) => (
        <sprite
          key={i}
          ref={(el) => {
            glyphRefs.current[i] = el;
          }}
          position={g.pos}
          scale={[g.size * 2, g.size, 1]}
        >
          <spriteMaterial map={g.tex} transparent depthWrite={false} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} toneMapped={false} />
        </sprite>
      ))}

      <mesh ref={screen} position={[0, 0, SCREEN_Z]}>
        <planeGeometry args={[9.6, 6]} />
        <meshBasicMaterial map={launch} transparent toneMapped={false} />
      </mesh>
    </>
  );
}

/** Page-coloured background + fog, updated live when the theme flips. */
function ThemeAtmosphere({ bg }: { bg: string }) {
  const get = useThree((st) => st.get);
  useEffect(() => {
    const { scene } = get();
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 8, 38);
  }, [get, bg]);
  return null;
}

/** No-WebGL fallback: a few code panels drifting toward you, pure CSS. */
function Fallback({ controls, bg }: { controls: MutableRefObject<ZoomControls>; bg: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = controls.current.progress;
      ref.current?.style.setProperty("--p", String(p));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [controls]);
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden [perspective:900px]" style={{ background: bg }}>
      <div className="absolute inset-0 [transform-style:preserve-3d]" style={{ transform: "translateZ(calc(var(--p, 0) * 900px))" }}>
        {SNIPPETS.slice(0, 8).map((sn, i) => {
          const a = i * 2.39996;
          return (
            <pre
              key={sn.file}
              className="absolute left-1/2 top-1/2 w-72 rounded-2xl border border-white/10 bg-[#11121a] p-4 font-mono text-[11px] leading-relaxed text-[#c3e88d] shadow-2xl"
              style={{ transform: `translate(-50%,-50%) translate3d(${Math.cos(a) * 340}px, ${Math.sin(a) * 200}px, ${-i * 140}px)`, opacity: 0.9 - i * 0.08 }}
            >
              <span className="mb-2 block text-white/50">{sn.file}</span>
              {sn.code}
            </pre>
          );
        })}
      </div>
    </div>
  );
}

export default function CodeZoomScene({ controls, accent = "#ff5a36", className }: { controls: MutableRefObject<ZoomControls>; accent?: string; className?: string }) {
  const [lite] = useState(isLiteDevice);
  const [webgl] = useState(canUseWebGL);
  const theme = useSceneTheme();
  const bg = theme.dark ? NIGHT_BG : DAY_BG;
  const [visible, setVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      controls.current.active = e.isIntersecting;
    });
    io.observe(el);
    return () => io.disconnect();
  }, [controls]);

  return (
    <div ref={wrap} className={className ?? "absolute inset-0"}>
      {!webgl ? (
        <Fallback controls={controls} bg={bg} />
      ) : (
      <Canvas
        aria-hidden
        dpr={lite ? 1 : [1, 1.75]}
        frameloop={visible ? "always" : "never"}
        gl={{ antialias: !lite, powerPreference: "high-performance" }}
        camera={{ fov: 55, position: [0, 0, CAM_START], near: 0.1, far: 90 }}
      >
        <ThemeAtmosphere bg={bg} />
        <Tunnel key={theme.dark ? "night" : "day"} controls={controls} accent={accent} lite={lite} dark={theme.dark} />
      </Canvas>
      )}
    </div>
  );
}
