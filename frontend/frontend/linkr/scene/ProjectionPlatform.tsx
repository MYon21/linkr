import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { glowTexture } from "./glow";
import { PALETTE, sceneBus } from "./sceneBus";

const BEAM_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BEAM_FRAG = /* glsl */ `
uniform vec3 a; uniform vec3 b; uniform float power; uniform float time; varying vec2 vUv;
void main(){
  float f = 1.0 - vUv.y; f = f * f;
  float streak = 0.75 + 0.25 * sin(vUv.x * 150.0 + time * 1.5);
  vec3 c = mix(a, b, 0.5 + 0.5 * sin(vUv.x * 6.2831));
  gl_FragColor = vec4(c * streak, f * 0.15 * power);
  #include <colorspace_fragment>
}`;

const lime = new THREE.Color(PALETTE.lime);
const uv = new THREE.Color(PALETTE.uvNeon);
const red = new THREE.Color(PALETTE.red);

export function ProjectionPlatform({ position, scale }: { position: [number, number, number]; scale: number }) {
  const segs = useRef<THREE.Group>(null);
  const gears = useRef<THREE.Group>(null);
  const limeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: lime.clone(), toneMapped: false }), []);
  const uvMat = useMemo(() => new THREE.MeshBasicMaterial({ color: uv.clone(), toneMapped: false }), []);
  const chrome = useMemo(() => new THREE.MeshStandardMaterial({ color: "#161924", metalness: 1, roughness: 0.2 }), []);
  const top = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0b0d16", metalness: 1, roughness: 0.22, envMapIntensity: 0.32 }), []);
  const ringMats = useMemo(
    () => [0, 1, 2].map((i) => new THREE.MeshBasicMaterial({ color: i === 1 ? uv.clone() : lime.clone(), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })),
    [],
  );
  const beam = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { a: { value: lime.clone() }, b: { value: uv.clone() }, power: { value: 1 }, time: { value: 0 } },
    }),
    [],
  );
  const spill = useMemo(() => [PALETTE.lime, PALETTE.uv].map((c) => new THREE.MeshBasicMaterial({ map: glowTexture(), color: c, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })), []);
  useEffect(() => () => {
    [limeMat, uvMat, chrome, top, beam, ...ringMats, ...spill].forEach((m) => m.dispose());
  }, [limeMat, uvMat, chrome, top, beam, ringMats, spill]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const g = sceneBus.glow;
    if (segs.current) segs.current.rotation.y += dt * (0.25 + sceneBus.speed * 2.2);
    if (gears.current) gears.current.rotation.y -= dt * (0.12 + sceneBus.speed);
    const limeLevel = Math.min(1.6, (0.55 + 0.45 * g) * (1 - sceneBus.purple * 0.6));
    limeMat.color.copy(lime).lerp(red, sceneBus.red * 0.8).multiplyScalar(limeLevel);
    uvMat.color.copy(uv).lerp(red, sceneBus.red * 0.5).multiplyScalar(Math.min(1.6, 0.6 + 0.4 * g + sceneBus.purple * 0.4));
    ringMats.forEach((m, i) => {
      m.opacity = Math.min(1, (0.35 + 0.3 * Math.sin(t * 1.8 - i * 1.1) + 0.25 * g) * (i === 1 ? 1 : 1 - sceneBus.purple * 0.5));
      m.color.copy(i === 1 ? uv : lime).lerp(red, sceneBus.red * 0.8);
    });
    beam.uniforms["power"]!.value = 0.6 + 0.5 * g;
    beam.uniforms["time"]!.value = t;
    (beam.uniforms["a"]!.value as THREE.Color).copy(lime).lerp(uv, sceneBus.purple * 0.8).lerp(red, sceneBus.red);
    spill[0]!.opacity = 0.34 * Math.min(1.5, g) * (1 - sceneBus.purple * 0.7);
    spill[1]!.opacity = 0.34 + sceneBus.purple * 0.2;
  });

  const flat: [number, number, number] = [-Math.PI / 2, 0, 0];
  const torus: [number, number, number] = [Math.PI / 2, 0, 0];
  return (
    <group position={position} scale={[scale, scale * 0.52, scale]}>
      {/* light spill and reflection on the floor */}
      <mesh rotation={flat} position={[-1.2, -0.03, 0.4]} material={spill[0]!} scale={[9.5, 6.5, 1]}><planeGeometry /></mesh>
      <mesh rotation={flat} position={[1.4, -0.035, -0.2]} material={spill[1]!} scale={[10.5, 7, 1]}><planeGeometry /></mesh>
      <mesh rotation={flat} position={[0, -0.02, 0]} scale={[8.4, 8.4, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={glowTexture()} color="#000000" transparent opacity={0.85} depthWrite={false} />
      </mesh>
      {/* three machined tiers */}
      <mesh position={[0, 0.24, 0]} material={chrome}><cylinderGeometry args={[3.5, 3.66, 0.48, 128]} /></mesh>
      <mesh position={[0, 0.65, 0]} material={chrome}><cylinderGeometry args={[2.86, 2.98, 0.34, 128]} /></mesh>
      <mesh position={[0, 0.93, 0]} material={chrome}><cylinderGeometry args={[2.14, 2.24, 0.22, 128]} /></mesh>
      <mesh position={[0, 1.041, 0]} rotation={flat} material={top}><circleGeometry args={[2.14, 128]} /></mesh>
      <mesh position={[0, 0.481, 0]} rotation={flat} material={top}><ringGeometry args={[2.98, 3.5, 128]} /></mesh>
      <mesh position={[0, 0.821, 0]} rotation={flat} material={top}><ringGeometry args={[2.24, 2.86, 128]} /></mesh>
      {/* illuminated channels */}
      <mesh position={[0, 0.03, 0]} rotation={torus} material={uvMat}><torusGeometry args={[3.68, 0.035, 10, 200]} /></mesh>
      <mesh position={[0, 0.26, 0]} rotation={torus} material={uvMat}><torusGeometry args={[3.585, 0.016, 10, 200]} /></mesh>
      <mesh position={[0, 0.83, 0]} rotation={torus} material={uvMat}><torusGeometry args={[2.88, 0.024, 10, 200]} /></mesh>
      <mesh position={[0, 1.045, 0]} rotation={torus} material={limeMat}><torusGeometry args={[2.15, 0.026, 10, 200]} /></mesh>
      <group ref={segs} position={[0, 0.485, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, (i * Math.PI) / 2]} material={limeMat}>
            <torusGeometry args={[3.5, 0.038, 10, 60, 1.05]} />
          </mesh>
        ))}
      </group>
      {/* rotating mechanical section */}
      <group ref={gears} position={[0, 0.495, 0]}>
        {Array.from({ length: 28 }, (_, i) => {
          const a = (i / 28) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 3.22, 0, Math.sin(a) * 3.22]} rotation={[0, -a, 0]} material={i % 7 === 0 ? uvMat : chrome}>
              <boxGeometry args={[0.2, 0.04, 0.34]} />
            </mesh>
          );
        })}
      </group>
      {/* projection rings and beam */}
      <mesh position={[0, 1.047, 0]} rotation={flat} material={ringMats[0]!}><ringGeometry args={[1.52, 1.58, 128]} /></mesh>
      <mesh position={[0, 1.048, 0]} rotation={flat} material={ringMats[1]!}><ringGeometry args={[1.08, 1.12, 128]} /></mesh>
      <mesh position={[0, 1.049, 0]} rotation={flat} material={ringMats[2]!}><ringGeometry args={[0.62, 0.65, 96]} /></mesh>
      <mesh position={[0, 1.85, 0]} material={beam}><cylinderGeometry args={[1.95, 1.55, 1.6, 96, 1, true]} /></mesh>
    </group>
  );
}
