"use client";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

export const C = {
  navy: "#0b1f3a", navySoft: "#1c3557", orange: "#ef741b", cloud: "#f5f7fa", white: "#ffffff",
  steel: "#aab4c1", tyre: "#1b222c", glass: "#16304f", kraft: "#c99b66", olive: "#6c7350", concrete: "#dde3ea",
};

export const Mat = ({ c, r = 0.6, m = 0, ...rest }: { c: string; r?: number; m?: number } & Record<string, unknown>) => (
  <meshStandardMaterial color={c} roughness={r} metalness={m} {...rest} />
);

type V3 = [number, number, number];
export const Box = ({ at, size, c, r, m, cast = true }: { at: V3; size: V3; c: string; r?: number; m?: number; cast?: boolean }) => (
  <mesh position={at} castShadow={cast} receiveShadow>
    <boxGeometry args={size} />
    <Mat c={c} r={r} m={m} />
  </mesh>
);

/** Side profile (x, y) extruded across z and centred, with soft bevelled edges. */
export function useProfile(points: [number, number][], width: number, bevel = 0.05) {
  const geo = useMemo(() => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, bevelOffset: -bevel,
    });
    g.translate(0, 0, -(width - bevel * 2) / 2);
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points), width, bevel]);
  useEffect(() => () => geo.dispose(), [geo]);
  return geo;
}

/** Lettering drawn with the site's own font, so no font file is fetched from a third party. */
export function useLettering(text: string, color: string) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => {
    let live = true;
    const draw = () => {
      if (!live) return;
      const canvas = texture.image as HTMLCanvasElement;
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, 1024, 256);
      let size = 210;
      const font = () => `800 ${size}px "Manrope Variable", Arial, sans-serif`;
      ctx.font = font();
      while (ctx.measureText(text).width > 990) { size -= 6; ctx.font = font(); }
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 512, 134);
      texture.needsUpdate = true;
    };
    draw();
    document.fonts?.load('800 100px "Manrope Variable"').then(draw, () => {});
    return () => { live = false; };
  }, [text, color, texture]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Frame-rate independent easing toward a target. */
export const damp = THREE.MathUtils.damp;
