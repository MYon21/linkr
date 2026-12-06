import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { glowTexture } from "./glow";
import { PALETTE, sceneBus } from "./sceneBus";

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
uniform vec3 color; uniform vec3 alt; uniform float phase; uniform float boost; uniform float mixAlt; uniform float soft;
varying vec2 vUv;
void main(){
  float d = fract(vUv.x - phase);
  float d2 = d * d; float tail = d2 * d * 0.7; float d8 = d2 * d2 * d2 * d2; float head = d8 * d8;
  vec3 c = mix(color, alt, mixAlt) * (0.75 + tail + boost * 0.35) + vec3(1.0) * head * (1.0 - soft);
  float a = mix(min(0.42 + tail + head, 1.0), 0.11 + tail * 0.25 + head * 0.3, soft);
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

type RingProps = { radius: number; color: string; tilt: [number, number]; y: number; dir: 1 | -1; offset: number; lime?: boolean };

function Ring({ radius, color, tilt, y, dir, offset, lime }: RingProps) {
  const head = useRef<THREE.Group>(null);
  const phase = useRef(offset);
  const mats = useMemo(() => {
    const mk = (soft: number) =>
      new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        blending: soft ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          color: { value: new THREE.Color(color) }, alt: { value: new THREE.Color(PALETTE.red) },
          phase: { value: 0 }, boost: { value: 0 }, mixAlt: { value: 0 }, soft: { value: soft },
        },
      });
    return { core: mk(0), halo: mk(1) };
  }, [color]);
  useEffect(() => () => { mats.core.dispose(); mats.halo.dispose(); }, [mats]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    phase.current = (phase.current + dt * sceneBus.speed * dir + 1) % 1;
    const dim = lime ? 1 - sceneBus.purple * 0.55 : 1;
    for (const m of [mats.core, mats.halo]) {
      m.uniforms["phase"]!.value = phase.current;
      m.uniforms["boost"]!.value = (sceneBus.glow - 1) * dim;
      m.uniforms["mixAlt"]!.value = sceneBus.red * 0.75;
    }
    if (head.current) {
      const a = phase.current * Math.PI * 2;
      head.current.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    }
  });

  return (
    <group position={[0, y, 0]} rotation={[0, 0, tilt[1]]}>
      <group rotation={[tilt[0], 0, 0]}>
        <mesh material={mats.core}>
          <torusGeometry args={[radius, 0.021, 8, 320]} />
        </mesh>
        <mesh material={mats.halo}>
          <torusGeometry args={[radius, 0.075, 8, 320]} />
        </mesh>
        <group ref={head}>
          <mesh>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <sprite scale={0.55}>
            <spriteMaterial map={glowTexture()} color={color} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
          </sprite>
        </group>
      </group>
    </group>
  );
}

export function OrbitalEnergy({ position, scale }: { position: [number, number, number]; scale: number }) {
  return (
    <group position={position} scale={scale}>
      <Ring radius={3.05} color={PALETTE.lime} tilt={[0.98, 0.3]} y={-0.85} dir={1} offset={0.1} lime />
      <Ring radius={3.35} color={PALETTE.uvNeon} tilt={[1.33, -0.05]} y={-2.2} dir={-1} offset={0.6} />
    </group>
  );
}
