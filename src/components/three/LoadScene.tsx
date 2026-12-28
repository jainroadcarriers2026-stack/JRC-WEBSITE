"use client";
import { ContactShadows } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import Cargo from "./Cargo";
import type { Industry } from "./industry";
import { C, damp } from "./kit";
import Stage from "./Stage";
import Truck, { type Body } from "./Truck";

const M = 0.3048;

/** Eases the bed length between vehicle sizes in small steps; returns the target at once for reduced motion. */
function useEased(target: number, still: boolean) {
  const [value, set] = useState(target);
  const v = useRef(target);
  useFrame((_, dt) => {
    if (still || v.current === target) return;
    v.current = damp(v.current, target, 9, Math.min(dt, 0.05));
    if (Math.abs(v.current - target) < 0.02) v.current = target;
    set(Math.round(v.current * 50) / 50 === Math.round(target * 50) / 50 ? target : v.current);
  });
  return still ? target : value;
}

function Rig({ feet, industry, body, cab }: { feet: number; industry?: Industry; body: Body; cab: string }) {
  const still = Boolean(useReducedMotion());
  const length = useEased(feet * M, still);
  const turn = useRef<THREE.Group>(null);
  const load = useRef<THREE.Group>(null);
  const drop = useRef(0);
  const { camera, pointer, size, invalidate } = useThree();
  const aspect = size.width / size.height;

  useEffect(() => { drop.current = still ? 0 : 1; invalidate(); }, [industry, still, invalidate]);
  useEffect(() => invalidate(), [feet, body, invalidate]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    drop.current = damp(drop.current, 0, 9, dt);
    if (load.current) {
      load.current.position.y = drop.current * 1.6;
      load.current.scale.setScalar(1 - drop.current * 0.12);
    }
    turn.current!.rotation.y = damp(turn.current!.rotation.y, still ? 0 : pointer.x * 0.32, 4, dt);
    // Pull back just enough for the whole vehicle to fit the frame.
    const d = Math.max(12.8, 24 / Math.max(aspect, 0.7));
    const k = still ? 1 : 0.12;
    camera.position.lerp(new THREE.Vector3(d * 0.52, d * 0.36, d * 0.86), k);
    camera.lookAt(0, 1.35, 0);
  });
  return (
    <>
      <group ref={turn}>
        <group position-x={-1}>
          <Truck length={length} body={body} cab={cab}>
            {industry && <group ref={load}><Cargo kind={industry} length={length} /></group>}
          </Truck>
        </group>
      </group>
      <ContactShadows position-y={0.002} scale={26} blur={1.8} opacity={0.5} far={5} resolution={512} color={C.navy} />
    </>
  );
}

export default function LoadScene({ feet, industry, body, cab = C.navy, poster = "/posters/load.webp", className }: {
  feet: number; industry?: Industry; body: Body; cab?: string; poster?: string; className?: string;
}) {
  return (
    <Stage poster={poster} camera={[8, 5.6, 13.4]} fov={30} className={className}
      label={`3D illustration of a ${feet}-foot ${body === "open" ? "open" : "closed"} truck${industry ? ` loaded with ${industry} cargo` : ""}`}>
      <Rig feet={feet} industry={industry} body={body} cab={cab} />
    </Stage>
  );
}
