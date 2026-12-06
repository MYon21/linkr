import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { glowTexture } from "./glow";
import { PALETTE, sceneBus } from "./sceneBus";

export const PHONE = { w: 2.35, h: 4.9, r: 0.4, d: 0.16, bevel: 0.035, screenW: 2.15, screenH: 4.7 };
export const PHONE_FRONT_Z = PHONE.d / 2 + PHONE.bevel;

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

function edgeTube(radius: number) {
  const pts = roundedRect(PHONE.w + 0.08, PHONE.h + 0.08, PHONE.r + 0.04).getPoints(24).map((p) => new THREE.Vector3(p.x, p.y, 0));
  const first = pts[0]!;
  if (pts[pts.length - 1]!.distanceTo(first) < 1e-4) pts.pop();
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.1), 420, radius, 8, true);
  const lime = new THREE.Color(PALETTE.lime);
  const uv = new THREE.Color(PALETTE.uvNeon);
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    // lime on the left and bottom edges, ultraviolet on the top and right
    const k = THREE.MathUtils.smoothstep(pos.getX(i) / PHONE.w + pos.getY(i) / PHONE.h, -0.28, 0.28);
    c.copy(lime).lerp(uv, k);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

type Props = { position: [number, number, number]; scale: number; children?: ReactNode };

export function HolographicPhone({ position, scale, children }: Props) {
  const group = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(roundedRect(PHONE.w, PHONE.h, PHONE.r), {
      depth: PHONE.d, bevelEnabled: true, bevelThickness: PHONE.bevel, bevelSize: PHONE.bevel, bevelSegments: 6, curveSegments: 24,
    });
    body.translate(0, 0, -PHONE.d / 2);
    const glass = new THREE.ShapeGeometry(roundedRect(PHONE.w - 0.05, PHONE.h - 0.05, PHONE.r - 0.025), 24);
    return { body, glass, edge: edgeTube(0.022), halo: edgeTube(0.1) };
  }, []);
  const mats = useMemo(() => ({
    edge: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    halo: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  }), []);
  useEffect(() => () => {
    Object.values(geo).forEach((g) => g.dispose());
    Object.values(mats).forEach((m) => m.dispose());
  }, [geo, mats]);

  useFrame(({ clock }, delta) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const k = 1 - Math.exp(-5 * Math.min(delta, 0.05));
    g.position.y = position[1] + Math.sin(t * 0.9) * 0.05 * scale;
    g.rotation.y += (-0.17 + sceneBus.pointerX * 0.08 + Math.sin(t * 0.5) * 0.02 - g.rotation.y) * k;
    g.rotation.x += (0.02 - sceneBus.pointerY * 0.05 - g.rotation.x) * k;
    mats.halo.opacity = 0.16 + 0.06 * sceneBus.glow + sceneBus.red * 0.15;
    const level = 1 - sceneBus.red * 0.35;
    mats.edge.color.setRGB(1, level, level);
  });

  const side = PHONE.w / 2 + PHONE.bevel + 0.012;
  return (
    <group ref={group} position={position} rotation={[0.02, -0.17, -0.13]} scale={scale}>
      <sprite position={[-0.9, -1.2, -0.5]} scale={[5.2, 6.4, 1]}>
        <spriteMaterial map={glowTexture()} color={PALETTE.lime} opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite position={[0.9, 1.2, -0.5]} scale={[5.2, 6.4, 1]}>
        <spriteMaterial map={glowTexture()} color={PALETTE.uv} opacity={0.34} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <mesh geometry={geo.body}>
        <meshStandardMaterial color="#4a4e60" metalness={1} roughness={0.2} />
      </mesh>
      <mesh geometry={geo.glass} position={[0, 0, PHONE_FRONT_Z + 0.002]}>
        <meshPhysicalMaterial color="#04050a" metalness={0.4} roughness={0.08} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      {/* side buttons */}
      <mesh position={[side, 0.95, 0]}><boxGeometry args={[0.035, 0.62, 0.075]} /><meshStandardMaterial color="#5a5f73" metalness={1} roughness={0.25} /></mesh>
      <mesh position={[-side, 1.3, 0]}><boxGeometry args={[0.035, 0.34, 0.075]} /><meshStandardMaterial color="#5a5f73" metalness={1} roughness={0.25} /></mesh>
      <mesh position={[-side, 0.82, 0]}><boxGeometry args={[0.035, 0.34, 0.075]} /><meshStandardMaterial color="#5a5f73" metalness={1} roughness={0.25} /></mesh>
      <mesh geometry={geo.edge} material={mats.edge} />
      <mesh geometry={geo.halo} material={mats.halo} />
      {children}
    </group>
  );
}
