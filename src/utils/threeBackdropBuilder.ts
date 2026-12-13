import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ThreeBackdropId =
  | 'bd-3d-championship-trophy'
  | 'bd-3d-samurai-katanas'
  | 'bd-3d-spider-emblem'
  | 'bd-3d-pirate-helm'
  | 'bd-3d-gothic-skull'
  | 'bd-3d-golden-crown'
  | 'bd-3d-mecha-core'
  | 'bd-3d-airdrop-crate'
  | 'bd-3d-dragon-shield'
  | 'bd-3d-sniper-scope'
  | 'bd-3d-christmas-ornaments'
  | 'bd-3d-steampunk-gears'
  | 'bd-3d-diamond-prism'
  | 'bd-3d-magma-meteor'
  | 'bd-3d-pharaoh-pyramid';

export interface ThreeSceneOptions {
  backdropId: string;
  primaryHex: string;
  secondaryHex: string;
  lightSurface?: boolean;
}

const TMP_BOX = new THREE.Box3();
const TMP_SIZE = new THREE.Vector3();
const TMP_CENTER = new THREE.Vector3();

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createMarbleTexture(
  baseHex = '#ede7db',
  veinHex = '#9a8b73'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    const rand = seededRand(101);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(130,115,92,0.08)';
      ctx.beginPath();
      ctx.arc(rand() * 512, rand() * 512, 8 + rand() * 44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = veinHex;
    for (let v = 0; v < 18; v++) {
      ctx.globalAlpha = 0.14 + rand() * 0.2;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      let x = rand() * 512;
      let y = rand() * 512;
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (rand() - 0.35) * 90;
        y += (rand() - 0.35) * 90;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createBrushedMetalTexture(baseHex = '#1e293b'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const rand = seededRand(407);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarShape(pointsCount: number, outerR: number, innerR: number): THREE.Shape {
  const shape = new THREE.Shape();
  const step = Math.PI / pointsCount;
  for (let i = 0; i < pointsCount * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = i * step - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createGearShape(teeth: number, outerR: number, innerR: number, holeR: number): THREE.Shape {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / (teeth * 2);
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a0 = i * step;
    const a1 = a0 + step * 0.65;
    const x0 = Math.cos(a0) * r;
    const y0 = Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r;
    const y1 = Math.sin(a1) * r;
    if (i === 0) shape.moveTo(x0, y0);
    else shape.lineTo(x0, y0);
    shape.lineTo(x1, y1);
  }
  shape.closePath();
  if (holeR > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return shape;
}

function createParticlesField(colorHex: string, count = 80): THREE.Points {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const rand = seededRand(887);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 9;
    positions[i * 3 + 1] = -2.2 + rand() * 5.6;
    positions[i * 3 + 2] = -2.4 + rand() * 2.2;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(colorHex),
    size: 0.065,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

export function buildThreeBackdropScene(
  scene: THREE.Scene,
  options: ThreeSceneOptions
): {
  heroGroup: THREE.Group;
  particles: THREE.Points;
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const primaryCol = new THREE.Color(options.primaryHex || '#f59e0b');
  const secondaryCol = new THREE.Color(options.secondaryHex || '#fb923c');
  const isLightMarble =
    Boolean(options.lightSurface) ||
    options.backdropId === 'bd-3d-championship-trophy';

  // Background & Atmospheric Fog
  scene.background = new THREE.Color(isLightMarble ? '#e7e0d2' : '#080b14');
  scene.fog = new THREE.FogExp2(isLightMarble ? 0xe5ddce : 0x080b14, 0.085);

  // Studio Three-Point Lighting
  const hemi = new THREE.HemisphereLight(
    isLightMarble ? 0xfffaf0 : 0xdbeafe,
    isLightMarble ? 0xb4a48b : 0x090d16,
    isLightMarble ? 1.15 : 0.72
  );
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(
    isLightMarble ? 0xfff5e0 : 0xffffff,
    isLightMarble ? 2.4 : 2.8
  );
  keyLight.position.set(3.4, 5.2, 4.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(primaryCol, isLightMarble ? 1.4 : 2.2);
  rimLight.position.set(-4.2, 3.0, -2.5);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(secondaryCol, isLightMarble ? 1.2 : 2.4, 14);
  fillLight.position.set(2.5, 0.8, 3.2);
  scene.add(fillLight);

  // Subtle architectural backdrop wall / studio plinth behind scoreboard
  if (isLightMarble) {
    const marbleTex = track(createMarbleTexture('#ede6d8', '#a39073'));
    marbleTex.repeat.set(2, 2);
    const wallGeo = track(new THREE.PlaneGeometry(14, 16));
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        roughness: 0.78,
        metalness: 0.04,
      })
    );
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(0, 0, -3.5);
    scene.add(wall);
  } else {
    const metalTex = track(createBrushedMetalTexture('#090d18'));
    const wallGeo = track(new THREE.PlaneGeometry(14, 16));
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        map: metalTex,
        roughness: 0.84,
        metalness: 0.18,
      })
    );
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(0, 0, -3.6);
    scene.add(wall);
  }

  const heroGroup = new THREE.Group();
  // Frame hero 3D art in the upper ~38% header zone so rows below remain crisp
  heroGroup.position.set(0, 1.15, 0);
  scene.add(heroGroup);

  const addHeroMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0]
  ) => {
    track(geo);
    track(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    heroGroup.add(mesh);
    return mesh;
  };

  // Shared calibrated PBR material factory
  const bronzeMat = () =>
    new THREE.MeshStandardMaterial({
      color: isLightMarble ? 0x9c6e2f : primaryCol,
      metalness: 0.88,
      roughness: 0.22,
    });
  const satinAccentMat = () =>
    new THREE.MeshStandardMaterial({
      color: secondaryCol,
      metalness: 0.62,
      roughness: 0.48,
    });
  const matteDarkMat = (hex = '#1a1e29') =>
    new THREE.MeshStandardMaterial({
      color: hex,
      metalness: 0.15,
      roughness: 0.78,
    });
  const emissiveMat = (col: THREE.Color, intensity = 1.6) =>
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: intensity,
      metalness: 0.2,
      roughness: 0.25,
    });

  switch (options.backdropId as ThreeBackdropId) {
    case 'bd-3d-championship-trophy': {
      const mTex = track(createMarbleTexture('#dcd2c0', '#8c785c'));
      // Tiered Marble Podium Plinth
      addHeroMesh(
        new THREE.CylinderGeometry(1.15, 1.32, 0.26, 36),
        new THREE.MeshStandardMaterial({ map: mTex, roughness: 0.65, metalness: 0.05 }),
        [0, -0.78, 0]
      );
      // Engraved Sepia-Bronze Collar Ring
      addHeroMesh(
        new THREE.TorusGeometry(0.95, 0.055, 16, 48),
        bronzeMat(),
        [0, -0.63, 0],
        [Math.PI / 2, 0, 0]
      );
      // Lathe Chalice Cup
      const cupPoints = [
        new THREE.Vector2(0.0, -0.62),
        new THREE.Vector2(0.55, -0.58),
        new THREE.Vector2(0.24, -0.35),
        new THREE.Vector2(0.18, 0.05),
        new THREE.Vector2(0.62, 0.35),
        new THREE.Vector2(0.84, 0.86),
        new THREE.Vector2(0.9, 0.94),
        new THREE.Vector2(0.76, 0.94),
        new THREE.Vector2(0.54, 0.42),
        new THREE.Vector2(0.0, 0.32),
      ];
      addHeroMesh(new THREE.LatheGeometry(cupPoints, 48), bronzeMat(), [0, 0, 0]);
      // Left & Right S-Curved Trophy Handles
      for (const dir of [-1, 1] as const) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(dir * 0.72, 0.78, 0),
          new THREE.Vector3(dir * 1.18, 0.66, 0),
          new THREE.Vector3(dir * 1.05, 0.24, 0),
          new THREE.Vector3(dir * 0.46, 0.16, 0),
        ]);
        addHeroMesh(new THREE.TubeGeometry(curve, 24, 0.06, 12, false), satinAccentMat());
      }
      // Crown Finial Orb
      addHeroMesh(new THREE.OctahedronGeometry(0.18, 1), satinAccentMat(), [0, 1.05, 0]);
      break;
    }

    case 'bd-3d-samurai-katanas': {
      // Torii Gate Arch
      addHeroMesh(new THREE.BoxGeometry(2.6, 0.16, 0.24), matteDarkMat('#7f1d1d'), [0, 0.92, -0.35]);
      addHeroMesh(new THREE.BoxGeometry(2.1, 0.12, 0.18), matteDarkMat('#991b1b'), [0, 0.56, -0.35]);
      addHeroMesh(new THREE.CylinderGeometry(0.09, 0.11, 2.0, 16), matteDarkMat('#1f1215'), [-0.82, 0.05, -0.35]);
      addHeroMesh(new THREE.CylinderGeometry(0.09, 0.11, 2.0, 16), matteDarkMat('#1f1215'), [0.82, 0.05, -0.35]);
      // Crossed Katana Blades
      for (const dir of [-1, 1] as const) {
        const angle = dir * 0.62;
        addHeroMesh(
          new THREE.BoxGeometry(0.09, 2.2, 0.025),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 }),
          [0, 0.12, 0.1],
          [0, 0, angle]
        );
        addHeroMesh(
          new THREE.CylinderGeometry(0.14, 0.14, 0.04, 16),
          bronzeMat(),
          [dir * 0.34, -0.36, 0.1],
          [0, 0, angle]
        );
        addHeroMesh(
          new THREE.CylinderGeometry(0.055, 0.055, 0.56, 12),
          matteDarkMat('#111827'),
          [dir * 0.52, -0.62, 0.1],
          [0, 0, angle]
        );
      }
      // Red Sun Halo Disc
      addHeroMesh(new THREE.TorusGeometry(0.95, 0.04, 12, 48), emissiveMat(primaryCol, 1.3), [0, 0.2, -0.2]);
      break;
    }

    case 'bd-3d-spider-emblem': {
      // Concentric Web Ring Halo
      addHeroMesh(new THREE.TorusGeometry(1.18, 0.03, 12, 48), bronzeMat(), [0, 0.1, -0.15]);
      addHeroMesh(new THREE.TorusGeometry(0.82, 0.02, 10, 36), satinAccentMat(), [0, 0.1, -0.15]);
      // Arachnid Body (Abdomen + Cephalothorax)
      addHeroMesh(new THREE.SphereGeometry(0.32, 24, 20), matteDarkMat('#0f172a'), [0, -0.12, 0.1]);
      addHeroMesh(new THREE.SphereGeometry(0.2, 20, 18), bronzeMat(), [0, 0.32, 0.14]);
      // Glowing Eyes
      addHeroMesh(new THREE.SphereGeometry(0.045, 10, 10), emissiveMat(primaryCol, 2.0), [-0.08, 0.42, 0.3]);
      addHeroMesh(new THREE.SphereGeometry(0.045, 10, 10), emissiveMat(primaryCol, 2.0), [0.08, 0.42, 0.3]);
      // 8 Bent Articulated Legs
      for (const side of [-1, 1] as const) {
        [0.36, 0.16, -0.04, -0.24].forEach((yOff, i) => {
          const legCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 0.16, 0.18 + yOff * 0.35, 0.1),
            new THREE.Vector3(side * (0.62 + i * 0.06), 0.35 + yOff * 0.65, 0.2),
            new THREE.Vector3(side * (0.95 - i * 0.04), -0.18 + yOff * 0.7, 0.04),
          ]);
          addHeroMesh(new THREE.TubeGeometry(legCurve, 12, 0.032, 8, false), bronzeMat());
        });
      }
      break;
    }

    case 'bd-3d-pirate-helm': {
      // Outer Wood Rim & Brass Ring
      addHeroMesh(new THREE.TorusGeometry(0.88, 0.1, 16, 48), matteDarkMat('#451a03'), [0, 0.1, 0]);
      addHeroMesh(new THREE.TorusGeometry(0.7, 0.03, 12, 40), bronzeMat(), [0, 0.1, 0.06]);
      addHeroMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 24), bronzeMat(), [0, 0.1, 0.04], [Math.PI / 2, 0, 0]);
      // 8 Turned Spokes
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        addHeroMesh(
          new THREE.CylinderGeometry(0.035, 0.045, 2.25, 10),
          bronzeMat(),
          [0, 0.1, 0],
          [0, 0, a]
        );
      }
      // Compass Rose Star Emblem
      const starGeo = new THREE.ExtrudeGeometry(createStarShape(4, 0.36, 0.12), {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
      });
      addHeroMesh(starGeo, satinAccentMat(), [0, 0.1, 0.1]);
      break;
    }

    case 'bd-3d-gothic-skull': {
      // Stone Tombstone Cross Behind
      addHeroMesh(new THREE.BoxGeometry(0.44, 2.1, 0.22), matteDarkMat('#1e2430'), [0, 0.15, -0.32]);
      addHeroMesh(new THREE.BoxGeometry(1.45, 0.36, 0.22), matteDarkMat('#1e2430'), [0, 0.56, -0.32]);
      // Sculpted Cranium + Cheekbones + Jaw
      addHeroMesh(new THREE.SphereGeometry(0.46, 24, 20), satinAccentMat(), [0, 0.18, 0.18]);
      addHeroMesh(new THREE.BoxGeometry(0.44, 0.34, 0.38), satinAccentMat(), [0, -0.22, 0.28]);
      addHeroMesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 16), matteDarkMat('#090c14'), [0, -0.02, 0.54]);
      // Glowing Neon Eye Sockets
      addHeroMesh(new THREE.SphereGeometry(0.1, 14, 14), emissiveMat(primaryCol, 2.2), [-0.18, 0.2, 0.54]);
      addHeroMesh(new THREE.SphereGeometry(0.1, 14, 14), emissiveMat(primaryCol, 2.2), [0.18, 0.2, 0.54]);
      break;
    }

    case 'bd-3d-golden-crown': {
      // Velvet Cushion Stage
      addHeroMesh(new THREE.CylinderGeometry(1.1, 1.25, 0.22, 32), matteDarkMat('#4c0519'), [0, -0.62, 0]);
      // Sovereign Crown Band
      addHeroMesh(new THREE.CylinderGeometry(0.78, 0.68, 0.36, 32, 1, true), bronzeMat(), [0, -0.22, 0]);
      addHeroMesh(new THREE.TorusGeometry(0.74, 0.06, 12, 36), bronzeMat(), [0, -0.38, 0], [Math.PI / 2, 0, 0]);
      // Velvet Inner Dome
      addHeroMesh(new THREE.SphereGeometry(0.64, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), matteDarkMat('#7f1d1d'), [0, -0.2, 0]);
      // 8 Crown Fleur Spikes + Jewel Orbs
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        const rx = Math.cos(a) * 0.74;
        const rz = Math.sin(a) * 0.74;
        addHeroMesh(new THREE.ConeGeometry(0.14, 0.54, 6), bronzeMat(), [rx, 0.16, rz]);
        addHeroMesh(
          new THREE.OctahedronGeometry(0.09, 0),
          emissiveMat(i % 2 === 0 ? primaryCol : secondaryCol, 1.6),
          [rx, 0.45, rz]
        );
      }
      break;
    }

    case 'bd-3d-mecha-core': {
      // Glowing Reactor Core
      addHeroMesh(new THREE.IcosahedronGeometry(0.45, 2), emissiveMat(primaryCol, 2.2), [0, 0.1, 0]);
      // 3 Tilted HUD Gyro Rings
      addHeroMesh(new THREE.TorusGeometry(0.78, 0.045, 14, 48), bronzeMat(), [0, 0.1, 0], [0.4, 0.5, 0]);
      addHeroMesh(new THREE.TorusGeometry(0.98, 0.035, 14, 48), satinAccentMat(), [0, 0.1, 0], [-0.6, 0.3, 0.4]);
      addHeroMesh(new THREE.TorusGeometry(1.18, 0.03, 12, 48), emissiveMat(secondaryCol, 1.4), [0, 0.1, 0], [1.1, -0.2, 0]);
      // 6 Armored Radiator Fins
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        addHeroMesh(
          new THREE.BoxGeometry(0.22, 0.48, 0.14),
          matteDarkMat('#1e293b'),
          [Math.cos(a) * 0.68, 0.1 + Math.sin(a) * 0.68, 0],
          [0, 0, a + Math.PI / 2]
        );
      }
      break;
    }

    case 'bd-3d-airdrop-crate': {
      // Parachute Canopy Dome
      addHeroMesh(
        new THREE.SphereGeometry(1.15, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.46),
        new THREE.MeshStandardMaterial({ color: primaryCol, roughness: 0.55, metalness: 0.15 }),
        [0, 0.35, 0]
      );
      // 4 Parachute Cords
      for (const [cx, cz] of [[-0.8, 0.4], [0.8, 0.4], [-0.7, -0.4], [0.7, -0.4]]) {
        const cord = new THREE.CatmullRomCurve3([
          new THREE.Vector3(cx, 0.52, cz),
          new THREE.Vector3(cx * 0.45, -0.2, cz * 0.45),
        ]);
        addHeroMesh(new THREE.TubeGeometry(cord, 8, 0.015, 6, false), satinAccentMat());
      }
      // Armored Supply Crate Box + Cross Straps
      addHeroMesh(new THREE.BoxGeometry(0.86, 0.72, 0.86), matteDarkMat('#1d4ed8'), [0, -0.46, 0], [0, 0.42, 0]);
      addHeroMesh(new THREE.BoxGeometry(0.92, 0.16, 0.92), emissiveMat(primaryCol, 1.2), [0, -0.46, 0], [0, 0.42, 0]);
      addHeroMesh(new THREE.BoxGeometry(0.9, 0.76, 0.16), bronzeMat(), [0, -0.46, 0], [0, 0.42, 0]);
      break;
    }

    case 'bd-3d-dragon-shield': {
      // Kite Shield Extrusion
      const shieldShape = new THREE.Shape();
      shieldShape.moveTo(0, 1.05);
      shieldShape.lineTo(0.82, 0.72);
      shieldShape.lineTo(0.65, -0.42);
      shieldShape.lineTo(0, -1.05);
      shieldShape.lineTo(-0.65, -0.42);
      shieldShape.lineTo(-0.82, 0.72);
      shieldShape.closePath();
      addHeroMesh(
        new THREE.ExtrudeGeometry(shieldShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 }),
        matteDarkMat('#2b0909'),
        [0, 0.05, -0.05]
      );
      // Gold Boss Crest + Flame Shards
      addHeroMesh(new THREE.OctahedronGeometry(0.32, 1), bronzeMat(), [0, 0.12, 0.16]);
      for (let i = 0; i < 6; i++) {
        const angle = -0.9 + i * 0.36;
        addHeroMesh(
          new THREE.ConeGeometry(0.14, 0.65, 5),
          emissiveMat(i % 2 === 0 ? primaryCol : secondaryCol, 1.6),
          [Math.sin(angle) * 0.95, 0.35 + Math.cos(angle) * 0.45, -0.15],
          [0, 0, -angle]
        );
      }
      break;
    }

    case 'bd-3d-sniper-scope': {
      // Optical Scope Tube + Eyepiece Bell + Objective Bell
      addHeroMesh(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 28), matteDarkMat('#111827'), [0, 0.12, 0], [0, 0, Math.PI / 2]);
      addHeroMesh(new THREE.CylinderGeometry(0.38, 0.24, 0.48, 28), matteDarkMat('#1f2937'), [0.95, 0.12, 0], [0, 0, -Math.PI / 2]);
      addHeroMesh(new THREE.CylinderGeometry(0.28, 0.24, 0.38, 24), matteDarkMat('#1f2937'), [-0.95, 0.12, 0], [0, 0, Math.PI / 2]);
      // Glowing Sapphire Lens & Brass Turret Dial
      addHeroMesh(new THREE.CircleGeometry(0.33, 28), emissiveMat(primaryCol, 1.8), [1.2, 0.12, 0], [0, Math.PI / 2, 0]);
      addHeroMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 16), bronzeMat(), [0, 0.4, 0]);
      // Orbiting 7.62 Cartridge Ring
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8;
        addHeroMesh(
          new THREE.CylinderGeometry(0.05, 0.055, 0.32, 10),
          bronzeMat(),
          [Math.cos(a) * 1.1, 0.12 + Math.sin(a) * 0.72, 0.2],
          [0, 0, a]
        );
      }
      break;
    }

    case 'bd-3d-christmas-ornaments': {
      // 8-Point Golden Star
      const star = createStarShape(8, 0.72, 0.32);
      addHeroMesh(
        new THREE.ExtrudeGeometry(star, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 }),
        bronzeMat(),
        [0, 0.55, -0.05]
      );
      // 3 Glossy Holiday Ornaments
      const specs: Array<[number, number, string]> = [
        [-0.82, -0.15, '#dc2626'],
        [0.82, -0.15, '#16a34a'],
        [0, -0.45, '#f59e0b'],
      ];
      specs.forEach(([ox, oy, colHex]) => {
        addHeroMesh(
          new THREE.SphereGeometry(0.32, 24, 20),
          new THREE.MeshStandardMaterial({ color: colHex, metalness: 0.82, roughness: 0.14 }),
          [ox, oy, 0.1]
        );
        addHeroMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), bronzeMat(), [ox, oy + 0.34, 0.1]);
      });
      break;
    }

    case 'bd-3d-steampunk-gears': {
      const g1 = createGearShape(12, 0.78, 0.62, 0.24);
      const g2 = createGearShape(9, 0.56, 0.43, 0.18);
      const g3 = createGearShape(8, 0.44, 0.33, 0.12);
      addHeroMesh(new THREE.ExtrudeGeometry(g1, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), bronzeMat(), [-0.35, 0.22, 0]);
      addHeroMesh(new THREE.ExtrudeGeometry(g2, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), satinAccentMat(), [0.68, -0.1, 0.05]);
      addHeroMesh(new THREE.ExtrudeGeometry(g3, { depth: 0.14, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), matteDarkMat('#451a03'), [0.35, 0.75, -0.05]);
      // Central Brass Pressure Dial
      addHeroMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 24), emissiveMat(primaryCol, 1.3), [-0.35, 0.22, 0.12], [Math.PI / 2, 0, 0]);
      break;
    }

    case 'bd-3d-diamond-prism': {
      // Faceted Brilliant-Cut Gem (Crown + Pavilion)
      const gemMat = new THREE.MeshPhysicalMaterial({
        color: primaryCol,
        metalness: 0.15,
        roughness: 0.05,
        clearcoat: 1.0,
        reflectivity: 1.0,
        flatShading: true,
      });
      addHeroMesh(new THREE.CylinderGeometry(0.54, 0.88, 0.36, 8), gemMat, [0, 0.38, 0]);
      addHeroMesh(new THREE.ConeGeometry(0.88, 1.05, 8), gemMat, [0, -0.32, 0], [Math.PI, 0, 0]);
      // Orbiting Ice Shards
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        addHeroMesh(
          new THREE.OctahedronGeometry(0.16, 0),
          satinAccentMat(),
          [Math.cos(a) * 1.18, 0.1 + Math.sin(a * 2) * 0.22, Math.sin(a) * 0.45]
        );
      }
      break;
    }

    case 'bd-3d-magma-meteor': {
      // Molten Glowing Core + Cracked Obsidian Crust
      addHeroMesh(new THREE.IcosahedronGeometry(0.68, 1), emissiveMat(primaryCol, 2.2), [0, 0.12, 0]);
      addHeroMesh(new THREE.DodecahedronGeometry(0.74, 0), matteDarkMat('#181010'), [0.06, 0.16, 0.04], [0.4, 0.8, 0.2]);
      addHeroMesh(new THREE.TorusGeometry(1.04, 0.045, 10, 40), emissiveMat(secondaryCol, 1.8), [0, 0.12, 0], [1.1, 0.35, 0]);
      // Floating Basalt Shards
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        addHeroMesh(
          new THREE.DodecahedronGeometry(0.18, 0),
          matteDarkMat('#2a120a'),
          [Math.cos(a) * 1.15, 0.2 + Math.sin(a) * 0.45, Math.sin(a) * 0.35]
        );
      }
      break;
    }

    case 'bd-3d-pharaoh-pyramid':
    default: {
      // Stepped Limestone Pyramid + Golden Capstone
      addHeroMesh(new THREE.ConeGeometry(1.18, 1.35, 4), matteDarkMat('#926227'), [0, -0.05, 0], [0, Math.PI / 4, 0]);
      addHeroMesh(new THREE.ConeGeometry(0.42, 0.48, 4), bronzeMat(), [0, 0.48, 0.01], [0, Math.PI / 4, 0]);
      // Sandstone Plinth + Hovering Eye Ring
      addHeroMesh(new THREE.BoxGeometry(2.4, 0.22, 1.8), matteDarkMat('#45270e'), [0, -0.82, 0]);
      addHeroMesh(new THREE.TorusGeometry(0.45, 0.035, 12, 32), emissiveMat(secondaryCol, 1.5), [0, 1.02, 0.1]);
      break;
    }
  }

  const particles = createParticlesField(isLightMarble ? '#854d0e' : options.secondaryHex || '#fbbf24');
  track(particles.geometry);
  if (!Array.isArray(particles.material)) track(particles.material);
  scene.add(particles);

  return { heroGroup, particles, disposables };
}

export async function loadCustomGlbIntoHeroGroup(
  url: string,
  heroGroup: THREE.Group
): Promise<void> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene;

  TMP_BOX.setFromObject(model);
  TMP_BOX.getSize(TMP_SIZE);
  TMP_BOX.getCenter(TMP_CENTER);

  const maxAxis = Math.max(TMP_SIZE.x, TMP_SIZE.y, TMP_SIZE.z, 0.001);
  const scale = 2.0 / maxAxis;
  model.scale.setScalar(scale);
  model.position.set(
    -TMP_CENTER.x * scale,
    -TMP_CENTER.y * scale,
    -TMP_CENTER.z * scale
  );
  heroGroup.clear();
  heroGroup.add(model);
}

export async function renderThreeBackdropToDataUrl(
  options: ThreeSceneOptions & {
    customGlbUrl?: string;
    width?: number;
    height?: number;
  }
): Promise<string | null> {
  const width = options.width ?? 1080;
  const height = options.height ?? 1350;

  let renderer: THREE.WebGLRenderer | null = null;
  let pmrem: THREE.PMREMGenerator | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;
  let roomEnv: RoomEnvironment | null = null;
  const disposables: Array<{ dispose: () => void }> = [];

  try {
    const canvas = document.createElement('canvas');
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    pmrem = new THREE.PMREMGenerator(renderer);
    roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
    camera.position.set(0, 0.55, 5.1);
    camera.lookAt(0, 0.45, 0);

    const built = buildThreeBackdropScene(scene, options);
    disposables.push(...built.disposables);

    if (options.customGlbUrl) {
      await loadCustomGlbIntoHeroGroup(options.customGlbUrl, built.heroGroup);
    }

    built.heroGroup.rotation.y = 0.18;
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    disposables.forEach((d) => {
      try {
        d.dispose();
      } catch {
        // Ignore disposal errors
      }
    });
    roomEnv?.dispose();
    envRT?.dispose();
    pmrem?.dispose();
    renderer?.dispose();
  }
}
