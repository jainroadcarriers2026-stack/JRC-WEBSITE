"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { useRef } from "react";
import * as THREE from "three";
import { Box, C, damp, Mat, useLettering } from "./kit";
import Stage from "./Stage";
import Truck from "./Truck";

const SPEED = 7;
const LOOP = 72;

const Tree = ({ s = 1 }: { s?: number }) => (
  <group scale={s}>
    <mesh position-y={0.7} castShadow><cylinderGeometry args={[0.1, 0.14, 1.4, 10]} /><Mat c="#7b6248" /></mesh>
    <mesh position-y={2} castShadow><icosahedronGeometry args={[1, 3]} /><Mat c="#7fa58a" r={0.95} /></mesh>
    <mesh position={[0.5, 2.6, 0.2]} castShadow><icosahedronGeometry args={[0.65, 3]} /><Mat c="#8fb399" r={0.95} /></mesh>
  </group>
);

const Milestone = () => (
  <group>
    <Box at={[0, 0.3, 0]} size={[0.5, 0.6, 0.18]} c={C.white} />
    <mesh position-y={0.6} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.25, 0.25, 0.18, 24]} /><Mat c="#f2c230" /></mesh>
  </group>
);

function Depot() {
  const sign = useLettering("JRC", C.white);
  return (
    <group>
      <Box at={[0, 2, 0]} size={[15, 4, 6]} c={C.white} r={0.7} />
      <Box at={[0, 4.12, 0]} size={[15.4, 0.3, 6.4]} c={C.navy} />
      {Array.from({ length: 36 }, (_, i) => <Box key={i} at={[-7.3 + i * 0.417, 2.7, 3.01]} size={[0.06, 2.5, 0.05]} c="#e4e9ef" cast={false} />)}
      {[-5, -1.7, 1.6].map((x) => (
        <group key={x} position={[x, 0, 3.05]}>
          <Box at={[0, 1.35, 0]} size={[2.3, 2.7, 0.14]} c={C.navySoft} />
          {[0.6, 1.1, 1.6, 2.1].map((y) => <Box key={y} at={[0, y, 0.08]} size={[2, 0.42, 0.04]} c={C.orange} cast={false} />)}
        </group>
      ))}
      <Box at={[5.2, 2.2, 3.08]} size={[3, 1.5, 0.12]} c={C.navy} />
      <mesh position={[5.2, 2.2, 3.16]}><planeGeometry args={[3.6, 0.9]} /><meshStandardMaterial map={sign} transparent /></mesh>
    </group>
  );
}

function World() {
  const still = useReducedMotion();
  const world = useRef<THREE.Group>(null);
  const truck = useRef<THREE.Group>(null);
  const { camera, pointer, size } = useThree();
  const t = useRef(0);
  const wide = size.width / size.height > 1.15;

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const scroll = Math.min(1, window.scrollY / window.innerHeight);
    if (!still) {
      t.current += dt;
      // Everything beside the road slides past and wraps around, so the drive never ends.
      for (const o of world.current!.children) {
        o.position.x -= SPEED * dt;
        if (o.position.x < -LOOP / 2) o.position.x += LOOP;
      }
      truck.current!.position.y = Math.sin(t.current * 9) * 0.012;
    }
    // Three-quarter front view, easing toward a side view as the page scrolls.
    const p = still ? 0 : 1;
    const far = wide ? 1 : 1.18;
    camera.position.x = damp(camera.position.x, (13.5 - scroll * 9) * far + pointer.x * 0.9 * p, 4, dt);
    camera.position.y = damp(camera.position.y, (5.4 + scroll * 1.5) * far + pointer.y * 0.4 * p, 4, dt);
    camera.position.z = damp(camera.position.z, (17 + scroll * 3) * far, 4, dt);
    camera.lookAt(0.4, 1.7, 0);
  });

  const spots = Array.from({ length: 18 }, (_, i) => i * 4 - LOOP / 2);
  return (
    <>
      <fog attach="fog" args={[C.cloud, 24, 48]} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.03} receiveShadow><planeGeometry args={[160, 120]} /><Mat c="#eef2f6" r={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[160, 7.4]} /><Mat c="#4a5a70" r={0.95} /></mesh>
      {[-3.4, 3.4].map((z) => <mesh key={z} rotation-x={-Math.PI / 2} position={[0, 0.012, z]} receiveShadow><planeGeometry args={[160, 0.12]} /><Mat c={C.white} /></mesh>)}
      <group ref={world}>
        {spots.map((x) => <mesh key={`d${x}`} rotation-x={-Math.PI / 2} position={[x, 0.014, -1.7]} receiveShadow><planeGeometry args={[2, 0.14]} /><Mat c={C.white} /></mesh>)}
        {spots.map((x, i) => i % 4 !== 1 && i % 9 > 2 ? <group key={`t${x}`} position={[x + 1, 0, -6.6 - (i % 3) * 1.6]}><Tree s={0.9 + (i % 4) * 0.14} /></group> : null)}
        {spots.map((x, i) => i % 6 === 2 ? <group key={`m${x}`} position={[x, 0, 4.4]} rotation-y={0.3}><Milestone /></group> : null)}
        <group position={[-27, 0, -11]}><Depot /></group>
        <group position={[14, 0, -13]}><Depot /></group>
      </group>
      <group ref={truck} position={[-0.6, 0, 1.4]}><Truck length={9.75} spin={SPEED} /></group>
    </>
  );
}

export default function HeroScene() {
  return (
    <Stage poster="/posters/hero.webp" camera={[13.5, 5.4, 17]} fov={27} className="hero-stage"
      label="3D illustration of a Jain Road Carriers container truck driving past a warehouse">
      <World />
    </Stage>
  );
}
