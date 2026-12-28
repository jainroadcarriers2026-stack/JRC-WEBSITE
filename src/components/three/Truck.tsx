"use client";
import { useFrame } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { Box, C, Mat, useLettering, useProfile } from "./kit";

const R = 0.5; // wheel radius
export const DECK = 1.18; // load-bed height
export const WIDTH = 2.4;
const TALL = 2.5;

function Wheel({ at, spin }: { at: [number, number, number]; spin: number }) {
  const ref = useRef<THREE.Group>(null);
  const still = useReducedMotion();
  const tyre = useMemo(() => {
    const p = [[0.27, -0.17], [0.44, -0.17], [0.49, -0.13], [R, -0.06], [R, 0.06], [0.49, 0.13], [0.44, 0.17], [0.27, 0.17]];
    return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  }, []);
  useFrame((_, dt) => { if (ref.current && !still) ref.current.rotation.z -= (spin / R) * Math.min(dt, 0.05); });
  const out = Math.sign(at[2]);
  return (
    <group position={at} ref={ref}>
      <mesh geometry={tyre} rotation-x={Math.PI / 2} castShadow><Mat c={C.tyre} r={0.85} side={THREE.DoubleSide} /></mesh>
      <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.29, 0.29, 0.22, 28]} /><Mat c="#e3e8ee" r={0.35} m={0.5} /></mesh>
      <mesh rotation-x={Math.PI / 2} position-z={out * 0.12}><cylinderGeometry args={[0.1, 0.13, 0.1, 20]} /><Mat c={C.steel} r={0.3} m={0.7} /></mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} position={[Math.cos(i * 1.047) * 0.19, Math.sin(i * 1.047) * 0.19, out * 0.12]}><sphereGeometry args={[0.025, 8, 8]} /><Mat c={C.tyre} /></mesh>
      ))}
    </group>
  );
}

const Axle = ({ x, spin }: { x: number; spin: number }) => (
  <><mesh position={[x, R, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.09, 0.09, 1.8, 12]} /><Mat c={C.tyre} /></mesh>{[-1, 1].map((s) => <Wheel key={s} at={[x, R, s * 1.02]} spin={spin} />)}</>
);

/** Cab-over tractor, the common shape on Indian highways. Nose points to +x. */
function Cab({ color }: { color: string }) {
  const shell = useProfile([[-0.95, 0.72], [-0.52, 0.72], [-0.42, 0.95], [-0.2, 1.12], [0.1, 1.18], [0.4, 1.12], [0.62, 0.95], [0.72, 0.72], [0.98, 0.72], [1.06, 1.7], [0.78, 3.02], [0.5, 3.16], [-0.95, 3.16]], WIDTH, 0.09);
  const deflector = useProfile([[-0.9, 3.14], [0.3, 3.14], [-0.55, 3.66], [-0.9, 3.7]], 1.9, 0.06);
  const window_ = useProfile([[-0.3, 1.86], [0.82, 1.86], [0.6, 2.82], [-0.3, 2.82]], WIDTH + 0.02, 0.02);
  const screen = useProfile([[0, 0], [0.05, 0], [0.05, 1.06], [0, 1.06]], 2.02, 0.02);
  return (
    <group>
      <mesh geometry={shell} castShadow receiveShadow><Mat c={color} r={0.32} m={0.05} /></mesh>
      <mesh geometry={deflector} castShadow><Mat c={color} r={0.32} m={0.05} /></mesh>
      <mesh geometry={window_}><Mat c={C.glass} r={0.08} m={0.4} /></mesh>
      <mesh geometry={screen} position={[1.0, 1.82, 0]} rotation-z={0.21}><Mat c={C.glass} r={0.06} m={0.45} /></mesh>
      <Box at={[0.86, 2.99, 0]} size={[0.34, 0.07, 2.2]} c={C.navy} />
      {/* grille, bumper, lamps */}
      <Box at={[1.03, 1.42, 0]} size={[0.07, 0.42, 1.5]} c={C.navy} r={0.4} />
      {[1.3, 1.42, 1.54].map((y) => <Box key={y} at={[1.07, y, 0]} size={[0.03, 0.025, 1.4]} c={C.steel} r={0.3} m={0.6} />)}
      <Box at={[0.96, 0.66, 0]} size={[0.36, 0.42, WIDTH]} c={C.navySoft} r={0.5} />
      {[-0.86, 0.86].map((z) => (
        <mesh key={z} position={[1.1, 0.98, z]}><boxGeometry args={[0.08, 0.2, 0.42]} /><meshStandardMaterial color="#fff" emissive="#fff4dc" emissiveIntensity={0.9} /></mesh>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[0.88, 2.3, s * 1.36]}>
          <Box at={[0, 0, 0]} size={[0.1, 0.58, 0.24]} c={C.navy} />
          <Box at={[-0.05, 0.26, -s * 0.12]} size={[0.05, 0.05, 0.26]} c={C.navy} />
        </group>
      ))}
      {/* door seams, handle and wheel arches */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box at={[-0.4, 1.85, s * 1.2]} size={[0.02, 1.95, 0.02]} c={C.navy} cast={false} />
          <Box at={[-0.2, 1.68, s * 1.215]} size={[0.22, 0.05, 0.03]} c={C.navy} cast={false} />
          <mesh position={[0.1, R + 0.06, s * 1.17]} castShadow><torusGeometry args={[0.62, 0.07, 10, 32, Math.PI]} /><Mat c={C.navy} r={0.7} /></mesh>
          <Box at={[-0.76, 0.64, s * 1.05]} size={[0.36, 0.08, 0.22]} c={C.navySoft} />
        </group>
      ))}
    </group>
  );
}

export type Body = "container" | "open" | "closed";

/** `length` is the load bed in metres. The bed stretches from the back of the cab. */
export default function Truck({ length = 9.75, body = "container", cab = C.orange, spin = 0, children }: {
  length?: number; body?: Body; cab?: string; spin?: number; children?: ReactNode;
}) {
  const front = length / 2; // bed runs from -front to +front; cab sits ahead of it
  const lettering = useLettering("JAIN ROAD CARRIERS", C.navy);
  const rear = -front + Math.min(1.9, length * 0.24);
  const axles = length > 8.5 ? [rear, rear + 1.12, rear + 2.24] : length > 6 ? [rear, rear + 1.12] : [rear];
  const ribs = Math.round(length / 0.32);
  const posts = Math.max(2, Math.round(length / 1.6));
  return (
    <group>
      <group position={[front + 1.12, 0, 0]}><Cab color={cab} /></group>
      <Axle x={front + 1.22} spin={spin} />
      {axles.map((x) => <Axle key={x} x={x} spin={spin} />)}
      {[-0.42, 0.42].map((z) => <Box key={z} at={[0.4, 0.86, z]} size={[length + 1.6, 0.2, 0.12]} c={C.navy} />)}
      <Box at={[0, 1.08, 0]} size={[length, 0.16, WIDTH]} c={C.navySoft} />
      {/* side guards and mudflaps */}
      {[-1, 1].map((s) => {
        const from = axles.at(-1)! + 0.75, to = front - 0.35;
        return to - from > 0.6 ? [0.55, 0.8].map((y) => <Box key={`${s}${y}`} at={[(from + to) / 2, y, s * 1.12]} size={[to - from, 0.08, 0.04]} c={C.steel} m={0.5} r={0.4} />) : null;
      })}
      <Box at={[-front - 0.02, 0.82, 0]} size={[0.08, 0.18, WIDTH - 0.1]} c={C.navy} />
      {[-0.95, 0.95].map((z) => <mesh key={z} position={[-front - 0.07, 0.84, z]}><boxGeometry args={[0.04, 0.1, 0.3]} /><meshStandardMaterial color="#c33" emissive="#a11" emissiveIntensity={0.5} /></mesh>)}

      {body === "container" && (
        <group>
          <Box at={[0, DECK + TALL / 2, 0]} size={[length, TALL, WIDTH]} c={C.white} r={0.5} />
          {[-1, 1].map((s) => (
            <group key={s}>
              {Array.from({ length: ribs }, (_, i) => {
                const x = -front + ((i + 0.5) * length) / ribs;
                return Math.abs(x) < length * 0.4
                  ? null
                  : <Box key={i} at={[x, DECK + TALL / 2, s * (WIDTH / 2 + 0.015)]} size={[0.1, TALL - 0.3, 0.05]} c="#f1f4f8" cast={false} />;
              })}
              <Box at={[0, DECK + 0.2, s * (WIDTH / 2 + 0.02)]} size={[length, 0.26, 0.04]} c={C.orange} cast={false} />
              <Box at={[0, DECK + TALL - 0.05, s * (WIDTH / 2 + 0.01)]} size={[length + 0.04, 0.12, 0.08]} c="#e4e9ef" />
              <mesh position={[0, DECK + TALL / 2 + 0.12, s * (WIDTH / 2 + 0.03)]} rotation-y={s < 0 ? Math.PI : 0}>
                <planeGeometry args={[length * 0.76, (length * 0.76) / 4]} />
                <meshStandardMaterial map={lettering} transparent roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
              </mesh>
            </group>
          ))}
        </group>
      )}
      {body !== "container" && (
        <group>
          <Box at={[front - 0.05, DECK + (body === "open" ? 0.7 : TALL / 2), 0]} size={[0.1, body === "open" ? 1.4 : TALL, WIDTH]} c={C.white} />
          {body === "open" && [-1, 1].map((s) => (
            <group key={s}>
              {[0.12, 0.34].map((y) => <Box key={y} at={[0, DECK + y, s * (WIDTH / 2 - 0.03)]} size={[length, 0.17, 0.05]} c={C.white} />)}
              {Array.from({ length: posts + 1 }, (_, i) => <Box key={i} at={[-front + 0.05 + (i * (length - 0.1)) / posts, DECK + 0.24, s * (WIDTH / 2)]} size={[0.09, 0.5, 0.07]} c={C.navy} />)}
            </group>
          ))}
          {body === "closed" && (
            <group>
              {[-1, 1].map((s) => (
                <group key={s}>
                  {[0.05, TALL].map((y) => <Box key={y} at={[0, DECK + y, s * (WIDTH / 2 - 0.04)]} size={[length, 0.1, 0.08]} c={C.white} />)}
                  <Box at={[-front + 0.04, DECK + TALL / 2, s * (WIDTH / 2 - 0.04)]} size={[0.08, TALL, 0.08]} c={C.white} />
                </group>
              ))}
              {/* clear panels so the load stays visible */}
              <mesh position={[0, DECK + TALL / 2, 0]}>
                <boxGeometry args={[length - 0.02, TALL, WIDTH - 0.04]} />
                <meshStandardMaterial color="#ffffff" transparent opacity={0.22} roughness={0.1} depthWrite={false} />
              </mesh>
            </group>
          )}
        </group>
      )}
      {children}
    </group>
  );
}
