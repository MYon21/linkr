import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { HolographicPhone, PHONE, PHONE_FRONT_Z } from "./HolographicPhone";
import { OrbitalEnergy } from "./OrbitalEnergy";
import { ProjectionPlatform } from "./ProjectionPlatform";
import { RealisticEarth } from "./RealisticEarth";
import { PHASE_TARGETS, sceneBus } from "./sceneBus";

type V3 = [number, number, number];
type Layout = { phone: V3; phoneScale: number; platform: V3; platformScale: number; earth: V3; earthRadius: number; rings: V3; ringScale: number };

const LAYOUTS: Record<"wide" | "medium" | "narrow", Layout> = {
  wide: { phone: [0.72, 0.04, 0.5], phoneScale: 1.0, platform: [0.68, -2.86, 0], platformScale: 0.96, earth: [-2.1, 0.65, -4], earthRadius: 3.25, rings: [0.72, 0, 0.5], ringScale: 1 },
  medium: { phone: [0.35, 0.02, 0.5], phoneScale: 0.98, platform: [0.35, -2.8, 0], platformScale: 0.8, earth: [-1.5, 0.65, -4], earthRadius: 2.9, rings: [0.35, 0, 0.5], ringScale: 0.8 },
  narrow: { phone: [0.55, 0.2, 0.5], phoneScale: 0.8, platform: [0.4, -2.4, 0], platformScale: 0.5, earth: [-0.65, 0.85, -4], earthRadius: 2.1, rings: [0.4, 0.2, 0.5], ringScale: 0.5 },
};

// Phone interface size in CSS px; it is pinned onto the glass with one flat projective transform,
// because nested perspective layers made taps land beside the buttons on small screens.
const SCREEN_PX = { w: 320, h: 700 };
const CORNERS = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([x, y]) => new THREE.Vector3((x * PHONE.screenW) / 2, (y * PHONE.screenH) / 2, 0));

function ScreenAnchor({ target }: { target: RefObject<HTMLDivElement | null> }) {
  const ref = useRef<THREE.Group>(null);
  const v = useRef(new THREE.Vector3());
  useFrame(({ camera, size }) => {
    const g = ref.current;
    const el = target.current;
    if (!g || !el) return;
    g.updateWorldMatrix(true, false);
    const p = CORNERS.map((c) => {
      v.current.copy(c).applyMatrix4(g.matrixWorld).project(camera);
      return [((v.current.x + 1) / 2) * size.width, ((1 - v.current.y) / 2) * size.height] as const;
    });
    const [p0, p1, p2, p3] = p;
    if (!p0 || !p1 || !p2 || !p3) return;
    const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0];
    const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1];
    const den = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(den) < 1e-6) return;
    const gg = (dx3 * dy2 - dx2 * dy3) / den;
    const hh = (dx1 * dy3 - dx3 * dy1) / den;
    const a = p1[0] - p0[0] + gg * p1[0], b = p3[0] - p0[0] + hh * p3[0];
    const d = p1[1] - p0[1] + gg * p1[1], e = p3[1] - p0[1] + hh * p3[1];
    const { w, h } = SCREEN_PX;
    el.style.transform = `matrix3d(${a / w},${d / w},0,${gg / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${p0[0]},${p0[1]},0,1)`;
    el.style.opacity = "1";
  });
  return <group ref={ref} position={[0, 0, PHONE_FRONT_Z + 0.01]} />;
}

function Driver() {
  const { camera } = useThree();
  useEffect(() => {
    camera.lookAt(0, 0.05, 0);
  }, [camera]);
  useFrame((_, delta) => {
    const k = 1 - Math.exp(-3.5 * Math.min(delta, 0.05));
    const target = PHASE_TARGETS[sceneBus.phase];
    sceneBus.speed += (target.speed - sceneBus.speed) * k;
    sceneBus.glow += (target.glow - sceneBus.glow) * k;
    sceneBus.purple += (target.purple - sceneBus.purple) * k;
    const sinceMs = performance.now() - sceneBus.phaseAt;
    const redTarget = sceneBus.phase === "DESTROYING" && sinceMs < 900 ? 1 : 0;
    sceneBus.red += (redTarget - sceneBus.red) * (1 - Math.exp(-7 * Math.min(delta, 0.05)));
  });
  return null;
}

function Parallax({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.exp(-3 * Math.min(delta, 0.05));
    g.rotation.y += (sceneBus.pointerX * 0.035 - g.rotation.y) * k;
    g.rotation.x += (-sceneBus.pointerY * 0.02 - g.rotation.x) * k;
  });
  return <group ref={ref}>{children}</group>;
}

function World({ onReady, screenEl }: { onReady: () => void; screenEl: RefObject<HTMLDivElement | null> }) {
  const aspect = useThree((s) => s.size.width / s.size.height);
  const mode = aspect >= 1.55 ? "wide" : aspect >= 0.95 ? "medium" : "narrow";
  const L = LAYOUTS[mode];
  // Fit the entire assembly into a narrow canvas, including its atmosphere and tilt.
  const fitScale = mode === "narrow" ? Math.min(1, aspect / 0.95) : 1;
  return (
    <Parallax>
      <group scale={fitScale}>
      <Suspense fallback={null}>
        <RealisticEarth position={L.earth} radius={L.earthRadius} detail={mode === "narrow" ? 96 : 160} onReady={onReady} />
      </Suspense>
      <OrbitalEnergy position={L.rings} scale={L.ringScale} />
      <ProjectionPlatform position={L.platform} scale={L.platformScale} />
      <HolographicPhone position={L.phone} scale={L.phoneScale}>
        <ScreenAnchor target={screenEl} />
      </HolographicPhone>
      </group>
    </Parallax>
  );
}

type Props = { screen: ReactNode; active: boolean; reduced: boolean };

export default function CinematicScene({ screen, active, reduced }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const screenEl = useRef<HTMLDivElement>(null);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.5 : 1.75));
  const onReady = useCallback(() => {
    requestAnimationFrame(() => wrap.current?.setAttribute("data-scene-ready", "true"));
  }, []);

  useEffect(() => {
    if (reduced) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      sceneBus.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      sceneBus.pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduced]);

  return (
    <div ref={wrap} className="lk-scene">
      <Canvas
        flat
        dpr={dpr}
        frameloop={reduced ? "demand" : active ? "always" : "never"}
        camera={{ fov: 30, position: [0, -1.75, 12], near: 0.1, far: 80 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <Driver />
        <ambientLight intensity={0.35} />
        <directionalLight position={[-6, 5, 6]} intensity={1.6} color="#dfe8ff" />
        <pointLight position={[-4, -2, 4]} intensity={40} color="#B8FF00" distance={14} />
        <pointLight position={[5, 2, 3]} intensity={50} color="#8B3DFF" distance={14} />
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 6, 1]} />
          <Lightformer form="rect" intensity={5} color="#B8FF00" position={[-7, -1, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={6} color="#8B3DFF" position={[7, 1, 2]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
          <Lightformer form="rect" intensity={0.6} color="#168CFF" position={[0, 1, -8]} scale={[16, 3, 1]} />
          <Lightformer form="ring" intensity={4} color="#B14CFF" position={[0, -4, 6]} rotation-x={-Math.PI / 3} scale={6} />
        </Environment>
        <World onReady={onReady} screenEl={screenEl} />
      </Canvas>
      <div className="lk-scene-html">
        <div ref={screenEl} className="lk-scene-screen">{screen}</div>
      </div>
    </div>
  );
}
