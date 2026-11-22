"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import {
  cameraScale,
  dropClock,
  dropCycle,
  dropperPose,
  inQuad,
  introPose,
  lookAtY,
  outCubic,
  rippleSize,
  sceneTime,
  seg,
  splashDrop,
} from "@/lib/scene-motion";
import { scenePalette, splashPalette } from "@/lib/scene-palette";

// The amber serum bottle from the design's hale-scene.js, drawn with React Three Fiber. The shapes and numbers
// are the design's. This file is loaded lazily and only in the browser (see scene-panel.tsx), and it is never
// imported by the owner dashboard, which has no 3D (a test checks that).

// Side view of the bottle, from the base up to the neck, turned into a solid by a lathe.
const BOTTLE_PROFILE = [
  [0.002, 0.0],
  [0.4, 0.0],
  [0.425, 0.035],
  [0.425, 0.92],
  [0.405, 1.04],
  [0.3, 1.17],
  [0.215, 1.26],
  [0.205, 1.44],
  [0.195, 1.45],
  [0.002, 1.45],
].map(([x, y]) => new THREE.Vector2(x, y));

// The rubber bulb: a rounded teardrop, 0.44 tall.
const BULB_PROFILE = (() => {
  const points: THREE.Vector2[] = [];
  for (let i = 0; i <= 26; i++) {
    const v = i / 26;
    const radius = Math.pow(Math.sin(Math.min(1, v * 0.92 + 0.06) * Math.PI), 0.62) * 0.185;
    points.push(new THREE.Vector2(Math.max(0.002, radius), v * 0.44));
  }
  points.push(new THREE.Vector2(0.002, 0.44));
  return points;
})();

// How far below the dropper's seat the glass pipette ends. A drop forms there.
const TIP_OFFSET = -1.3;
// Where a drop lands, and the height of the surface the ripple sits on.
const SURFACE_Y = 0.06;
const RIPPLE_Y = 0.012;

function Glass() {
  return (
    <meshPhysicalMaterial
      color="white"
      transmission={1}
      thickness={0.46}
      ior={1.52}
      roughness={0.07}
      metalness={0}
      clearcoat={1}
      clearcoatRoughness={0.06}
      attenuationColor={scenePalette.amberGlass}
      attenuationDistance={0.85}
      envMapIntensity={1.1}
      transparent
    />
  );
}

// A neutral studio for the glass and the gold to reflect.
function StudioLight() {
  const gl = useThree((state) => state.gl);
  const environment = useMemo(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const target = generator.fromScene(new RoomEnvironment(), 0.04);
    generator.dispose();
    return target;
  }, [gl]);

  useEffect(() => () => environment.dispose(), [environment]);

  return <primitive object={environment.texture} attach="environment" />;
}

// The soft wall behind the bottle: ivory at the top, sand at the bottom (in the splash, graphite like its cover).
function Backdrop({ dark }: { dark: boolean }) {
  const colours = dark ? splashPalette : scenePalette;
  const texture = useMemo(() => {
    // The sand wall is a column of colour stretched across the wall. The splash's graphite wall is as wide as it is drawn, so that it can
    // hold a round pool of warm light (the wall is 60 by 34, and the bottle's shoulders stand against it just above the floor).
    const canvas = document.createElement("canvas");
    canvas.width = dark ? 512 : 8;
    canvas.height = dark ? 290 : 256;
    const context = canvas.getContext("2d")!;
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, new THREE.Color(colours.backdropTop).getStyle());
    gradient.addColorStop(0.62, new THREE.Color(colours.backdropMiddle).getStyle());
    gradient.addColorStop(1, new THREE.Color(colours.backdropBottom).getStyle());
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (dark) {
      const pool = context.createRadialGradient(258, 246, 0, 258, 246, 58);
      pool.addColorStop(0, `rgba(${splashPalette.glow}, 0.8)`);
      pool.addColorStop(1, `rgba(${splashPalette.glow}, 0)`);
      context.fillStyle = pool;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, [colours, dark]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={[0, 8, -14]}>
      <planeGeometry args={[60, 34]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// The splash's floor: graphite, with a round pool of warm light under the bottle. It is drawn unlit (a lit floor takes the scene's light
// and reads as a grey table, lighter than the cover around it) and the amber glass shows what is behind it, which from the camera's
// height is the floor, so on plain graphite the bottle would read as black. The floor is 60 by 40 and the bottle stands in its middle.
function SplashFloor() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const context = canvas.getContext("2d")!;
    context.fillStyle = new THREE.Color(splashPalette.ground).getStyle();
    context.fillRect(0, 0, 600, 400);
    const pool = context.createRadialGradient(301, 170, 0, 301, 170, 62);
    pool.addColorStop(0, `rgba(${splashPalette.glow}, 1)`);
    pool.addColorStop(1, `rgba(${splashPalette.glow}, 0)`);
    context.fillStyle = pool;
    context.fillRect(0, 0, 600, 400);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  return <meshBasicMaterial map={texture} toneMapped={false} />;
}

// A blurred dark oval under the bottle, so it sits on the surface instead of floating.
function ContactShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d")!;
    const gradient = context.createRadialGradient(128, 128, 4, 128, 128, 124);
    gradient.addColorStop(0, "rgba(42,36,32,0.5)");
    gradient.addColorStop(0.45, "rgba(42,36,32,0.2)");
    gradient.addColorStop(1, "rgba(42,36,32,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
      <planeGeometry args={[2.4, 2.4]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

type Pointer = { x: number; y: number; targetX: number; targetY: number };

function Bottle({ still, skipIntro, splash }: { still: boolean; skipIntro: boolean; splash: boolean }) {
  const bottle = useRef<THREE.Group>(null);
  const dropper = useRef<THREE.Group>(null);
  const tip = useRef<THREE.Object3D>(null);
  const drop = useRef<THREE.Mesh>(null);
  const ripple = useRef<THREE.Mesh>(null);
  const pointer = useRef<Pointer>({ x: 0, y: 0, targetX: 0, targetY: 0 });
  // Where the current drop let go of the pipette. It falls straight down from here.
  const release = useRef(new THREE.Vector3());

  // The bottle leans a little toward the cursor. The listener is on the window, as in the design, so the bottle
  // follows the pointer even when it is not over the panel.
  useEffect(() => {
    if (still) return;
    const follow = (event: PointerEvent) => {
      pointer.current.targetX = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.targetY = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", follow, { passive: true });
    return () => window.removeEventListener("pointermove", follow);
  }, [still]);

  useFrame((state, delta) => {
    const bottleGroup = bottle.current;
    const dropperGroup = dropper.current;
    const tipPoint = tip.current;
    const dropMesh = drop.current;
    const rippleMesh = ripple.current;
    if (!bottleGroup || !dropperGroup || !tipPoint || !dropMesh || !rippleMesh) return;

    const camera = state.camera;
    const scale = cameraScale(state.size.width / state.size.height);

    // One frame, no motion: the bottle intact, turned a little, in the hero's still framing.
    if (still) {
      bottleGroup.rotation.set(0, -0.35, 0);
      dropperGroup.position.set(0, 1.45, 0);
      dropperGroup.rotation.z = 0;
      camera.position.set(0.15, 1.9, 5.9 * scale);
      camera.lookAt(0.3, 0.65, 0);
      dropMesh.visible = false;
      rippleMesh.visible = false;
      return;
    }

    // After the splash has played the intro, the hero starts where it ends instead of turning and lifting a second time.
    const t = sceneTime(state.clock.elapsedTime, skipIntro);
    const intro = introPose(t);
    // After the intro, a slow sway and the cursor ease in, so nothing jumps.
    const settled = seg(t, 2.0, 4.0);

    const smoothing = 1 - Math.exp(-delta * 3);
    const p = pointer.current;
    p.x += (p.targetX - p.x) * smoothing;
    p.y += (p.targetY - p.y) * smoothing;

    bottleGroup.rotation.y = intro.bottleRotation + settled * (Math.sin(t * 0.18) * 0.14 + p.x * 0.26);
    bottleGroup.rotation.x = settled * p.y * 0.09;

    camera.position.set(0.15 + settled * p.x * 0.12, intro.cameraY, intro.cameraZ * scale);
    // The splash looks where the design does; the hero looks a little lower (see lookAtY), so the bottle sits higher in the
    // frame and the script line under it never crosses the bottle's base on a short panel.
    camera.lookAt(0.3, lookAtY(splash), 0);

    const lifted = dropperPose(intro.lift);
    dropperGroup.position.set(lifted.x, lifted.y, 0);
    dropperGroup.rotation.z = lifted.rotationZ;
    bottleGroup.updateWorldMatrix(true, true);

    // The splash plays one drop with the design's timing; the hero loops a calmer one (see dropClock for where it starts).
    const cycle = splash ? splashDrop(t) : dropCycle(dropClock(state.clock.elapsedTime, skipIntro));
    // While the drop swells it follows the pipette's tip; once it lets go it falls straight down.
    if (cycle.fall === 0) tipPoint.getWorldPosition(release.current);

    dropMesh.visible = cycle.visible;
    if (cycle.visible) {
      const size = cycle.form * (1 - cycle.fall * 0.15);
      dropMesh.scale.set(size, size * (1 + inQuad(cycle.fall) * 0.5), size);
      dropMesh.position.set(
        release.current.x,
        release.current.y - inQuad(cycle.fall) * (release.current.y - SURFACE_Y),
        release.current.z,
      );
    }

    rippleMesh.visible = cycle.ripple > 0 && cycle.ripple < 1;
    if (rippleMesh.visible) {
      rippleMesh.position.set(release.current.x, RIPPLE_Y, release.current.z);
      rippleMesh.scale.setScalar(0.35 + outCubic(cycle.ripple) * rippleSize(splash));
      (rippleMesh.material as THREE.MeshBasicMaterial).opacity = (1 - cycle.ripple) * 0.5;
    }
  });

  return (
    <>
      <group ref={bottle}>
        <mesh>
          <latheGeometry args={[BOTTLE_PROFILE, 96]} />
          <Glass />
        </mesh>

        {/* The serum inside, a little darker and thicker than the glass. */}
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.385, 0.375, 0.78, 64]} />
          <meshPhysicalMaterial
            color="white"
            transmission={0.6}
            thickness={0.7}
            ior={1.36}
            roughness={0.1}
            attenuationColor={scenePalette.liquid}
            attenuationDistance={0.5}
            transparent
          />
        </mesh>

        {/* Gold collar, white rubber bulb and the glass pipette. It lifts out of the bottle in the intro. */}
        <group ref={dropper} position={[0, 1.45, 0]}>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.235, 0.235, 0.21, 48]} />
            <meshStandardMaterial color={scenePalette.gold} roughness={0.28} metalness={0.95} envMapIntensity={1.3} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <latheGeometry args={[BULB_PROFILE, 48]} />
            <meshStandardMaterial color={scenePalette.rubber} roughness={0.62} metalness={0} />
          </mesh>
          <mesh position={[0, -0.66, 0]}>
            <cylinderGeometry args={[0.038, 0.028, 1.28, 32]} />
            <Glass />
          </mesh>
          <object3D ref={tip} position={[0, TIP_OFFSET, 0]} />
        </group>
      </group>

      <mesh ref={drop} visible={false}>
        <sphereGeometry args={[0.062, 24, 20]} />
        <Glass />
      </mesh>

      <mesh ref={ripple} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.17, 0.195, 96]} />
        <meshBasicMaterial
          color={splash ? splashPalette.ripple : scenePalette.ripple}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

type BottleSceneProps = {
  // Draw one frame and stop (reduced motion, low power) instead of animating.
  still: boolean;
  // The splash has just played the intro, so start settled.
  skipIntro?: boolean;
  // This is the splash: the design's framing, and its one drop, which falls and ripples before the cover opens.
  splash?: boolean;
  // Called once the first frame is on screen, so the panel can fade the scene in.
  onReady?: () => void;
};

export function BottleScene({ still, skipIntro = false, splash = false, onReady }: BottleSceneProps) {
  return (
    <Canvas
      // Pixel ratio is capped at 2: sharper than that costs a lot and nobody can see it.
      dpr={[1, 2]}
      frameloop={still ? "demand" : "always"}
      camera={{ fov: 30, near: 0.1, far: 100, position: [0.15, 1.9, 7.4] }}
      gl={{ antialias: true, alpha: true }}
      className="pointer-events-none"
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 0.95;
        // Two animation frames: the first draws the scene, the second is when it is on screen.
        requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
      }}
    >
      <StudioLight />
      <directionalLight color={scenePalette.keyLight} intensity={0.85} position={[2.4, 4.2, 3.2]} />
      <directionalLight color={scenePalette.fillLight} intensity={0.3} position={[-3, 1.6, 1.2]} />

      <Backdrop dark={splash} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
        <planeGeometry args={[60, 40]} />
        {splash ? (
          <SplashFloor />
        ) : (
          <meshStandardMaterial color={scenePalette.ground} roughness={0.98} metalness={0} />
        )}
      </mesh>
      <ContactShadow />

      <Bottle still={still} skipIntro={skipIntro} splash={splash} />
    </Canvas>
  );
}
