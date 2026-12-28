"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Coil } from "./Cargo";
import { Box, C, damp, Mat, useLettering } from "./kit";
import Stage from "./Stage";

export type Storage = "rack" | "floor" | "shared" | "dedicated" | "industrial";

const N = 144;
const W = 15, D = 10.5;
const ROWS = [-3.6, -0.6, 2.4];
const BAYS = Array.from({ length: 8 }, (_, i) => -5.6 + i * 1.5);
const LEVELS = [0.12, 1.32, 2.52];
const KRAFT = ["#d2a672", "#c4935b", "#dcb684"];
interface Slot { p: [number, number, number]; c: string; s: number }

/** The same 144 pallet loads, rearranged for each way of storing. */
function layout(kind: Storage): Slot[] {
  return Array.from({ length: N }, (_, i) => {
    const row = i % 3, level = Math.floor(i / 3) % 3, bay = Math.floor(i / 9) % 8, half = Math.floor(i / 72);
    const rack: [number, number, number] = [BAYS[bay] - 0.34 + half * 0.68, LEVELS[level] + 0.5, ROWS[row]];
    const kraft = KRAFT[(i * 7) % 3];
    if (kind === "floor") {
      const col = i % 12, line = Math.floor(i / 12) % 6, up = Math.floor(i / 72);
      return { p: [-6 + col * 0.94 + Math.floor(col / 4) * 0.8, 0.5 + up * 0.92, -3.9 + line * 1.0 + Math.floor(line / 2) * 0.75], c: kraft, s: 1 };
    }
    if (kind === "industrial") return { p: [rack[0], 0.5, -4.1], c: kraft, s: row === 0 && level === 0 ? 1 : 0 };
    if (kind === "shared") return { p: rack, c: [C.navySoft, kraft, "#7f9bb8"][Math.floor(bay / 3)], s: 1 };
    if (kind === "dedicated") return { p: rack, c: bay >= 4 ? C.orange : "#dfe5ec", s: 1 };
    return { p: rack, c: kraft, s: 1 };
  });
}

function Loads({ kind }: { kind: Storage }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const still = useReducedMotion();
  const target = useMemo(() => layout(kind), [kind]);
  const live = useRef(target.map((t) => ({ p: new THREE.Vector3(...t.p), s: t.s, c: new THREE.Color(t.c) })));
  const goal = useMemo(() => target.map((t) => ({ p: new THREE.Vector3(...t.p), c: new THREE.Color(t.c) })), [target]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, raw) => {
    const mesh = ref.current!;
    const dt = Math.min(raw, 0.05);
    for (let i = 0; i < N; i++) {
      const a = live.current[i];
      const k = still ? 1 : 1 - Math.exp(-(5 + (i % 7) * 0.6) * dt);
      const gap = Math.hypot(goal[i].p.x - a.p.x, goal[i].p.z - a.p.z);
      a.p.lerp(goal[i].p, k);
      a.s += (target[i].s - a.s) * k;
      a.c.lerp(goal[i].c, k);
      o.position.copy(a.p);
      o.position.y += still ? 0 : Math.min(1.6, gap * 0.35); // lifted while travelling, like a forklift move
      o.scale.setScalar(Math.max(0.0001, a.s));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, a.c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} castShadow receiveShadow frustumCulled={false}>
      <boxGeometry args={[0.62, 0.84, 0.84]} />
      <meshStandardMaterial roughness={0.85} />
    </instancedMesh>
  );
}

function Racks({ show }: { show: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const still = useReducedMotion();
  useFrame((_, dt) => {
    const g = ref.current!;
    g.scale.y = still ? (show ? 1 : 0.001) : damp(g.scale.y, show ? 1 : 0.001, 8, Math.min(dt, 0.05));
    g.visible = g.scale.y > 0.01;
  });
  return (
    <group ref={ref}>
      {ROWS.map((z) => (
        <group key={z} position-z={z}>
          {Array.from({ length: 9 }, (_, i) => [-0.46, 0.46].map((dz) => <Box key={`${i}${dz}`} at={[-6.35 + i * 1.5, 1.85, dz]} size={[0.08, 3.7, 0.08]} c={C.navy} />))}
          {LEVELS.slice(1).flatMap((y) => [-0.46, 0.46].map((dz) => <Box key={`${y}${dz}`} at={[-0.35, y, dz]} size={[12.08, 0.11, 0.06]} c={C.orange} />))}
        </group>
      ))}
    </group>
  );
}

function Forklift() {
  const ref = useRef<THREE.Group>(null);
  const still = useReducedMotion();
  const t = useRef(1.2);
  useFrame((_, dt) => {
    if (still) return;
    t.current += Math.min(dt, 0.05) * 0.35;
    ref.current!.position.x = Math.sin(t.current) * 4.4;
    // Turn around only near the ends of the aisle.
    ref.current!.rotation.y = damp(ref.current!.rotation.y, Math.cos(t.current) >= 0 ? 0 : Math.PI, 5, dt);
  });
  return (
    <group ref={ref} position={[1.5, 0, 4.35]} scale={0.82}>
      <Box at={[-0.2, 0.55, 0]} size={[1.4, 0.6, 0.9]} c={C.orange} r={0.4} />
      <Box at={[-0.75, 0.8, 0]} size={[0.4, 0.5, 0.9]} c={C.navy} />
      <Box at={[-0.15, 1.92, 0]} size={[1.05, 0.06, 0.9]} c={C.navy} />
      {[-0.6, 0.32].flatMap((x) => [-0.4, 0.4].map((z) => <Box key={`${x}${z}`} at={[x, 1.38, z]} size={[0.06, 1.08, 0.06]} c={C.navy} />))}
      {[-0.28, 0.28].map((z) => <Box key={z} at={[0.62, 1.1, z]} size={[0.08, 2, 0.08]} c={C.steel} m={0.6} />)}
      {[-0.22, 0.22].map((z) => <Box key={z} at={[1.1, 0.2, z]} size={[0.95, 0.05, 0.12]} c={C.steel} m={0.6} />)}
      <Box at={[1.15, 0.62, 0]} size={[0.75, 0.75, 0.8]} c={KRAFT[0]} />
      {[-0.6, 0.35].flatMap((x) => [-0.42, 0.42].map((z) => <mesh key={`${x}${z}`} position={[x, 0.24, z]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.24, 0.24, 0.18, 24]} /><Mat c={C.tyre} /></mesh>))}
    </group>
  );
}

function Shell() {
  const sign = useLettering("JAIN ROAD CARRIERS", C.white);
  return (
    <group>
      <Box at={[0, -0.12, 0]} size={[W + 0.6, 0.24, D + 0.6]} c={C.concrete} r={0.9} />
      <Box at={[0, 2.6, -D / 2]} size={[W, 5.2, 0.16]} c={C.white} />
      <Box at={[-W / 2, 2.6, 0]} size={[0.16, 5.2, D]} c={C.white} />
      {Array.from({ length: 30 }, (_, i) => <Box key={i} at={[-7.2 + i * 0.5, 2.5, -D / 2 + 0.1]} size={[0.05, 5, 0.04]} c="#e6ebf1" cast={false} />)}
      <Box at={[0, 4.62, -D / 2 + 0.13]} size={[W, 0.9, 0.06]} c={C.navy} cast={false} />
      <mesh position={[0, 4.6, -D / 2 + 0.29]}><planeGeometry args={[6.4, 1.6]} /><meshStandardMaterial map={sign} transparent /></mesh>
      {[-2.6, 1.6].map((z) => (
        <group key={z} position={[-W / 2 + 0.1, 0, z]}>
          <Box at={[0, 1.4, 0]} size={[0.08, 2.8, 2.4]} c={C.navySoft} />
          {[0.5, 1.05, 1.6, 2.15].map((y) => <Box key={y} at={[0.05, y, 0]} size={[0.04, 0.46, 2.1]} c={C.orange} cast={false} />)}
        </group>
      ))}
      {[-W / 2, -W / 6, W / 6, W / 2].map((x) => <Box key={x} at={[x, 2.6, -D / 2 + 0.14]} size={[0.18, 5.2, 0.22]} c={C.navy} />)}
      {[3.55, 5.12].map((z) => <mesh key={z} rotation-x={-Math.PI / 2} position={[0, 0.012, z]}><planeGeometry args={[W - 0.6, 0.09]} /><Mat c="#f2c230" /></mesh>)}
    </group>
  );
}

function Heavy({ show }: { show: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const still = useReducedMotion();
  useFrame((_, dt) => {
    const g = ref.current!;
    g.scale.setScalar(still ? (show ? 1 : 0.001) : damp(g.scale.x, show ? 1 : 0.001, 7, Math.min(dt, 0.05)));
    g.visible = g.scale.x > 0.01;
  });
  return (
    <group ref={ref}>
      {[-5, -3.2, -1.4, 0.4].flatMap((x) => [-1.7, 0.4, 2.4].map((z) => <Coil key={`${x}${z}`} at={[x, 0.72, z]} />))}
      {[0, 1, 2, 3].flatMap((y) => [0, 1, 2, 3, 4].map((k) => <Box key={`${y}${k}`} at={[4.3, 0.2 + y * 0.32, -1.8 + k * 1.05]} size={[4.2, 0.2, 0.7]} c={C.steel} m={0.6} r={0.35} />))}
    </group>
  );
}

function World({ kind }: { kind: Storage }) {
  const still = useReducedMotion();
  const { camera, pointer, size, invalidate } = useThree();
  const zones = useRef<THREE.Group>(null);
  useEffect(() => invalidate(), [kind, invalidate]);
  useFrame((_, raw) => {
    const dt = still ? 10 : Math.min(raw, 0.05);
    const d = Math.max(27, 40 / Math.max(size.width / size.height, 0.72));
    const a = 0.52 + (still ? 0 : pointer.x * 0.16);
    camera.position.x = damp(camera.position.x, Math.sin(a) * d * 0.86, 4, dt);
    camera.position.z = damp(camera.position.z, Math.cos(a) * d * 0.86, 4, dt);
    camera.position.y = damp(camera.position.y, d * 0.5 + (still ? 0 : pointer.y * 0.8), 4, dt);
    camera.lookAt(0, 1.5, 0);
    zones.current!.visible = kind === "dedicated";
  });
  return (
    <group>
      <Shell />
      <Racks show={kind === "rack" || kind === "shared" || kind === "dedicated"} />
      <Loads kind={kind} />
      <Heavy show={kind === "industrial"} />
      <Forklift />
      <group ref={zones}>
        <mesh rotation-x={-Math.PI / 2} position={[2.65, 0.015, -0.6]}><planeGeometry args={[6.3, 8]} /><meshStandardMaterial color={C.orange} transparent opacity={0.22} /></mesh>
      </group>
    </group>
  );
}

export default function WarehouseScene({ kind, className }: { kind: Storage; className?: string }) {
  return (
    <Stage poster="/posters/warehouse.webp" camera={[11.5, 13.5, 20]} fov={29} shadow={12} className={className}
      label={`3D cutaway of a warehouse arranged for ${{ rack: "pallet and rack", floor: "floor", shared: "shared", dedicated: "dedicated", industrial: "industrial" }[kind]} storage`}>
      <World kind={kind} />
    </Stage>
  );
}
