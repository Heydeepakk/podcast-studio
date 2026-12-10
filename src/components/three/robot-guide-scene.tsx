"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Float, Lightformer, Sparkles, useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { gsap } from "gsap";
import "./three-console";
import { canUseWebGL } from "./webgl";
import { useSceneTheme } from "./scene-theme";
import { glyphTexture } from "./code-textures";

/**
 * "Bit", the site's 3D build buddy: a rigged robot (RobotExpressive by Tomás Laulhé,
 * CC0) with real skeletal animations, blended by an AnimationMixer and choreographed
 * with GSAP. Renders at the display's refresh rate (60/90/120 Hz) and pauses off-screen.
 */

export type Gesture = "Wave" | "ThumbsUp" | "Yes" | "No" | "Jump" | "Dance";
export type Mood = "Surprised" | "Angry" | "Sad";
/** Bump `cue` to make Bit perform `gesture` (and flash `mood` on his face). */
export type RobotControls = {
  cue: number;
  gesture: Gesture | null;
  mood: Mood | null;
  /** -1…1: swings the camera around Bit (driven by scroll). */
  orbit?: number;
};

const MODEL = "/models/robot-guide.glb";
const LOOPING = new Set(["Idle", "Walking", "Dance"]);

type Props = {
  controls: MutableRefObject<RobotControls>;
  /** "stage": big hero with walk-in, glyphs and sparkles. "mini": docked corner buddy. */
  variant?: "stage" | "mini";
  onArrive?: () => void;
  /** Shown if WebGL is unavailable. */
  fallback?: React.ReactNode;
  className?: string;
};

function Robot({ controls, variant, onArrive, accent, dark, pointer, ready }: {
  controls: MutableRefObject<RobotControls>;
  variant: "stage" | "mini";
  onArrive?: () => void;
  accent: string;
  dark: boolean;
  pointer: MutableRefObject<{ x: number; y: number }>;
  /** Start the entrance (once the stage is properly in view). */
  ready: boolean;
}) {
  const root = useRef<THREE.Group>(null);
  const turn = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(MODEL, false, false);
  const { actions, mixer } = useAnimations(animations, root);

  // Own copy of the rig (the docked buddy and the stage can exist at once) with glossy toy materials.
  const rig = useMemo(() => {
    const model = cloneSkinned(scene);
    const mats = {
      Main: new THREE.MeshPhysicalMaterial({ roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.15 }),
      Grey: new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
      Black: new THREE.MeshPhysicalMaterial({ color: "#16161c", roughness: 0.18, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 }),
    };
    let face: THREE.Mesh | null = null;
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.frustumCulled = false;
      const name = (o.material as THREE.Material).name as keyof typeof mats;
      if (mats[name]) o.material = mats[name];
      if (o.morphTargetDictionary && "Surprised" in o.morphTargetDictionary) face = o;
    });
    return { model, mats, face: face as THREE.Mesh | null };
  }, [scene]);

  useEffect(() => {
    rig.mats.Main.color.set(accent);
    rig.mats.Grey.color.set(dark ? "#d9d6d0" : "#f3f1ec");
  }, [rig, accent, dark]);

  const fsm = useRef({ current: null as THREE.AnimationAction | null, arrived: false, lastCue: 0, started: false, danceTimer: 0 as ReturnType<typeof setTimeout> | 0 });
  const arriveCb = useRef(onArrive);
  useEffect(() => {
    arriveCb.current = onArrive;
  }, [onArrive]);

  const fadeTo = useRef<(name: string, dur?: number) => void>(() => {});
  // `actions` fills in after mount; keep the helper pointing at the latest map.
  useEffect(() => {
    const f = fsm.current;
    fadeTo.current = (name: string, dur = 0.35) => {
      const next = actions[name];
      if (!next) return;
      const prev = f.current;
      next.reset();
      next.setLoop(LOOPING.has(name) ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      next.clampWhenFinished = !LOOPING.has(name);
      next.setEffectiveTimeScale(name === "Walking" ? 1.15 : 1);
      next.setEffectiveWeight(1);
      next.fadeIn(dur).play();
      if (prev && prev !== next) prev.fadeOut(dur);
      f.current = next;
    };
    const back = (e: { action: THREE.AnimationAction }) => {
      if (e.action === f.current) fadeTo.current("Idle", 0.45);
    };
    mixer.addEventListener("finished", back);
    return () => {
      mixer.removeEventListener("finished", back);
      clearTimeout(f.danceTimer);
    };
  }, [actions, mixer]);

  // Entrance, choreographed with GSAP: Bit walks in from the back, turns to you and waves.
  const intro = useMemo(() => gsap.timeline({ paused: true }), []);
  useEffect(() => {
    const g = root.current;
    if (!g) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const f = fsm.current;
    const arrive = (gesture: string) => {
      f.arrived = true;
      fadeTo.current(gesture, 0.4);
      arriveCb.current?.();
    };
    intro.clear();
    if (variant === "mini" || reduce) {
      g.position.set(0, 0, 0);
      g.rotation.y = 0;
      if (reduce) {
        fadeTo.current("Idle", 0);
        intro.call(() => arrive("Idle"));
      } else {
        g.scale.setScalar(0.001);
        fadeTo.current("Idle", 0);
        intro.to(g.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: "back.out(2)" }).call(() => arrive("Wave"), [], "-=0.25");
      }
      return;
    }
    g.position.set(-3.2, 0, -10);
    g.rotation.y = Math.atan2(3.2, 10);
    fadeTo.current("Walking", 0);
    intro
      .to(g.position, { x: 0, z: 0, duration: 3.6, ease: "none" })
      .to(g.rotation, { y: 0, duration: 0.7, ease: "power2.out" }, "-=0.55")
      .call(() => arrive("Wave"), [], "-=0.25");
  }, [intro, variant]);

  useEffect(() => () => void intro.kill(), [intro]);

  useFrame((state, dt) => {
    const f = fsm.current;
    if (!f.started && ready) {
      f.started = true;
      intro.play();
    }
    // New cue from the UI: perform the gesture.
    const c = controls.current;
    if (c.cue !== f.lastCue) {
      f.lastCue = c.cue;
      if (f.arrived) {
        if (c.mood) flashMood(rig.face, c.mood);
        if (c.gesture) {
          clearTimeout(f.danceTimer);
          fadeTo.current(c.gesture, 0.3);
          if (c.gesture === "Dance") f.danceTimer = setTimeout(() => fadeTo.current("Idle", 0.5), 3600);
        }
      }
    }
    // Body turns toward the cursor once he's arrived (on top of the animation).
    const t = turn.current;
    if (t) {
      const k = 1 - Math.exp(-dt * 4);
      const yaw = f.arrived ? pointer.current.x * 0.55 : 0;
      const pitch = f.arrived ? -pointer.current.y * 0.08 : 0;
      t.rotation.y += (yaw - t.rotation.y) * k;
      t.rotation.x += (pitch - t.rotation.x) * k;
      if (variant === "mini") t.position.y = Math.sin(state.clock.elapsedTime * 2.2) * 0.06;
    }
  });

  return (
    <group ref={turn}>
      <group ref={root}>
        <primitive object={rig.model} />
      </group>
    </group>
  );
}

/** Face flash: blend a morph target (Surprised/Angry/Sad) in and back out. */
function flashMood(face: THREE.Mesh | null, mood: Mood) {
  const idx = face?.morphTargetDictionary?.[mood];
  const infl = face?.morphTargetInfluences;
  if (!infl || idx == null) return;
  const p = { v: 0 };
  gsap.to(p, { v: 1, duration: 0.18, yoyo: true, repeat: 1, repeatDelay: 0.9, ease: "power2.out", onUpdate: () => { infl[idx] = p.v; } });
}

/** Floating code glyphs orbiting the stage. */
function Glyphs({ accent, dark }: { accent: string; dark: boolean }) {
  const halfW = useThree((s) => s.viewport.getCurrentViewport(s.camera, new THREE.Vector3(0, 0, 0)).width / 2);
  const fit = Math.min(1, (halfW - 1.2) / 2.6);
  const items = useMemo(
    () =>
      [
        { t: "</>", p: [-2.6, 4.8, -1.5], s: 1.3 },
        { t: "{ }", p: [2.7, 5.1, -2], s: 1.1 },
        { t: "=>", p: [-2.9, 2.0, 0.2], s: 1 },
        { t: "npm", p: [2.9, 1.5, 0.4], s: 1 },
        { t: "AI", p: [2.3, 3.4, 1.2], s: 0.8 },
      ].map((g, i) => ({ ...g, tex: glyphTexture(g.t, i % 2 ? (dark ? "#f4f2ee" : "#3b3a40") : accent, dark) })),
    [accent, dark],
  );
  useEffect(() => () => items.forEach((g) => g.tex.dispose()), [items]);
  return (
    <>
      {items.map((g, i) => (
        <Float key={g.t} speed={1.4 + i * 0.25} rotationIntensity={0.4} floatIntensity={1.2}>
          <sprite position={[g.p[0] * fit, g.p[1], g.p[2]]} scale={[g.s * 2 * Math.max(fit, 0.7), g.s * Math.max(fit, 0.7), 1]}>
            <spriteMaterial map={g.tex} transparent depthWrite={false} opacity={dark ? 0.95 : 0.85} />
          </sprite>
        </Float>
      ))}
    </>
  );
}

/** Glowing landing pad: lights up when he arrives. */
function Pad({ accent }: { accent: string }) {
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((s) => {
    if (ring.current) ring.current.opacity = 0.35 + Math.sin(s.clock.elapsedTime * 2) * 0.15;
  });
  return (
    <group position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <ringGeometry args={[1.75, 1.9, 96]} />
        <meshBasicMaterial ref={ring} color={accent} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[2.2, 2.24, 96]} />
        <meshBasicMaterial color={accent} transparent opacity={0.2} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Keeps Bit and his landing pad in frame on any shape of screen (phones are tall and narrow). */
/**
 * Keeps Bit and his landing pad in frame on any shape of screen (phones are tall and
 * narrow), and swings the camera around him as `controls.orbit` changes (scroll).
 */
function CameraRig({ stage, controls }: { stage: boolean; controls: MutableRefObject<RobotControls> }) {
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const frame = useRef({ z: 13.5, lookY: 2.3, angle: 0 });
  useEffect(() => {
    const aspect = width / Math.max(height, 1);
    const halfTan = Math.tan(THREE.MathUtils.degToRad(30 / 2));
    const need = stage ? 3.1 : 2.0; // half-width of what must fit
    frame.current.z = Math.max(stage ? 13.5 : 12, need / (halfTan * aspect));
    frame.current.lookY = stage && aspect < 0.9 ? 3.1 : 2.3;
  }, [width, height, stage]);
  useFrame((state, dt) => {
    const f = frame.current;
    const target = (controls.current.orbit ?? 0) * 0.42;
    f.angle += (target - f.angle) * (1 - Math.exp(-dt * 5));
    const cam = state.camera;
    const z = f.z * (1 - Math.abs(f.angle) * 0.12);
    cam.position.set(Math.sin(f.angle) * z, f.lookY + f.z * 0.07 + Math.abs(f.angle) * 1.2, Math.cos(f.angle) * z);
    cam.lookAt(0, f.lookY, 0);
  });
  return null;
}

/** Soft spotlight beam over the landing pad (fades out toward the top). */
function Beam({ accent, dark }: { accent: string; dark: boolean }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const fade = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#000");
    g.addColorStop(0.3, "#000");
    g.addColorStop(0.65, "#444");
    g.addColorStop(1, "#fff");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => fade.dispose(), [fade]);
  useFrame((s) => {
    if (mat.current) mat.current.opacity = (dark ? 0.12 : 0.05) + Math.sin(s.clock.elapsedTime * 1.3) * (dark ? 0.025 : 0.012);
  });
  return (
    <mesh position={[0, 3.6, 0]}>
      <cylinderGeometry args={[0.7, 2.1, 7.2, 48, 1, true]} />
      <meshBasicMaterial ref={mat} color={accent} alphaMap={fade} transparent depthWrite={false} side={THREE.DoubleSide} blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending} toneMapped={false} />
    </mesh>
  );
}

function Lights({ accent }: { accent: string }) {
  return (
    <>
      <hemisphereLight args={["#ffffff", "#40384a", 1.1]} />
      <directionalLight position={[4, 8, 6]} intensity={2.2} />
      <pointLight position={[-4, 3, -3]} intensity={30} color={accent} distance={14} />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} position={[0, 5, 6]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={2} position={[-6, 2, 1]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={4} color={accent} position={[5, 3, -4]} scale={3} />
      </Environment>
    </>
  );
}

export default function RobotGuideScene({ controls, variant = "stage", onArrive, fallback, className }: Props) {
  const [webgl] = useState(canUseWebGL);
  const { dark, accent } = useSceneTheme();
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const pointer = useRef({ x: 0, y: 0 });

  // Track the cursor anywhere on the page, relative to the robot.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setVisible(e.isIntersecting);
        if (e.intersectionRatio >= 0.5) setReady(true);
      },
      { threshold: [0, 0.5] },
    );
    io.observe(el);
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2);
      const y = (e.clientY - (r.top + r.height * 0.35)) / (innerHeight / 2);
      pointer.current.x = Math.max(-1, Math.min(1, x));
      pointer.current.y = Math.max(-1, Math.min(1, y));
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      io.disconnect();
      removeEventListener("pointermove", move);
    };
  }, []);

  if (!webgl) return <div className={className}>{fallback}</div>;

  const stage = variant === "stage";
  return (
    <div ref={wrap} className={className}>
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={stage ? [1, 2] : [1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 3.2, 13.5], fov: 30 }}
        aria-hidden
      >
        <CameraRig stage={stage} controls={controls} />
        <Lights accent={accent} />
        <Suspense fallback={null}>
          <Robot controls={controls} variant={variant} onArrive={onArrive} accent={accent} dark={dark} pointer={pointer} ready={ready} />
          {stage && <Glyphs accent={accent} dark={dark} />}
        </Suspense>
        {stage && (
          <>
            <Pad accent={accent} />
            <Beam accent={accent} dark={dark} />
            <Sparkles count={36} scale={[9, 6, 5]} position={[0, 3, -1]} size={3.5} speed={0.35} color={accent} opacity={dark ? 0.9 : 0.6} />
            <ContactShadows position={[0, 0, 0]} scale={10} blur={2.4} far={5} opacity={dark ? 0.7 : 0.35} resolution={512} color={dark ? "#000000" : "#3b2a22"} />
          </>
        )}
      </Canvas>
    </div>
  );
}

useGLTF.preload(MODEL, false, false);
