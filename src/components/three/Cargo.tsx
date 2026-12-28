"use client";
import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { Box, C, Mat } from "./kit";
import type { Industry } from "./industry";
import { DECK, WIDTH } from "./Truck";

function useRing(outer: number, inner: number, depth: number) {
  return useMemo(() => {
    const s = new THREE.Shape().absarc(0, 0, outer, 0, Math.PI * 2, false);
    s.holes.push(new THREE.Path().absarc(0, 0, inner, 0, Math.PI * 2, true));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 40 });
    g.translate(0, 0, -depth / 2);
    return g;
  }, [outer, inner, depth]);
}

const row = (length: number, pitch: number, pad = 0.35) => {
  const n = Math.max(1, Math.floor((length - pad * 2) / pitch));
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch);
};

export function Coil({ at, r = 0.66 }: { at: [number, number, number]; r?: number }) {
  const ring = useRing(r, r * 0.42, 1.3);
  return (
    <group position={at}>
      <mesh geometry={ring} castShadow receiveShadow><Mat c="#b9c3cf" r={0.28} m={0.75} /></mesh>
      {[-0.35, 0.35].map((z) => <mesh key={z} position-z={z}><cylinderGeometry args={[r + 0.035, r + 0.035, 0.05, 40, 1, true]} /><Mat c={C.navy} /></mesh>)}
      {[-0.38, 0.38].map((x) => <Box key={x} at={[x, -r + 0.07, 0]} size={[0.2, 0.2, 1.5]} c={C.kraft} />)}
    </group>
  );
}

function Wheelset({ x }: { x: number }) {
  const wheel = useRing(0.56, 0.12, 0.12);
  return (
    <group position={[x, DECK + 0.6, 0]}>
      <mesh rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.1, 0.1, 2.05, 20]} /><Mat c={C.steel} r={0.3} m={0.7} /></mesh>
      {[-0.72, 0.72].map((z) => (
        <group key={z} position-z={z}>
          <mesh geometry={wheel} castShadow><Mat c="#8693a3" r={0.35} m={0.7} /></mesh>
          <mesh rotation-x={Math.PI / 2} position-z={-Math.sign(z) * 0.1}><cylinderGeometry args={[0.62, 0.62, 0.05, 40]} /><Mat c="#6d7b8c" r={0.4} m={0.7} /></mesh>
        </group>
      ))}
      {[-0.5, 0.5].map((dx) => <Box key={dx} at={[dx, -0.52, 0]} size={[0.16, 0.16, 1.9]} c={C.kraft} />)}
    </group>
  );
}

const Drum = ({ at, c }: { at: [number, number, number]; c: string }) => (
  <group position={at}>
    <mesh castShadow receiveShadow><cylinderGeometry args={[0.27, 0.27, 0.78, 24]} /><Mat c={c} r={0.35} m={0.15} /></mesh>
    {[-0.14, 0.14, 0.385].map((y) => <mesh key={y} position-y={y}><cylinderGeometry args={[0.285, 0.285, 0.04, 24]} /><Mat c={c} r={0.3} m={0.2} /></mesh>)}
    <mesh position-y={0.4}><cylinderGeometry args={[0.25, 0.25, 0.02, 24]} /><Mat c="#e8ecf1" r={0.3} m={0.4} /></mesh>
  </group>
);

/** What sits on the bed. Quantity follows the bed length, so a longer truck visibly carries more. */
export default function Cargo({ kind, length }: { kind: Industry; length: number }) {
  if (kind === "metals")
    return <>{row(length, 1.55).map((x, i, all) =>
      all.length > 2 && i === 0
        ? <group key={i}>{[0, 1, 2].flatMap((y) => [-0.6, -0.2, 0.2, 0.6].map((z) => (
            <mesh key={`${y}${z}`} position={[x, DECK + 0.2 + y * 0.24, z]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.11, 0.11, 1.4, 6]} /><Mat c={C.steel} r={0.35} m={0.7} /></mesh>
          )))}</group>
        : <Coil key={i} at={[x, DECK + 0.7, 0]} />)}</>;
  if (kind === "paper")
    return <>{row(length, 1.08).flatMap((x) => [-0.55, 0.55].map((z) => (
      <group key={`${x}${z}`} position={[x, DECK + 0.72, z]}>
        <mesh castShadow receiveShadow><cylinderGeometry args={[0.5, 0.5, 1.42, 40]} /><Mat c="#f4f1ea" r={0.85} /></mesh>
        <mesh position-y={0.715}><cylinderGeometry args={[0.12, 0.12, 0.02, 24]} /><Mat c="#8a633a" /></mesh>
        <mesh position-y={0.25}><cylinderGeometry args={[0.505, 0.505, 0.16, 40]} /><Mat c={C.navy} r={0.8} /></mesh>
      </group>
    )))}</>;
  if (kind === "defence")
    return <>{row(length, 1.4).flatMap((x, i) => [-0.54, 0.54].flatMap((z, j) => (i + j) % 3 === 2 ? [0] : [0, 1]).map((y, k) => {
      const z = [-0.54, 0.54][k > 0 && (y === 0 || k > 1) ? 1 : 0];
      return (
        <group key={`${x}${k}`} position={[x, DECK + 0.34 + y * 0.66, z]}>
          <RoundedBox args={[1.28, 0.62, 0.98]} radius={0.04} castShadow receiveShadow><Mat c={C.olive} r={0.8} /></RoundedBox>
          {[-0.4, 0.4].map((d) => <Box key={d} at={[d, 0, 0]} size={[0.08, 0.64, 1.0]} c="#4f563a" />)}
          <Box at={[0, 0.12, 0]} size={[1.3, 0.03, 1.0]} c="#4f563a" cast={false} />
        </group>
      );
    }))}</>;
  if (kind === "railways") return <>{row(length, 1.42).map((x) => <Wheelset key={x} x={x} />)}</>;
  if (kind === "hospitality")
    return <>{row(length, 1.0).flatMap((x, i) => [-0.74, 0, 0.74].flatMap((z, j) => {
      const high = [2, 3, 2][(i + j) % 3];
      return Array.from({ length: high }, (_, y) => (
        <group key={`${x}${z}${y}`} position={[x, DECK + 0.29 + y * 0.56, z]}>
          <Box at={[0, 0, 0]} size={[0.92, 0.53, 0.7]} c={["#d2a672", "#c4935b", "#dcb684"][(i + j + y) % 3]} r={0.9} />
          <Box at={[0, 0, 0]} size={[0.1, 0.54, 0.71]} c="#efe0c8" cast={false} />
        </group>
      ));
    }))}</>;
  return <>{row(length, 1.28).map((x, i) => (
    <group key={x} position={[x, DECK, 0]}>
      <Box at={[0, 0.08, 0]} size={[1.18, 0.12, WIDTH - 0.3]} c={C.kraft} />
      {[-0.3, 0.3].flatMap((dx) => [-0.88, -0.29, 0.29, 0.88].flatMap((z, j) => [0, 1].map((y) => (
        <Drum key={`${dx}${z}${y}`} at={[dx, 0.55 + y * 0.81, z]} c={[C.navy, C.white, "#2f6f8f", "#e7b53c"][(i + j) % 4]} />
      ))))}
    </group>
  ))}</>;
}
