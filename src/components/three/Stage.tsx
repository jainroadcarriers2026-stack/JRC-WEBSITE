"use client";
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { NeutralToneMapping, type Vector3Tuple } from "three";

let webgl: boolean | undefined;
const hasWebgl = () => {
  if (webgl === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl = Boolean(gl);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { webgl = false; }
  }
  return webgl;
};

class Guard extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/**
 * Hosts one 3D scene. The still image shows first and stays if WebGL is missing or fails.
 * The canvas mounts when it nears the viewport and stops rendering when it leaves.
 */
export default function Stage({ children, poster, label, camera, fov = 28, shadow = 14, className = "" }: {
  children: ReactNode; poster: string; label: string; camera: Vector3Tuple; fov?: number; shadow?: number; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const still = useReducedMotion();

  useEffect(() => {
    if (!hasWebgl()) { setFailed(true); return; }
    const el = box.current!;
    const load = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); load.disconnect(); } }, { rootMargin: "400px" });
    const run = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    load.observe(el);
    run.observe(el);
    return () => { load.disconnect(); run.disconnect(); };
  }, []);

  return (
    <div ref={box} className={`stage ${className}`} role="img" aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" className="stage-poster" data-hidden={ready && !failed} />
      {near && !failed && (
        <Guard onFail={() => setFailed(true)}>
          <Canvas
            shadows="percentage"
            dpr={[1, 1.75]}
            camera={{ position: camera, fov, near: 0.5, far: 120 }}
            gl={{ antialias: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1, alpha: true, powerPreference: "high-performance" }}
            frameloop={!visible ? "never" : still ? "demand" : "always"}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener("webglcontextlost", () => setFailed(true));
              requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
            }}
            tabIndex={-1}
            aria-hidden
          >
            <Suspense fallback={null}>
              <hemisphereLight args={["#ffffff", "#b9c4d2", 0.75]} />
              <directionalLight
                position={[7, 13, 9]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5}
                shadow-camera-left={-shadow} shadow-camera-right={shadow} shadow-camera-top={shadow} shadow-camera-bottom={-shadow} shadow-camera-far={50}
              />
              {/* Built in the scene: nothing is downloaded for reflections. */}
              <Environment resolution={128} frames={1} environmentIntensity={0.5}>
                <color attach="background" args={["#cfd8e4"]} />
                <Lightformer form="rect" intensity={3} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 6, 1]} />
                <Lightformer form="rect" intensity={2} position={[-8, 3, 4]} rotation-y={Math.PI / 2} scale={[10, 3, 1]} />
                <Lightformer form="rect" intensity={1.4} position={[8, 3, 6]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} />
              </Environment>
              {children}
            </Suspense>
          </Canvas>
        </Guard>
      )}
    </div>
  );
}
