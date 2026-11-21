import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const outQuint = (t) => 1 - Math.pow(1 - t, 5);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const inQuad = (t) => t * t;

const AMBER = 0xc07a20;
const SAND = 0xf0e7da;

function softShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 124);
  grad.addColorStop(0, 'rgba(42,36,32,0.5)');
  grad.addColorStop(0.45, 'rgba(42,36,32,0.2)');
  grad.addColorStop(1, 'rgba(42,36,32,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glassMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 1,
    thickness: 0.46,
    ior: 1.52,
    roughness: 0.07,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    attenuationColor: new THREE.Color(0xa8701e),
    attenuationDistance: 0.85,
    envMapIntensity: 1.1,
    transparent: true
  });
}

function bottleProfile() {
  return [
    [0.002, 0.0], [0.40, 0.0], [0.425, 0.035], [0.425, 0.92],
    [0.405, 1.04], [0.30, 1.17], [0.215, 1.26], [0.205, 1.44],
    [0.195, 1.45], [0.002, 1.45]
  ].map(([x, y]) => new THREE.Vector2(x, y));
}

function buildBottle() {
  const group = new THREE.Group();
  const glass = glassMaterial();

  const body = new THREE.Mesh(new THREE.LatheGeometry(bottleProfile(), 96), glass);
  body.castShadow = true;
  group.add(body);

  // liquid line inside
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.385, 0.375, 0.78, 64),
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffffff), transmission: 0.6, thickness: 0.7, ior: 1.36,
      roughness: 0.1, attenuationColor: new THREE.Color(0x7d4a10), attenuationDistance: 0.5,
      transparent: true
    })
  );
  liquid.position.y = 0.42;
  group.add(liquid);

  // dropper assembly: collar + rubber bulb + pipette stem
  const dropper = new THREE.Group();
  dropper.position.y = 1.45;
  const rubber = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.62, metalness: 0 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb8934a, roughness: 0.28, metalness: 0.95, envMapIntensity: 1.3 });

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.21, 48), gold);
  collar.position.y = 0.09;
  dropper.add(collar);

  const bulbPts = [];
  for (let i = 0; i <= 26; i++) {
    const v = i / 26;
    const r = Math.pow(Math.sin(Math.min(1, v * 0.92 + 0.06) * Math.PI), 0.62) * 0.185;
    bulbPts.push(new THREE.Vector2(Math.max(0.002, r), v * 0.44));
  }
  bulbPts.push(new THREE.Vector2(0.002, 0.44));
  const bulb = new THREE.Mesh(new THREE.LatheGeometry(bulbPts, 48), rubber);
  bulb.position.y = 0.2;
  dropper.add(bulb);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 1.28, 32), glass);
  stem.position.y = -0.66;
  dropper.add(stem);
  group.add(dropper);

  return { group, dropper };
}

export function createScene(canvas, opts = {}) {
  const mode = opts.mode === 'splash' ? 'splash' : 'hero';
  const still = !!opts.still;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const baseZ = mode === 'splash' ? 7.4 : 5.9;
  const lookY = mode === 'splash' ? 1.5 : 0.85;
  let zScale = 1;
  camera.position.set(0.15, 1.9, baseZ);
  camera.lookAt(0.3, lookY, 0);

  const key = new THREE.DirectionalLight(0xfff3e2, 0.85);
  key.position.set(2.4, 4.2, 3.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe7e2, 0.3);
  fill.position.set(-3, 1.6, 1.2);
  scene.add(fill);

  const backdropTex = (() => {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#FAF6EF');
    grad.addColorStop(0.62, '#F1E8DA');
    grad.addColorStop(1, '#E3D6C2');
    g.fillStyle = grad; g.fillRect(0, 0, 8, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 34),
    new THREE.MeshBasicMaterial({ map: backdropTex, toneMapped: false })
  );
  backdrop.position.set(0, 8, -14);
  scene.add(backdrop);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 40),
    new THREE.MeshStandardMaterial({ color: 0xf0e7da, roughness: 0.98, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.002;
  scene.add(ground);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: softShadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  scene.add(shadow);

  const { group: bottle, dropper } = buildBottle();
  bottle.rotation.y = mode === 'splash' ? -0.95 : -0.35;
  scene.add(bottle);

  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.062, 24, 20), glassMaterial());
  drop.visible = false;
  scene.add(drop);

  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(0.17, 0.195, 96),
    new THREE.MeshBasicMaterial({ color: 0x8a7a63, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.set(0.92, 0.012, 0.25);
  scene.add(ripple);

  const host = canvas.parentElement || canvas;
  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    zScale = camera.aspect < 1.35 ? 1 + (1.35 - camera.aspect) * 0.6 : 1;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(() => { resize(); if (still) renderer.render(scene, camera); });
  ro.observe(host);

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollV = 0;
  let dropStart = -1;
  const start = performance.now();
  let raf = 0, disposed = false;

  function frame(now) {
    if (disposed) return;
    const t = (now - start) / 1000;

    if (mode === 'splash') {
      bottle.rotation.y = -0.95 + outQuint(seg(t, 0, 2.6)) * 1.62;
      camera.position.z = (baseZ - outCubic(seg(t, 0, 3.4)) * 0.9) * zScale;
      camera.position.y = 1.9 - outCubic(seg(t, 0, 3.4)) * 0.3;
      camera.lookAt(0.3, 1.5, 0);

      const lift = outQuint(seg(t, 0.85, 1.75));
      dropper.position.y = 1.45 + lift * 1.12;
      dropper.position.x = lift * 0.92;
      dropper.rotation.z = -lift * 0.1;

      const form = seg(t, 1.6, 1.9);
      const fall = seg(t, 1.9, 2.32);
      if (form > 0 && fall < 1) {
        drop.visible = true;
        const tipY = dropper.position.y - 1.3;
        const s = form * (1 - fall * 0.15);
        drop.scale.set(s, s * (1 + inQuad(fall) * 0.5), s);
        drop.position.set(dropper.position.x, tipY - inQuad(fall) * (tipY - 0.06), 0.25);
      } else if (fall >= 1) {
        drop.visible = false;
      }

      const rp = seg(t, 2.3, 3.2);
      if (rp > 0) {
        const e = outCubic(rp);
        ripple.scale.setScalar(0.35 + e * 5.4);
        ripple.material.opacity = (1 - rp) * 0.5;
      }
    } else {
      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;
      bottle.rotation.y = -0.35 + Math.sin(t * 0.18) * 0.14 + pointer.x * 0.26;
      bottle.rotation.x = pointer.y * 0.09;
      bottle.position.y = Math.sin(t * 0.5) * 0.015;
      camera.position.y = 1.9 - scrollV * 0.6;
      camera.position.x = 0.15 + pointer.x * 0.12;
      camera.position.z = baseZ * zScale;
      camera.lookAt(0.1, 0.95 - scrollV * 0.25, 0);
      shadow.scale.setScalar(1 + Math.sin(t * 0.5) * 0.01);

      if (dropStart < 0 && scrollV > 0.07) dropStart = t;
      if (dropStart >= 0) {
        const d = t - dropStart;
        const form = seg(d, 0, 0.42);
        const fall = seg(d, 0.42, 0.92);
        if (fall < 1) {
          drop.visible = true;
          const tipY = 1.84;
          const s = form * 0.9;
          drop.scale.set(s, s * (1 + inQuad(fall) * 0.5), s);
          drop.position.set(0.52, tipY - inQuad(fall) * (tipY - 0.05), 0.3);
        } else {
          drop.visible = false;
        }
        const rp = seg(d, 0.9, 1.9);
        if (rp > 0) {
          const e = outCubic(rp);
          ripple.position.set(0.52, 0.012, 0.3);
          ripple.scale.setScalar(0.3 + e * 3.4);
          ripple.material.opacity = (1 - rp) * 0.38;
        }
        if (d > 4.5 && scrollV > 0.07) dropStart = t;
      }
    }

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  if (still) {
    dropper.position.y = 1.45;
    camera.position.z = baseZ * zScale;
    renderer.render(scene, camera);
  } else {
    raf = requestAnimationFrame(frame);
  }

  return {
    setPointer(x, y) { pointer.tx = x; pointer.ty = y; },
    setScroll(v) { scrollV = v; },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      envRT.dispose();
      pmrem.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      renderer.dispose();
    }
  };
}
