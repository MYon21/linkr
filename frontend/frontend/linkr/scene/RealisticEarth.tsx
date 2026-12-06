import { useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import dayAsset from "@/assets/earth-day.jpg.asset.json";
import nightAsset from "@/assets/earth-night.jpg.asset.json";
import dataAsset from "@/assets/earth-surface-data.jpg.asset.json";
import { PALETTE, sceneBus } from "./sceneBus";

const HALO = 1.14;
const SUN = new THREE.Vector3(-0.86, 0.46, 0.22).normalize();

const VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SURFACE_FRAG = /* glsl */ `
uniform sampler2D dayMap; uniform sampler2D nightMap; uniform sampler2D dataMap;
uniform vec3 sunDir; uniform vec3 atmo; uniform vec3 lime;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vP);
  float ndl = dot(n, sunDir);
  float dayAmt = smoothstep(-0.2, 0.45, ndl);
  vec3 day = texture2D(dayMap, vUv).rgb;
  vec3 data = texture2D(dataMap, vUv).rgb;
  float lum = dot(day, vec3(0.299, 0.587, 0.114));
  day = mix(vec3(lum), day, 1.35);
  float ocean = 1.0 - smoothstep(0.25, 0.6, data.g);
  day = mix(day, day * vec3(0.55, 0.85, 1.6) + vec3(0.0, 0.015, 0.06), ocean * 0.7);
  vec3 col = day * (0.03 + 1.7 * max(ndl, 0.0));
  vec3 h = normalize(v + sunDir);
  float sp = max(dot(n, h), 0.0);
  sp = sp * sp; sp = sp * sp; sp = sp * sp; sp = sp * sp; sp = sp * sp;
  col += vec3(0.6, 0.8, 1.0) * sp * ocean * 0.55;
  vec3 night = texture2D(nightMap, vUv).rgb;
  float nl = max(night.r, max(night.g, night.b));
  vec3 lights = night * vec3(1.0, 0.82, 0.5) * 2.4 + lime * nl * nl * 1.4;
  col += lights * (1.0 - dayAmt);
  col += vec3(0.0, 0.02, 0.07) * (1.0 - dayAmt);
  float f = 1.0 - max(dot(n, v), 0.0);
  float fres = f * f * f * f;
  col += atmo * fres * (0.35 + 0.75 * dayAmt);
  gl_FragColor = vec4(min(col, vec3(4.0)), 1.0);
  #include <colorspace_fragment>
}`;

const CLOUD_FRAG = /* glsl */ `
uniform sampler2D dataMap; uniform vec3 sunDir;
varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 n = normalize(vN);
  float c = smoothstep(0.18, 0.9, texture2D(dataMap, vUv).b);
  float ndl = dot(n, sunDir);
  float lit = 0.04 + 1.1 * smoothstep(-0.1, 0.6, ndl);
  gl_FragColor = vec4(vec3(0.92, 0.96, 1.0) * lit, c * 0.85);
  #include <colorspace_fragment>
}`;

const ATMO_VERT = /* glsl */ `
varying vec3 vNv;
void main(){ vNv = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ATMO_FRAG = /* glsl */ `
uniform vec3 atmo; uniform float shimmer; uniform float limb; varying vec3 vNv;
void main(){
  // 0 at the outer edge of the shell, 1 where it meets the planet's limb
  float d = clamp(-dot(normalize(vNv), vec3(0.0, 0.0, 1.0)) / limb, 0.0, 1.0);
  float i = d * d * d * 1.15 * shimmer;
  gl_FragColor = vec4(atmo * i, i);
  #include <colorspace_fragment>
}`;

const ARC_VERT = /* glsl */ `
attribute float aT; attribute float aOff; varying float vT; varying float vOff;
void main(){ vT = aT; vOff = aOff; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ARC_FRAG = /* glsl */ `
uniform float time; uniform vec3 lime; uniform vec3 cyan; uniform float boost; varying float vT; varying float vOff;
void main(){
  float d = fract(vT - time * (0.16 + boost * 0.3) + vOff);
  float pulse = smoothstep(0.82, 1.0, d);
  vec3 c = mix(lime * 0.75, mix(lime, vec3(1.0), 0.5), pulse) + cyan * 0.12;
  gl_FragColor = vec4(c, 0.2 + pulse * 0.8);
  #include <colorspace_fragment>
}`;

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function latLon(lat: number, lon: number, r = 1) {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  return new THREE.Vector3(-Math.cos(phi) * Math.sin(theta) * r, Math.cos(theta) * r, Math.sin(phi) * Math.sin(theta) * r);
}

/** Illustrative network only: seeded, fictional points. Not real users, locations or messages. */
function buildNetwork() {
  const rnd = mulberry(7);
  const nodes: THREE.Vector3[] = [];
  for (let i = 0; i < 46; i++) {
    const wide = i > 30;
    const lat = -48 + rnd() * 106;
    const lon = wide ? -180 + rnd() * 360 : -150 + rnd() * 125;
    nodes.push(latLon(lat, lon, 1.004));
  }
  const pos: number[] = [];
  const ts: number[] = [];
  const offs: number[] = [];
  const SEG = 28;
  for (let i = 0; i < nodes.length; i++) {
    for (let k = 0; k < 2; k++) {
      const a = nodes[i]!;
      const b = nodes[Math.floor(rnd() * nodes.length)]!;
      const dist = a.distanceTo(b);
      if (dist < 0.15 || dist > 1.3) continue;
      const off = rnd();
      let prev = a.clone();
      for (let s = 1; s <= SEG; s++) {
        const t = s / SEG;
        const p = a.clone().lerp(b, t).normalize().multiplyScalar(1.004 + Math.sin(Math.PI * t) * dist * 0.16);
        pos.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        ts.push((s - 1) / SEG, t);
        offs.push(off, off);
        prev = p;
      }
    }
  }
  const arcs = new THREE.BufferGeometry();
  arcs.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  arcs.setAttribute("aT", new THREE.Float32BufferAttribute(ts, 1));
  arcs.setAttribute("aOff", new THREE.Float32BufferAttribute(offs, 1));

  const grid: number[] = [];
  const ring = (fn: (a: number) => THREE.Vector3) => {
    let p = fn(0);
    for (let s = 1; s <= 96; s++) {
      const q = fn((s / 96) * 360);
      grid.push(p.x, p.y, p.z, q.x, q.y, q.z);
      p = q;
    }
  };
  for (let lat = -75; lat <= 75; lat += 15) ring((a) => latLon(lat, a - 180, 1.002));
  for (let lon = -180; lon < 180; lon += 15) ring((a) => latLon(a / 2 - 90, lon, 1.002));
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(grid, 3));
  return { nodes, arcs, gridGeo };
}

type Props = { position: [number, number, number]; radius: number; detail: number; onReady: () => void };

export function RealisticEarth({ position, radius, detail, onReady }: Props) {
  const { day, night, data } = useTexture({ day: dayAsset.url, night: nightAsset.url, data: dataAsset.url });
  const spin = useRef<THREE.Group>(null);
  const clouds = useRef<THREE.Mesh>(null);
  const nodesRef = useRef<THREE.InstancedMesh>(null);
  const { gl, camera, size } = useThree();

  const mats = useMemo(() => {
    day.colorSpace = THREE.SRGBColorSpace;
    night.colorSpace = THREE.SRGBColorSpace;
    data.colorSpace = THREE.NoColorSpace;
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    for (const t of [day, night, data]) {
      t.anisotropy = aniso;
      t.wrapS = THREE.RepeatWrapping;
      t.needsUpdate = true;
    }
    const atmo = new THREE.Color(PALETTE.atmo);
    const lime = new THREE.Color(PALETTE.lime);
    const surface = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: SURFACE_FRAG,
      uniforms: { dayMap: { value: day }, nightMap: { value: night }, dataMap: { value: data }, sunDir: { value: SUN }, atmo: { value: atmo }, lime: { value: lime } },
    });
    const cloud = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
      uniforms: { dataMap: { value: data }, sunDir: { value: SUN } },
    });
    const halo = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG, side: THREE.BackSide, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { atmo: { value: new THREE.Color("#2a9bff") }, shimmer: { value: 1 }, limb: { value: Math.sqrt(1 - 1 / (HALO * HALO)) } },
    });
    const arc = new THREE.ShaderMaterial({
      vertexShader: ARC_VERT, fragmentShader: ARC_FRAG, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, lime: { value: lime }, cyan: { value: new THREE.Color(PALETTE.cyan) }, boost: { value: 0 } },
    });
    return { surface, cloud, halo, arc };
  }, [day, night, data, gl]);

  const net = useMemo(buildNetwork, []);
  const scratch = useMemo(() => ({ o: new THREE.Object3D(), v: new THREE.Vector3(), e: new THREE.Vector3() }), []);

  useEffect(() => {
    onReady();
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      net.arcs.dispose();
      net.gridGeo.dispose();
    };
  }, [mats, net, onReady]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    if (spin.current) spin.current.rotation.y = -0.12 + Math.sin(t * 0.045) * 0.3 + t * 0.004;
    if (clouds.current) clouds.current.rotation.y += dt * 0.006;
    mats.arc.uniforms["time"]!.value = t;
    mats.arc.uniforms["boost"]!.value = Math.max(0, sceneBus.glow - 1);
    mats.halo.uniforms["shimmer"]!.value = 1 + Math.sin(t * 0.8) * 0.06;
    const im = nodesRef.current;
    if (im) {
      net.nodes.forEach((p, i) => {
        scratch.o.position.copy(p);
        scratch.o.scale.setScalar(0.007 + 0.004 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.7)));
        scratch.o.updateMatrix();
        im.setMatrixAt(i, scratch.o.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
    }
    // Publish where the globe sits on screen so fragments can travel around it.
    scratch.v.set(position[0], position[1], position[2]);
    spin.current?.parent?.parent?.localToWorld(scratch.v);
    scratch.e.copy(scratch.v).project(camera);
    const dist = camera.position.distanceTo(scratch.v);
    const persp = camera as THREE.PerspectiveCamera;
    const pxPerUnit = size.height / (2 * dist * Math.tan(THREE.MathUtils.degToRad(persp.fov / 2)));
    sceneBus.earth.x = (scratch.e.x * 0.5 + 0.5) * size.width;
    sceneBus.earth.y = (-scratch.e.y * 0.5 + 0.5) * size.height;
    sceneBus.earth.r = radius * pxPerUnit;
  });

  return (
    <group position={position} rotation={[0.3, 0, 0.3]} scale={radius}>
      <group ref={spin}>
        <mesh material={mats.surface}>
          <sphereGeometry args={[1, detail, detail / 2]} />
        </mesh>
        <mesh ref={clouds} material={mats.cloud} scale={1.008}>
          <sphereGeometry args={[1, detail, detail / 2]} />
        </mesh>
        <lineSegments geometry={net.gridGeo}>
          <lineBasicMaterial color={PALETTE.cyan} transparent opacity={0.09} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </lineSegments>
        <lineSegments geometry={net.arcs} material={mats.arc} />
        <instancedMesh ref={nodesRef} args={[undefined, undefined, net.nodes.length]}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color="#d8ff5a" toneMapped={false} />
        </instancedMesh>
      </group>
      <mesh material={mats.halo} scale={HALO}>
        <sphereGeometry args={[1, 64, 32]} />
      </mesh>
    </group>
  );
}
