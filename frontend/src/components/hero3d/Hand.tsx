"use client";

import { useEffect, useMemo } from "react";
import { BufferAttribute, CylinderGeometry, BufferGeometry, Color, Mesh, CatmullRomCurve3, MathUtils, SphereGeometry, TubeGeometry, Vector3 } from "three";
import type { Material } from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector2, Vector4 } from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import type { Vec3 } from "./config";

/**
 * Procedural sculptural hand.
 *
 * IMPORTANT: this is a neutral, relaxed open hand modelled as an art object.
 * It does not form, depict or imply any sign in Indian Sign Language or any
 * other sign language, and it must stay that way: the finger angles below are
 * a resting pose (a slight natural curl that increases toward the little
 * finger), not a handshape taken from any sign. Do not animate individual
 * fingers and do not re-pose the hand into a recognisable gesture.
 *
 * Local frame: fingers point along +Y, the palm faces +Z, the thumb is on -X.
 * One unit is roughly the width of the palm. Positive curl bends toward +Z.
 */

interface FingerSpec {
  /** Knuckle position on the palm. */
  base: Vec3;
  /** Fan in the palm plane (radians, positive leans toward the thumb side). */
  splay: number;
  /** Forward lean of the whole finger (radians). Used by the thumb. */
  lean?: number;
  /** Rotation about the finger's own axis, which turns the plane it curls in. */
  twist?: number;
  /** Phalanx lengths, knuckle to tip. */
  lengths: [number, number, number];
  /** Radii at the knuckle, the two joints and the tip (gentle taper). */
  radii: [number, number, number, number];
  /** Curl at each joint (radians). */
  curls: [number, number, number];
}

const FINGERS: FingerSpec[] = [
  // Index
  {
    base: [-0.355, 0.5, 0],
    splay: 0.1,
    lengths: [0.46, 0.29, 0.24],
    radii: [0.112, 0.102, 0.093, 0.084],
    curls: [0.14, 0.22, 0.16],
  },
  // Middle
  {
    base: [-0.12, 0.55, 0],
    splay: 0.02,
    lengths: [0.5, 0.33, 0.25],
    radii: [0.115, 0.105, 0.096, 0.086],
    curls: [0.2, 0.28, 0.2],
  },
  // Ring
  {
    base: [0.115, 0.51, 0],
    splay: -0.08,
    lengths: [0.46, 0.3, 0.24],
    radii: [0.108, 0.099, 0.09, 0.081],
    curls: [0.26, 0.34, 0.22],
  },
  // Little finger
  {
    base: [0.33, 0.4, 0],
    splay: -0.2,
    lengths: [0.36, 0.22, 0.2],
    radii: [0.094, 0.086, 0.078, 0.07],
    curls: [0.32, 0.38, 0.24],
  },
  // Thumb: starts inside the heel of the palm and rests out to the side.
  {
    base: [-0.25, -0.25, 0.035],
    splay: 0.72,
    lean: 0.25,
    twist: 0.7,
    lengths: [0.45, 0.32, 0.27],
    radii: [0.15, 0.125, 0.108, 0.092],
    curls: [0, 0.22, 0.2],
  },
];

const PALM = { halfWidth: 0.49, halfHeight: 0.58, halfDepth: 0.17 };

/** Signed power: keeps the sign of the base, used by the superellipsoid. */
function spow(value: number, exponent: number): number {
  return Math.sign(value) * Math.pow(Math.abs(value), exponent);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * The palm is a superellipsoid (a soft rounded slab) that narrows toward the
 * wrist, slopes down toward the little finger, and carries a low pad at the
 * base of the thumb and a shallow hollow in the centre.
 */
function createPalmGeometry(): BufferGeometry {
  const widthSegments = 64;
  const heightSegments = 40;
  const geometry = new SphereGeometry(1, widthSegments, heightSegments);
  const position = geometry.getAttribute("position") as BufferAttribute;
  const { halfWidth, halfHeight, halfDepth } = PALM;
  const outline = 0.53; // lower = squarer front silhouette
  const section = 0.62; // lower = squarer cross-section

  for (let i = 0; i < position.count; i += 1) {
    const ux = position.getX(i);
    const uy = position.getY(i);
    const uz = position.getZ(i);
    const latitude = Math.asin(Math.min(1, Math.max(-1, uy)));
    const longitude = Math.atan2(uz, ux);
    const ring = spow(Math.cos(latitude), outline);

    let x = halfWidth * ring * spow(Math.cos(longitude), section);
    let y = halfHeight * spow(Math.sin(latitude), outline);
    let z = halfDepth * ring * spow(Math.sin(longitude), section);

    // Narrower at the wrist.
    x *= 0.74 + 0.26 * smoothstep(-halfHeight, halfHeight * 0.4, y);
    // The knuckle line drops toward the little finger.
    if (y > 0) y *= 1 - 0.16 * Math.max(0, x / halfWidth);
    if (z > 0) {
      const front = z / halfDepth;
      // Pad at the base of the thumb.
      z += 0.07 * front * Math.exp(-(((x + 0.22) ** 2) / 0.035 + ((y + 0.2) ** 2) / 0.07));
      // Shallow hollow in the centre of the palm.
      z -= 0.035 * front * Math.exp(-((x - 0.04) ** 2 + (y - 0.02) ** 2) / 0.05);
    }
    position.setXYZ(i, x, y, z);
  }

  geometry.computeVertexNormals();

  // SphereGeometry duplicates the first column of vertices as the last one
  // (the UV seam). Average their normals so the seam does not show.
  const normal = geometry.getAttribute("normal") as BufferAttribute;
  const columns = widthSegments + 1;
  for (let row = 0; row <= heightSegments; row += 1) {
    const a = row * columns;
    const b = a + widthSegments;
    const nx = normal.getX(a) + normal.getX(b);
    const ny = normal.getY(a) + normal.getY(b);
    const nz = normal.getZ(a) + normal.getZ(b);
    const length = Math.hypot(nx, ny, nz) || 1;
    normal.setXYZ(a, nx / length, ny / length, nz / length);
    normal.setXYZ(b, nx / length, ny / length, nz / length);
  }
  // The two poles sit under the middle knuckle and inside the wrist.
  for (let column = 0; column < columns; column += 1) {
    normal.setXYZ(column, 0, 1, 0);
    normal.setXYZ(heightSegments * columns + column, 0, -1, 0);
  }
  normal.needsUpdate = true;
  geometry.computeBoundingSphere();
  return geometry;
}

interface PartProps {
  material: Material;
}

/** A continuous tapered surface follows the curve of the resting finger. */
function createFingerGeometry(spec: FingerSpec): TubeGeometry {
  const segments = 40;
  const sides = 20;
  const axis = new Vector3(1, 0, 0);
  const center = new Vector3();
  const points = [center.clone()];
  const distances = [0];
  let curl = 0;
  let distance = 0;

  spec.lengths.forEach((length, index) => {
    curl += spec.curls[index];
    center.add(new Vector3(0, length, 0).applyAxisAngle(axis, curl));
    points.push(center.clone());
    distance += length;
    distances.push(distance);
  });
  const bodyLength = distance;
  const tipRadius = spec.radii[3];
  points.push(center.clone().add(new Vector3(0, tipRadius, 0).applyAxisAngle(axis, curl)));
  const curve = new CatmullRomCurve3(points);
  const geometry = new TubeGeometry(curve, segments, 1, sides);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const radial = new Vector3();
  const tangent = new Vector3();

  for (let ring = 0; ring <= segments; ring += 1) {
    const t = ring / segments;
    const along = t * (bodyLength + tipRadius);
    const section = along < distances[1] ? 0 : along < distances[2] ? 1 : 2;
    const blend = MathUtils.clamp((along - distances[section]) / spec.lengths[section], 0, 1);
    const roll = Math.asin(MathUtils.clamp((along - bodyLength) / tipRadius, 0, 1));
    const radius = MathUtils.lerp(spec.radii[section], spec.radii[section + 1], blend) * Math.cos(roll);
    curve.getPointAt(t, center);
    curve.getTangentAt(t, tangent);

    for (let side = 0; side <= sides; side += 1) {
      const index = ring * (sides + 1) + side;
      radial.fromBufferAttribute(normal, index);
      position.setXYZ(index, center.x + radial.x * radius, center.y + radial.y * radius, center.z + radial.z * radius);
      radial.multiplyScalar(Math.cos(roll)).addScaledVector(tangent, Math.sin(roll));
      normal.setXYZ(index, radial.x, radial.y, radial.z);
    }
  }

  geometry.computeBoundingSphere();
  return geometry;
}

function Finger({ spec, material }: PartProps & { spec: FingerSpec }) {
  const geometry = useMemo(() => createFingerGeometry(spec), [spec]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group position={spec.base} rotation={[spec.lean ?? 0, 0, spec.splay]}>
      <mesh rotation={[0, spec.twist ?? 0, 0]} geometry={geometry} material={material} castShadow receiveShadow />
    </group>
  );
}

export interface HandProps {
  material: Material;
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
}

export function Hand({ material, position, rotation, scale = 1 }: HandProps) {
  const palm = useMemo(() => createPalmGeometry(), []);
  useEffect(() => () => palm.dispose(), [palm]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={palm} material={material} castShadow receiveShadow />

      {FINGERS.map((spec, index) => (
        <Finger key={index} spec={spec} material={material} />
      ))}

      {/* Wrist: a short flattened column with a soft rounded end. */}
      <group scale={[1, 1, 0.5]}>
        <mesh position={[0.005, -0.72, 0]} material={material} castShadow receiveShadow>
          <cylinderGeometry args={[0.31, 0.26, 0.63, 32, 1, true]} />
        </mesh>
        <mesh
          position={[0.005, -1.035, 0]}
          scale={[1, 0.42, 1]}
          material={material}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[0.26, 32, 16]} />
        </mesh>
      </group>
    </group>
  );
}

export function PointCloudHand() {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  const pointer = useMemo(() => ({
    location: new Vector2(), target: 0,
    uniforms: { hoverField: { value: new Vector4() } },
  }), []);

  useEffect(() => {
    const stage = canvas.closest<HTMLElement>(".rts-preview-stage");
    if (!stage) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function move(event: PointerEvent) {
      if (motion.matches || event.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      pointer.location.set(2 * (event.clientX - rect.left) / rect.width - 1,
        1 - 2 * (event.clientY - rect.top) / rect.height);
      pointer.target = 1;
      invalidate();
    }
    function leave() { pointer.target = 0; invalidate(); }
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerleave", leave);
    stage.addEventListener("pointercancel", leave);
    return () => {
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerleave", leave);
      stage.removeEventListener("pointercancel", leave);
    };
  }, [canvas, invalidate, pointer]);

  useFrame(({ size }, dt) => {
    const field = pointer.uniforms.hoverField.value;
    const follow = field.w < 0.01 ? 1 : 1 - Math.exp(-18 * dt);
    field.x += (pointer.location.x - field.x) * follow;
    field.y += (pointer.location.y - field.y) * follow;
    field.z = size.width / size.height;
    field.w = MathUtils.damp(field.w, pointer.target, 9, dt);
  });
  const cloud = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    const point = new Vector3();
    const normal = new Vector3();
    const dim = new Color("#205c77");
    const bright = new Color("#c5fbff");
    const light = new Vector3(0.3, 0.5, 0.8).normalize();
    const color = new Color();

    function sample(surface: Mesh, count: number) {
      surface.updateMatrix();
      const sampler = new MeshSurfaceSampler(surface).build();
      for (let index = 0; index < count; index++) {
        sampler.sample(point, normal);
        point.applyMatrix4(surface.matrix);
        normal.transformDirection(surface.matrix);
        positions.push(point.x, point.y, point.z);
        color.copy(dim).lerp(bright, Math.max(0, normal.dot(light)) ** 1.6);
        colors.push(color.r, color.g, color.b);
      }
      surface.geometry.dispose();
    }

    sample(new Mesh(createPalmGeometry()), 4800);
    FINGERS.forEach((spec, index) => {
      const curls: FingerSpec["curls"] = index === 0 ? spec.curls : [0.52, 0.58, 0.31];
      const finger = new Mesh(createFingerGeometry({ ...spec, curls }));
      finger.position.set(...spec.base);
      finger.rotation.set(spec.lean ?? 0, spec.twist ?? 0, spec.splay);
      sample(finger, 1400);
    });
    const forearm = new Mesh(new CylinderGeometry(0.29, 0.36, 1.75, 32, 1, true));
    forearm.scale.z = 0.64;
    forearm.position.y = -1.37;
    sample(forearm, 3800);

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    return geometry;
  }, []);
  useEffect(() => () => cloud.dispose(), [cloud]);

  return (
    <points geometry={cloud} position={[0.36, 0, 0]} rotation={[-0.68, 0.12, -1.42]} scale={1.52}>
      <pointsMaterial onBeforeCompile={(shader) => {
        shader.uniforms.hoverField = pointer.uniforms.hoverField;
        shader.vertexShader = "uniform vec4 hoverField;\n" + shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec2 aspect = vec2(hoverField.z, 1.);
          vec2 delta = (gl_Position.xy / gl_Position.w - hoverField.xy) * aspect;
          float distanceToCursor = length(delta);
          float influence = exp(-distanceToCursor * distanceToCursor / 0.035);
          gl_Position.xy += gl_Position.w * delta / max(distanceToCursor, 0.015)
            / aspect * influence * hoverField.w * 0.24;`,
        );
      }} size={0.012} vertexColors transparent opacity={0.9} depthWrite={false} toneMapped={false} />
    </points>
  );
}