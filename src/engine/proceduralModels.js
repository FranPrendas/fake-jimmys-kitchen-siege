// ============================================================================
// MODELOS 3D ESTILIZADOS DE ALTA DEFINICIÓN (ESTILO WOW / DIABLO)
// Geometría orgánica subdividida (LatheGeometry, TubeGeometry, CatmullRomCurve3)
// + Texturas PBR hand-painted 512x512 + Armas/Escudos CC0 de KayKit
// ============================================================================

import * as THREE from 'three';
import { CAPE_OPTIONS, CLASSES, EYE_OPTIONS, FUR_OPTIONS } from '../data/classes.js';
import { modelRegistry } from './modelLoader.js';
import { propLib } from './propLibrary.js';
import {
  getCargoFabricMaterial,
  getJimmyShirtMaterial,
  getPaintedChitinMaterial,
  getPaintedFabricMaterial,
  getPaintedFurMaterial,
  getPaintedLeatherMaterial,
  getPaintedMetalMaterial,
  getPaintedSkinMaterial
} from './paintedTextures.js';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.68,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
  });
}

function enableShadows(group) {
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

// Helper: crea una TubeGeometry ahusada suavemente desde base a punta
function createTaperedTailGeometry(curve, tubularSegments = 32, radialSegments = 12, rStart = 0.082, rEnd = 0.012) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = rStart * Math.pow(1 - t, 0.85) + rEnd * t;

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;
      positions.push(p.x + radius * nx, p.y + radius * ny, p.z + radius * nz);
      uvs.push(t * 2, j / radialSegments);
    }
  }

  const row = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper: capa de tela con pliegues sinusoidales suaves
function createDrapedCapeGeometry(topR = 0.24, botR = 0.58, height = 0.96, radialSegs = 28, heightSegs = 10, arc = Math.PI * 0.82) {
  const geo = new THREE.CylinderGeometry(topR, botR, height, radialSegs, heightSegs, true, Math.PI - arc / 2, arc);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = 1 - (y + height / 2) / height; // 0 arriba, 1 abajo
    const angle = Math.atan2(x, z);
    const wave = Math.sin(angle * 7.5) * 0.055 * t;
    const billow = t * t * -0.14;
    const scale = 1 + wave;
    pos.setXYZ(i, x * scale, y, z * scale + billow);
  }
  geo.computeVertexNormals();
  return geo;
}

// Gag cómico del meme (funda translúcida en la cola al caer derrotado)
function createMemeTailGag() {
  const gag = new THREE.Group();
  const latexMat = new THREE.MeshStandardMaterial({
    color: 0xffd7ea,
    emissive: 0xff7eb6,
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.06,
    transparent: true,
    opacity: 0.72
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.038, 12, 24), latexMat);
  ring.rotation.x = Math.PI / 2;
  gag.add(ring);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.10, 0.56, 18), latexMat);
  sleeve.position.y = 0.28;
  gag.add(sleeve);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), latexMat);
  tip.position.y = 0.59;
  gag.add(tip);

  gag.visible = false;
  return gag;
}

// Helper: construye la cabeza esculpida de rata héroe (alta definición, proporciones estilizadas WoW)
function buildRatHeadGroup({ furMat, darkFurMat, rimFurMat, pinkMat, innerEarMat, hatClothMat, trimMat, metalMat, eyeIrisMat, pupilMat, specularMat, toothMat, hatId, cape }) {
  const headGroup = new THREE.Group();

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.255, 28, 22), furMat);
  cranium.scale.set(1.04, 0.92, 1.06);
  headGroup.add(cranium);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), rimFurMat);
    cheek.scale.set(1.10, 0.80, 0.95);
    cheek.position.set(s * 0.145, -0.055, 0.115);
    headGroup.add(cheek);
  }

  // Hocico ahusado y estilizado (no cilíndrico/hinchado)
  const snoutProfile = [
    new THREE.Vector2(0.01, 0.43),
    new THREE.Vector2(0.036, 0.40),
    new THREE.Vector2(0.072, 0.31),
    new THREE.Vector2(0.115, 0.19),
    new THREE.Vector2(0.155, 0.06),
    new THREE.Vector2(0.165, 0.0)
  ];
  const snoutGeo = new THREE.LatheGeometry(snoutProfile, 24);
  snoutGeo.rotateX(Math.PI / 2 + 0.06);
  const snout = new THREE.Mesh(snoutGeo, furMat);
  snout.position.set(0, -0.045, 0.04);
  headGroup.add(snout);

  // Nariz fina oscura-rosada (no bola gigante!)
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 18, 14), mat(0xa84d60, { roughness: 0.22, metalness: 0.08 }));
  nose.scale.set(1.18, 0.82, 0.92);
  nose.position.set(0, -0.065, 0.45);
  headGroup.add(nose);

  // Dientes frontales curvos de marfil (sutiles)
  for (const s of [-1, 1]) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.064, 0.022), toothMat);
    tooth.position.set(s * 0.02, -0.135, 0.365);
    tooth.rotation.x = 0.14;
    headGroup.add(tooth);
  }

  // Bigotes finos ahusados
  const whiskerMat = mat(0x261f22, { roughness: 0.42 });
  for (const side of [-1, 1]) {
    for (let w = -1; w <= 1; w++) {
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0015, 0.34, 6), whiskerMat);
      wh.position.set(side * 0.19, -0.055 + w * 0.026, 0.32);
      wh.rotation.z = side * (Math.PI / 2 + w * 0.16);
      wh.rotation.y = side * -0.24;
      headGroup.add(wh);
    }
  }

  // Orejas cóncavas elegantes inclinadas hacia atrás
  for (const side of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(side * 0.215, 0.195, -0.055);
    eg.rotation.z = side * -0.34;
    eg.rotation.y = side * 0.28;
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 18), furMat);
    outer.scale.set(0.95, 1.05, 0.24);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 16), innerEarMat);
    inner.scale.set(0.88, 0.96, 0.18);
    inner.position.z = 0.026;
    eg.add(outer, inner);
    headGroup.add(eg);
  }

  // Ojos brillantes fieros con ceja esculpida
  for (const side of [-1, 1]) {
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 12), eyeIrisMat);
    iris.position.set(side * 0.118, 0.042, 0.20);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), pupilMat);
    pupil.position.set(side * 0.121, 0.042, 0.232);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), specularMat);
    shine.position.set(side * 0.132, 0.056, 0.238);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.09, 6, 10), darkFurMat);
    brow.position.set(side * 0.116, 0.102, 0.208);
    brow.rotation.z = Math.PI / 2 + side * 0.36;
    headGroup.add(iris, pupil, shine, brow);
  }

  // Sombreros proporcionados que encajan limpio sobre la cabeza
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.20, -0.02);
  if (hatId === 'capirote') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.56, 24), hatClothMat);
    cone.position.y = 0.26;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.028, 12, 24), trimMat);
    band.rotation.x = Math.PI / 2;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.20, 0.022), trimMat);
    crossV.position.set(0, 0.24, 0.135);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.030, 0.022), trimMat);
    crossH.position.set(0, 0.27, 0.125);
    hatGroup.add(cone, band, crossV, crossH);
  } else if (hatId === 'pothelm') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.225, 0.24, 28), metalMat);
    pot.position.y = 0.09;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.030, 12, 28), trimMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 0.01;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), trimMat);
    knob.position.y = 0.25;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 10, 20, Math.PI), metalMat);
    handle.position.set(0, 0.21, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rv = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), trimMat);
      rv.position.set(Math.sin(a) * 0.23, 0.06, Math.cos(a) * 0.23);
      hatGroup.add(rv);
    }
    hatGroup.add(pot, brim, knob, handle);
  } else if (hatId === 'chef') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.16, 24), mat(0xf4f1eb, { roughness: 0.7 }));
    band.position.y = 0.06;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.235, 22, 18), mat(0xffffff, { roughness: 0.72 }));
    puff.scale.set(1.06, 0.80, 1.06);
    puff.position.y = 0.22;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), mat(0xfbf9f5));
      lobe.position.set(Math.cos(a) * 0.135, 0.26, Math.sin(a) * 0.135);
      hatGroup.add(lobe);
    }
    hatGroup.add(band, puff);
  } else if (hatId === 'mitre') {
    const mitreMat = getPaintedMetalMaterial(cape?.trim || '#d4a644', 0.46, 0.55);
    const mitre = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.235, 0.36, 20), mitreMat);
    mitre.position.y = 0.17;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.34, 0.33), hatClothMat);
    stripe.position.y = 0.16;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), eyeIrisMat);
    gem.position.set(0, 0.19, 0.185);
    hatGroup.add(mitre, stripe, gem);
  } else {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.04, 28), hatClothMat);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.028, 12, 24), mat(0x9b5de5, { emissive: 0x7b2cbf, emissiveIntensity: 1.25 }));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.04;
    const wCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.02, 0.22, -0.02),
      new THREE.Vector3(-0.07, 0.40, -0.08),
      new THREE.Vector3(-0.18, 0.47, -0.18)
    ]);
    const cone = new THREE.Mesh(createTaperedTailGeometry(wCurve, 22, 18, 0.195, 0.018), hatClothMat);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), trimMat);
    star.position.set(0, 0.075, 0.215);
    hatGroup.add(brim, band, cone, star);
  }
  headGroup.add(hatGroup);

  enableShadows(headGroup);
  return headGroup;
}

// Helper: compensa la escala de huesos exportados por Blender/FBX (ej. Quaternius scale=100)
function attachNormalizedToBone(parentObj, child, localPos = null, desiredWorldScale = 1.0) {
  if (!parentObj) return;
  parentObj.updateWorldMatrix(true, false);
  const ws = new THREE.Vector3();
  parentObj.getWorldScale(ws);
  const avg = Math.max(0.0001, (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3);
  const inv = desiredWorldScale / avg;
  child.scale.setScalar(inv);
  if (localPos) child.position.set(localPos.x * (1 / avg), localPos.y * (1 / avg), localPos.z * (1 / avg));
  parentObj.add(child);
}

// Rata invocada 3D real (Quaternius Rat riggeada)
export function createSummonRatMesh(kind = 'kamikaze') {
  const root = new THREE.Group();
  const col = kind === 'kamikaze' ? 0xff6b22 : 0xb56dff;
  const fb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9 })
  );
  fb.position.y = 0.32;
  root.add(fb);
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.30, 0.44, 20),
    new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.62 })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.04;
  root.add(aura);

  root.userData = { disposed: false, rig: null };
  propLib.spawnRigged('rat_quaternius', { maxDim: 0.80 }).then((rig) => {
    if (!rig || root.userData.disposed) return;
    fb.visible = false;
    rig.cloned.traverse((o) => {
      if (o.isMesh && o.material) {
        if (o.material.color) o.material.color.setHex(kind === 'kamikaze' ? 0xff8c42 : 0xc08bff);
        if (o.material.emissive) {
          o.material.emissive.setHex(col);
          o.material.emissiveIntensity = 0.55;
        }
      }
    });
    root.add(rig.wrapper);
    root.userData.rig = {
      mixer: rig.mixer,
      actions: rig.actions,
      current: 'idle',
      attackAnim: 'attack_1h'
    };
  });
  return root;
}

// ============================================================================
// RATA HÉROE (KAYKIT ARMADA O QUATERNIUS RATA 3D REAL CON ANIMACIONES)
// ============================================================================
export function createRatMesh(playerData) {
  const root = new THREE.Group();
  const cls = CLASSES[playerData.classId] || CLASSES.melee;
  const fur = FUR_OPTIONS.find((f) => f.id === playerData.appearance?.fur) || FUR_OPTIONS[0];
  const cape = CAPE_OPTIONS.find((c) => c.id === playerData.appearance?.cape) || CAPE_OPTIONS[0];
  const eye = EYE_OPTIONS.find((e) => e.id === playerData.appearance?.eyes) || EYE_OPTIONS[0];
  const hatId = playerData.appearance?.hat || cls.defaultHat;
  const modelStyle = playerData.appearance?.modelStyle || 'armored';

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.70, 0.88, 36),
    new THREE.MeshBasicMaterial({
      color: cls.roleColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shieldBubble = createShieldBubble();
  root.add(shieldBubble);

  // Soporte para reemplazo directo de usuario (public/models/rat_base.glb|fbx)
  const custom = modelRegistry.instantiate('rat_base');
  if (custom) {
    bodyPivot.add(custom);
    const tailGag = createMemeTailGag();
    tailGag.position.set(0, 0.35, -0.7);
    tailGag.rotation.x = -Math.PI / 2;
    bodyPivot.add(tailGag);
    root.userData = {
      bodyPivot,
      customModel: custom,
      tailGag,
      ring,
      shieldBubble,
      attackTimer: 0
    };
    return root;
  }

  const furMat = getPaintedFurMaterial(fur.hex, fur.dark, fur.rim);
  const darkFurMat = getPaintedFurMaterial(fur.dark, '#181214', fur.hex);
  const rimFurMat = getPaintedFurMaterial(fur.rim, fur.hex, '#fff4e0');
  const pinkMat = mat(0xc97082, { roughness: 0.45, metalness: 0.05 });
  const innerEarMat = mat(0xe39aa8, { roughness: 0.58 });
  const capeMat = getPaintedFabricMaterial(cape.hex, cape.trim, true);
  const hatClothMat = getPaintedFabricMaterial(cape.hex, cape.trim, false);
  const trimMat = getPaintedMetalMaterial(cape.trim, 0.28, 0.82);
  const metalMat = getPaintedMetalMaterial('#b8c6d8', 0.26, 0.86);
  const eyeIrisMat = mat(eye.hex, { emissive: eye.hex, emissiveIntensity: 1.9, roughness: 0.10 });
  const pupilMat = mat(0x0b0708, { roughness: 0.12 });
  const specularMat = mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.3 });
  const toothMat = mat(0xf9f2e3, { roughness: 0.24 });

  // Silueta mínima mientras carga el GLB riggeado (~50ms la primera vez)
  const loadingGhost = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.32, 0.8, 8, 14),
    mat(cls.roleColor, { transparent: true, opacity: 0.35 })
  );
  loadingGhost.position.y = 0.78;
  bodyPivot.add(loadingGhost);

  // MODO 2: Rata 3D Real Animada (Quaternius CC0)
  if (modelStyle === 'realistic') {
    const heroRigKey = 'rat_quaternius';
    propLib.spawnRigged(heroRigKey, { maxDim: 1.55 }).then((rig) => {
      if (!rig || root.userData.disposed) return;
      loadingGhost.visible = false;
      rig.cloned.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        if (/Grey|Body|Rat/i.test(o.material.name || '')) {
          o.material.color.set(fur.hex);
        }
        if (o.material.roughness !== undefined && o.material.roughness < 0.35) {
          o.material.roughness = 0.65;
        }
      });
      bodyPivot.add(rig.wrapper);

      // Sombrero de clase y gag de cola sobre la rata 3D real
      const hatOnly = buildRatHeadGroup({
        furMat, darkFurMat, rimFurMat, pinkMat, innerEarMat, hatClothMat,
        trimMat, metalMat, eyeIrisMat, pupilMat, specularMat, toothMat, hatId, cape
      });
      // Ocultar cráneo/orejas/hocico del grupo auxiliar para dejar solo el sombrero elegante
      hatOnly.children.forEach((ch, idx) => {
        if (idx < hatOnly.children.length - 1) ch.visible = false;
      });
      hatOnly.position.set(0, 0.56, 0.34);
      hatOnly.scale.setScalar(0.68);
      bodyPivot.add(hatOnly);

      const tailGag = createMemeTailGag();
      tailGag.position.set(0, 0.22, -0.58);
      tailGag.rotation.x = -Math.PI / 2 - 0.08;
      bodyPivot.add(tailGag);

      root.userData.tailGag = tailGag;
      root.userData.rig = {
        mixer: rig.mixer,
        actions: rig.actions,
        current: 'idle',
        clsId: cls.id,
        attackAnim: 'attack_1h'
      };
    });
    return root;
  }

  // Elegir el héroe riggeado CC0 ideal para cada clase
  const rigKey = cls.id === 'tank' ? 'char_knight' : (cls.id === 'melee' ? 'char_rogue' : 'char_mage');

  root.userData = {
    bodyPivot,
    ring,
    shieldBubble,
    tailPivot: null,
    tailGag: null,
    headGroup: null,
    rig: null,
    attackTimer: 0,
    disposed: false
  };

  propLib.spawnRigged(rigKey, { height: 2.08 }).then((rig) => {
    if (!rig || root.userData.disposed) return;
    loadingGhost.visible = false;
    bodyPivot.add(rig.wrapper);

    // Visibilidad exacta de armas, escudos, yelmos y capas nativas en handslot.l / handslot.r
    const hideAll = [
      '1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield',
      '1H_Sword', '2H_Sword', 'Knight_Helmet', 'Knight_Head',
      'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Knife', 'Throwable', 'Rogue_Head_Hooded',
      'Spellbook', 'Spellbook_open', '1H_Wand', '2H_Staff', 'Mage_Hat', 'Mage_Head',
      '1H_Axe_Offhand', 'Barbarian_Round_Shield', '1H_Axe', '2H_Axe', 'Mug', 'Barbarian_Hat', 'Barbarian_Head'
    ];
    for (const n of hideAll) {
      if (rig.nodes[n]) rig.nodes[n].visible = false;
    }

    const show = (...names) => {
      for (const n of names) {
        if (rig.nodes[n]) rig.nodes[n].visible = true;
      }
    };

    if (cls.id === 'tank') {
      show('Badge_Shield', '1H_Sword');
    } else if (cls.id === 'melee') {
      show('Knife_Offhand', 'Knife');
    } else if (cls.id === 'healer') {
      show('2H_Staff', 'Spellbook');
      // Diferenciar claramente las túnicas del Healer (esmeralda/dorado) del Mago (arcano)
      rig.cloned.traverse((o) => {
        if (!o.isMesh) return;
        if (/Body|Arm/i.test(o.name) && o.material?.color) {
          o.material.color.setHex(0x8cd99c);
        }
      });
    } else {
      show('1H_Wand', 'Spellbook_open');
      rig.cloned.traverse((o) => {
        if (!o.isMesh) return;
        if (/Body|Arm/i.test(o.name) && o.material?.color) {
          o.material.color.setHex(0xa892eb);
        }
      });
    }

    // Personalizar color de la capa elegida por el jugador
    for (const capeName of ['Knight_Cape', 'Rogue_Cape', 'Mage_Cape', 'Barbarian_Cape']) {
      const cm = rig.nodes[capeName];
      if (cm && cm.isMesh) {
        cm.visible = true;
        cm.material = capeMat;
      }
    }

    // Montar cabeza esculpida de rata en el hueso `head`
    const headBone = rig.bones.head || rig.nodes.head;
    const headGroup = buildRatHeadGroup({
      furMat, darkFurMat, rimFurMat, pinkMat, innerEarMat, hatClothMat,
      trimMat, metalMat, eyeIrisMat, pupilMat, specularMat, toothMat, hatId, cape
    });
    if (headBone) {
      headGroup.position.set(0, 0.27, 0.03);
      headGroup.scale.setScalar(1.22);
      headBone.add(headGroup);
    } else {
      headGroup.position.set(0, 1.48, 0.05);
      bodyPivot.add(headGroup);
    }

    // Montar cola ahusada orgánica + gag de derrota en el hueso `hips`
    const hipsBone = rig.bones.hips || rig.nodes.hips;
    const tailPivot = new THREE.Group();
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, -0.10, -0.26),
      new THREE.Vector3(0, -0.14, -0.58),
      new THREE.Vector3(0, -0.02, -0.88),
      new THREE.Vector3(0, 0.14, -1.08)
    ]);
    const tailMesh = new THREE.Mesh(createTaperedTailGeometry(tailCurve, 28, 12, 0.072, 0.011), pinkMat);
    tailPivot.add(tailMesh);

    const tailGag = createMemeTailGag();
    tailGag.position.set(0, -0.09, -0.44);
    tailGag.rotation.x = -Math.PI / 2 - 0.12;
    tailPivot.add(tailGag);

    if (hipsBone) {
      tailPivot.position.set(0, 0.02, -0.22);
      hipsBone.add(tailPivot);
    } else {
      tailPivot.position.set(0, 0.56, -0.24);
      bodyPivot.add(tailPivot);
    }

    root.userData.headGroup = headGroup;
    root.userData.tailPivot = tailPivot;
    root.userData.tailGag = tailGag;
    root.userData.rig = {
      mixer: rig.mixer,
      actions: rig.actions,
      current: 'idle',
      clsId: cls.id,
      attackAnim: cls.id === 'melee' ? 'attack_dual' : (cls.id === 'tank' ? 'attack_1h' : 'cast')
    };
  });

  return root;
}

function createShieldBubble() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1.10, 24, 18),
    new THREE.MeshBasicMaterial({
      color: 0x66c4ff,
      transparent: true,
      opacity: 0.24,
      wireframe: true
    })
  );
  m.position.y = 0.80;
  m.visible = false;
  return m;
}

// ============================================================================
// ARMAS DE LAS 3 FASES DE FAKE JIMMY
// ============================================================================
function createJimmyPhaseWeapons() {
  const metal = getPaintedMetalMaterial('#b8c4d4', 0.24, 0.88);

  const broomWeapon = new THREE.Group();
  const broomStick = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 3.9, 16), mat(0x9e6635, { roughness: 0.72 }));
  broomStick.rotation.x = Math.PI / 2.2;
  broomStick.position.set(0, -0.65, 1.25);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.086, 0.26, 16), metal);
  ferrule.rotation.x = Math.PI / 2.2;
  ferrule.position.set(0, -0.45, 2.75);
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 0.28), mat(0x61381b, { roughness: 0.78 }));
  block.position.set(0, -0.40, 2.96);
  const bristlesMain = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.16, 0.72), mat(0xd4ad52, { roughness: 0.90 }));
  bristlesMain.position.set(0, -0.35, 3.36);
  for (let i = -4; i <= 4; i++) {
    const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.21, 0.70), mat(i % 2 === 0 ? 0xb58d38 : 0xe3be64));
    tuft.position.set(i * 0.105, -0.34, 3.38);
    broomWeapon.add(tuft);
  }
  broomWeapon.add(broomStick, ferrule, block, bristlesMain);

  const caciqueWeapon = new THREE.Group();
  const fbBottle = new THREE.Group();
  const bottleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 1.15, 20),
    mat(0x4cb86a, { emissive: 0x227738, emissiveIntensity: 0.75, roughness: 0.14, transparent: true, opacity: 0.90 })
  );
  bottleBody.position.set(0, -0.65, 0.5);
  bottleBody.rotation.x = Math.PI / 3;
  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.48, 16), mat(0x9ff2b4, { roughness: 0.18 }));
  bottleNeck.position.set(0, -0.35, 1.05);
  bottleNeck.rotation.x = Math.PI / 3;
  fbBottle.add(bottleBody, bottleNeck);
  caciqueWeapon.add(fbBottle);
  propLib.spawn('bottle_green', { height: 2.05, rotX: Math.PI / 3.2, x: 0, y: -1.05, z: 0.42 }).then((m) => {
    if (m) { fbBottle.visible = false; caciqueWeapon.add(m); }
  });
  caciqueWeapon.visible = false;

  const axeWeapon = new THREE.Group();
  const axeCan = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.96, 20), getPaintedMetalMaterial('#1b1b24', 0.22, 0.85));
  axeCan.position.set(0, -0.65, 0.55);
  axeCan.rotation.x = Math.PI / 2;
  const axeStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.196, 0.26, 20), mat(0xf5a623, { emissive: 0xff6200, emissiveIntensity: 0.95 }));
  axeStripe.position.set(0, -0.65, 0.55);
  axeStripe.rotation.x = Math.PI / 2;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.18, 14), mat(0x2e2e36));
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, -0.65, 1.05);
  const lighter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.16), metal);
  lighter.position.set(0.18, -0.82, 1.18);
  const flameCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 1.65, 16),
    mat(0xff5e1a, { emissive: 0xff3d00, emissiveIntensity: 2.4, transparent: true, opacity: 0.84 })
  );
  flameCone.rotation.x = Math.PI / 2;
  flameCone.position.set(0, -0.65, 1.9);
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.19, 1.05, 14),
    mat(0xffe066, { emissive: 0xffd000, emissiveIntensity: 2.9, transparent: true, opacity: 0.94 })
  );
  flameInner.rotation.x = Math.PI / 2;
  flameInner.position.set(0, -0.65, 1.62);
  axeWeapon.add(axeCan, axeStripe, nozzle, lighter, flameCone, flameInner);
  axeWeapon.visible = false;

  return { broomWeapon, caciqueWeapon, axeWeapon, flameCone };
}

// ============================================================================
// FAKE JIMMY · BOSS ESCULPIDO DE ALTA DEFINICIÓN (ESTILO WOW RAID BOSS)
// ============================================================================
export function createFakeJimmyMesh() {
  const root = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.95, 2.42, 48),
    new THREE.MeshBasicMaterial({ color: 0xff453a, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const { broomWeapon, caciqueWeapon, axeWeapon, flameCone } = createJimmyPhaseWeapons();

  const custom = modelRegistry.instantiate('fake_jimmy');
  if (custom) {
    bodyPivot.add(custom);
    const weaponMount = new THREE.Group();
    weaponMount.position.set(-1.15, 2.55, 0.35);
    weaponMount.add(broomWeapon, caciqueWeapon, axeWeapon);
    enableShadows(weaponMount);
    bodyPivot.add(weaponMount);
    root.userData = {
      bodyPivot,
      customModel: custom,
      rightArm: weaponMount,
      ring,
      phaseWeapons: { 1: broomWeapon, 2: caciqueWeapon, 3: axeWeapon },
      flameCone
    };
    return root;
  }

  const skinMat = getPaintedSkinMaterial('#e5b396');
  const shirtMat = getJimmyShirtMaterial();
  const shirtSolid = mat(0x201e28, { roughness: 0.80, metalness: 0.05 });
  const cargoMat = getCargoFabricMaterial('#323744');
  const bootMat = getPaintedLeatherMaterial('#19171e');
  const silverMat = getPaintedMetalMaterial('#d4deea', 0.20, 0.92);
  const leatherMat = getPaintedLeatherMaterial('#2c1b15');
  const hairMat = mat(0x191312, { roughness: 0.88 });

  // ---- PIERNAS CARGO ESCULPIDAS + BOLSILLOS + BOTAS CON SUELA GRUESA ----
  const buildLeg = (side) => {
    const lg = new THREE.Group();
    lg.position.set(side * 0.47, 1.48, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.86, 12, 22), cargoMat);
    leg.position.y = -0.58;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), cargoMat);
    knee.scale.set(1.02, 0.65, 1.08);
    knee.position.set(0, -0.66, 0.08);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.36), cargoMat);
    pocket.position.set(side * 0.31, -0.50, 0.02);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), silverMat);
    buckle.position.set(side * 0.43, -0.44, 0.14);
    const ankleCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.22, 18), bootMat);
    ankleCuff.position.set(0, -1.14, 0.02);
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.46, 12, 18), bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1.05, 1.0, 0.72);
    boot.position.set(0, -1.30, 0.18);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.96), mat(0x282832, { roughness: 0.75 }));
    sole.position.set(0, -1.43, 0.16);
    lg.add(leg, knee, pocket, buckle, ankleCuff, boot, sole);
    return lg;
  };
  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  bodyPivot.add(legL, legR);

  // ---- TORSO MUSCULOSO ROBUSTO (LATHEGEOMETRY 32 SEGMENTOS) ----
  const torsoProfile = [
    new THREE.Vector2(0.01, 1.38),
    new THREE.Vector2(0.76, 1.44),
    new THREE.Vector2(0.95, 1.72),
    new THREE.Vector2(1.00, 2.02),
    new THREE.Vector2(0.96, 2.40),
    new THREE.Vector2(1.02, 2.76),
    new THREE.Vector2(0.90, 3.04),
    new THREE.Vector2(0.46, 3.16),
    new THREE.Vector2(0.01, 3.18)
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 32), shirtSolid);
  torso.scale.set(1.05, 1.0, 0.76);
  bodyPivot.add(torso);

  // Estampado "SOILED" curvo envuelto suavemente sobre el pecho frontal (+Z)
  const chestArc = new THREE.CylinderGeometry(0.98, 0.99, 1.24, 24, 4, true, -Math.PI * 0.28, Math.PI * 0.56);
  const chestDecal = new THREE.Mesh(
    chestArc,
    new THREE.MeshBasicMaterial({ map: shirtMat.map, transparent: true, side: THREE.FrontSide })
  );
  chestDecal.scale.set(1.05, 1.0, 0.79);
  chestDecal.position.set(0, 2.44, 0.02);
  bodyPivot.add(chestDecal);

  // Mangas anchas de camiseta metal
  for (const s of [-1, 1]) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.39, 0.74, 20), shirtSolid);
    sleeve.position.set(s * 1.12, 2.72, 0);
    sleeve.rotation.z = s * 0.34;
    bodyPivot.add(sleeve);
  }

  // ---- COLLAR DE CADENA CON PÚAS PLATEADAS ----
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.060, 14, 32), silverMat);
  chain.rotation.x = Math.PI / 2 + 0.32;
  chain.position.set(0, 3.12, 0.16);
  bodyPivot.add(chain);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.21, 10), silverMat);
    sp.position.set(Math.sin(a) * 0.52, 3.10 + Math.cos(a) * -0.14, 0.16 + Math.cos(a) * 0.50);
    sp.rotation.set(Math.PI / 2, 0, -a);
    bodyPivot.add(sp);
  }

  // ---- CABEZA ESCULPIDA (32x24) + TATUAJE + MULLET COLOCHO DENSO ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 3.68, 0.08);
  bodyPivot.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.40, 20), skinMat);
  neck.position.set(0, -0.36, -0.02);
  const neckTat = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.024, 10, 24, Math.PI * 0.85), mat(0x2d2930));
  neckTat.rotation.set(Math.PI / 2, 0, Math.PI * 0.08);
  neckTat.position.set(0, -0.30, 0.02);
  headGroup.add(neck, neckTat);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 32, 24), skinMat);
  head.scale.set(1.06, 1.02, 0.98);
  headGroup.add(head);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.40, 22, 16), skinMat);
  jaw.scale.set(1.18, 0.66, 0.94);
  jaw.position.set(0, -0.26, 0.12);
  headGroup.add(jaw);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), skinMat);
  nose.scale.set(1.0, 0.9, 1.28);
  nose.position.set(0, -0.03, 0.50);
  headGroup.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), skinMat);
    ear.scale.set(0.55, 1.0, 0.92);
    ear.position.set(s * 0.53, -0.02, -0.04);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 8, 16), silverMat);
    hoop.position.set(s * 0.57, -0.10, -0.02);
    headGroup.add(ear, hoop);

    // Ojo multicapa (esclerótica + iris fuego + pupila + ceja gruesa furiosa)
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), mat(0xfff4ea));
    sclera.scale.set(1.2, 0.72, 0.65);
    sclera.position.set(s * 0.19, 0.06, 0.44);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mat(0xff8c1a, { emissive: 0xff5500, emissiveIntensity: 1.9 }));
    iris.position.set(s * 0.19, 0.06, 0.478);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat(0x0c0606));
    pupil.position.set(s * 0.19, 0.06, 0.505);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.20, 6, 10), hairMat);
    brow.position.set(s * 0.19, 0.155, 0.47);
    brow.rotation.z = Math.PI / 2 + s * 0.30;
    headGroup.add(sclera, iris, pupil, brow);
  }

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.05), mat(0x633329));
  mouth.position.set(0, -0.19, 0.46);
  headGroup.add(mouth);

  // Mullet colocho denso (38 rizos suaves superpuestos + púas plateadas)
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.54, 24, 18), hairMat);
  hairTop.position.set(0, 0.16, -0.06);
  headGroup.add(hairTop);

  // Corona y frente con púas metálicas
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rad = i % 2 === 0 ? 0.38 : 0.24;
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hairMat);
    curl.position.set(Math.sin(a) * rad, 0.50 + (i % 3) * 0.05, Math.cos(a) * rad - 0.06);
    headGroup.add(curl);
    if (i % 3 === 0) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.18, 8), silverMat);
      spike.position.set(Math.sin(a) * rad, 0.67 + (i % 2) * 0.05, Math.cos(a) * rad - 0.04);
      spike.rotation.z = -Math.sin(a) * 0.28;
      spike.rotation.x = Math.cos(a) * 0.28;
      headGroup.add(spike);
    }
  }
  // Cascada trasera del mullet colocho (24 rizos)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), hairMat);
      const x = (col - 2.5) * 0.20 + (row % 2 === 0 ? 0.04 : -0.04);
      const y = 0.12 - row * 0.24;
      const z = -0.44 - row * 0.045 - Math.abs(col - 2.5) * -0.03;
      curl.position.set(x, y, z);
      headGroup.add(curl);
    }
  }

  // ---- BRAZOS MUSCULOSOS + MUÑEQUERAS DE CUERO CON PÚAS ----
  const buildJimmyArm = (side) => {
    const ag = new THREE.Group();
    ag.position.set(side * 1.18, 2.75, 0.08);
    const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.52, 12, 18), skinMat);
    bicep.position.y = -0.28;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.50, 12, 18), skinMat);
    forearm.position.y = -0.78;
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), skinMat);
    fist.position.y = -1.16;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.265, 0.24, 20), leatherMat);
    cuff.position.y = -0.90;
    ag.add(bicep, forearm, fist, cuff);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 8), silverMat);
      st.position.set(Math.cos(a) * 0.285, -0.90, Math.sin(a) * 0.285);
      st.rotation.z = -Math.PI / 2;
      st.rotation.y = -a;
      ag.add(st);
    }
    const ringFinger = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.022, 8, 16), silverMat);
    ringFinger.position.set(side * 0.08, -1.18, 0.18);
    ag.add(ringFinger);
    return ag;
  };
  const rightArm = buildJimmyArm(1);
  rightArm.add(broomWeapon, caciqueWeapon, axeWeapon);
  const leftArm = buildJimmyArm(-1);
  bodyPivot.add(rightArm, leftArm);

  // Halo de brasas sutil bajo los pies de Fake Jimmy para reforzar su presencia de Boss
  const bossInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.58, 1.82, 48),
    new THREE.MeshBasicMaterial({ color: 0xff8b24, side: THREE.DoubleSide, transparent: true, opacity: 0.48 })
  );
  bossInnerRing.rotation.x = -Math.PI / 2;
  bossInnerRing.position.y = 0.06;
  root.add(bossInnerRing);

  enableShadows(bodyPivot);

  root.userData = {
    bodyPivot,
    rightArm,
    leftArm,
    legL,
    legR,
    ring,
    bossInnerRing,
    phaseWeapons: { 1: broomWeapon, 2: caciqueWeapon, 3: axeWeapon },
    flameCone,
    rig: null,
    disposed: false
  };

  return root;
}

// ============================================================================
// ENEMIGOS DE ALTA DEFINICIÓN (6 PATAS ARTICULADAS, QUITINA, ALAS, VÓRTICE)
// ============================================================================
export function createEnemyMesh(enemyType) {
  if (enemyType === 'jimmy') return createFakeJimmyMesh();

  const root = new THREE.Group();
  const keyMap = {
    roach: 'enemy_roach',
    king_roach: 'enemy_roach',
    ant: 'enemy_ant',
    moth: 'enemy_moth',
    rag: 'enemy_rag',
    blender: 'miniboss_blender'
  };

  const radiusMap = { roach: 1.0, king_roach: 1.75, ant: 0.72, moth: 0.9, rag: 1.15, blender: 1.65 };
  const isMini = enemyType === 'blender' || enemyType === 'king_roach';
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radiusMap[enemyType] * 0.85, radiusMap[enemyType] * 1.05, 32),
    new THREE.MeshBasicMaterial({
      color: isMini ? 0xff9d2e : 0xd94545,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isMini ? 0.78 : 0.60
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const custom = modelRegistry.instantiate(keyMap[enemyType]);
  if (custom) {
    bodyPivot.add(custom);
    root.userData = { bodyPivot, customModel: custom, ring };
    return root;
  }

  const insectLegs = [];
  const antennae = [];
  const elytra = [];

  if (enemyType === 'roach' || enemyType === 'king_roach') {
    const sc = enemyType === 'king_roach' ? 1.68 : 1.0;
    const chitin = getPaintedChitinMaterial(enemyType === 'king_roach' ? '#703c12' : '#562b16');
    const darkChitin = getPaintedChitinMaterial('#2b140a');

    // Caparazón segmentado en 3 partes orgánicas + élitros brillantes articulados
    const abd = new THREE.Mesh(new THREE.SphereGeometry(0.68 * sc, 24, 18), chitin);
    abd.scale.set(0.96, 0.56, 1.44);
    abd.position.set(0, 0.50 * sc, -0.08 * sc);
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.46 * sc, 20, 14), darkChitin);
    thorax.scale.set(1.06, 0.64, 0.85);
    thorax.position.set(0, 0.52 * sc, 0.62 * sc);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.30 * sc, 18, 14), darkChitin);
    head.position.set(0, 0.44 * sc, 0.96 * sc);

    for (const s of [-1, 1]) {
      const ew = new THREE.Mesh(new THREE.SphereGeometry(0.42 * sc, 16, 12), chitin);
      ew.scale.set(0.72, 0.22, 1.85);
      ew.position.set(s * 0.24 * sc, 0.72 * sc, -0.10 * sc);
      ew.rotation.y = s * -0.08;
      bodyPivot.add(ew);
      elytra.push({ mesh: ew, side: s, baseY: s * -0.08 });
    }

    // 6 patas articuladas para animación de correteo
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const lg = new THREE.Group();
        lg.position.set(side * 0.45 * sc, 0.34 * sc, (0.42 - i * 0.42) * sc);
        const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.048 * sc, 0.52 * sc, 6, 8), darkChitin);
        legMesh.rotation.z = side * -1.05;
        legMesh.position.set(side * 0.25 * sc, -0.08 * sc, 0);
        lg.add(legMesh);
        bodyPivot.add(lg);
        insectLegs.push({ group: lg, phase: i * 1.4 + (side > 0 ? Math.PI : 0) });
      }
    }

    const eyeMat = mat(enemyType === 'king_roach' ? 0xffbf2e : 0xff3838, { emissive: 0xff2222, emissiveIntensity: 1.9 });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085 * sc, 12, 10), eyeMat);
      eye.position.set(s * 0.14 * sc, 0.54 * sc, 1.16 * sc);
      const aCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.10 * sc, 0.56 * sc, 1.14 * sc),
        new THREE.Vector3(s * 0.28 * sc, 0.78 * sc, 1.48 * sc),
        new THREE.Vector3(s * 0.42 * sc, 0.72 * sc, 1.88 * sc)
      ]);
      const ant = new THREE.Mesh(createTaperedTailGeometry(aCurve, 14, 6, 0.028 * sc, 0.006 * sc), darkChitin);
      bodyPivot.add(eye, ant);
      antennae.push({ mesh: ant, phase: s * 0.8 });
    }

    if (enemyType === 'king_roach') {
      const gold = getPaintedMetalMaterial('#ffd152', 0.22, 0.90);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.38, 0.42, 12), gold);
      crown.position.set(0, 1.12 * sc, 0.32 * sc);
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mat(0xff2e4c, { emissive: 0xff1e3a, emissiveIntensity: 1.8 }));
      jewel.position.set(0, 1.12 * sc, 0.78 * sc);
      bodyPivot.add(crown, jewel);
    }
    bodyPivot.add(abd, thorax, head);
  } else if (enemyType === 'ant') {
    const antMat = getPaintedChitinMaterial('#8c1b1b');
    const darkAnt = getPaintedChitinMaterial('#420b0b');
    const abd = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 16), antMat);
    abd.scale.set(0.95, 0.9, 1.2);
    abd.position.set(0, 0.40, -0.45);
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), darkAnt);
    mid.position.set(0, 0.38, 0.04);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), darkAnt);
    hd.position.set(0, 0.42, 0.46);
    for (const s of [-1, 1]) {
      const mand = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 8), mat(0x260808));
      mand.rotation.x = Math.PI / 2;
      mand.rotation.z = s * 0.32;
      mand.position.set(s * 0.14, 0.34, 0.74);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0xffa726, { emissive: 0xff6f00, emissiveIntensity: 1.8 }));
      eye.position.set(s * 0.16, 0.48, 0.64);
      bodyPivot.add(mand, eye);
      for (let i = 0; i < 3; i++) {
        const lg = new THREE.Group();
        lg.position.set(s * 0.22, 0.28, 0.22 - i * 0.28);
        const lm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.36, 5, 8), darkAnt);
        lm.rotation.z = s * -1.0;
        lm.position.set(s * 0.17, -0.06, 0);
        lg.add(lm);
        bodyPivot.add(lg);
        insectLegs.push({ group: lg, phase: i * 1.5 + (s > 0 ? Math.PI : 0) });
      }
    }
    bodyPivot.add(abd, mid, hd);
  } else if (enemyType === 'moth') {
    const mothBodyMat = getPaintedFurMaterial('#6b5a4a', '#362c24', '#a89682');
    const wingMat = getPaintedFabricMaterial('#dfd2bc', '#9c6e42', true);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.56, 10, 18), mothBodyMat);
    body.position.y = 1.18;
    const eyeMat = mat(0xffcc52, { emissive: 0xff9900, emissiveIntensity: 1.8 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), eyeMat);
    eL.position.set(-0.10, 1.44, 0.18);
    const eR = eL.clone();
    eR.position.x = 0.10;
    const wingGeo = new THREE.SphereGeometry(0.68, 18, 12);
    wingGeo.scale(1.15, 0.08, 0.72);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.72, 1.28, 0);
    const wingR = wingL.clone();
    wingR.position.x = 0.72;
    bodyPivot.add(body, eL, eR, wingL, wingR);
    root.userData.wingL = wingL;
    root.userData.wingR = wingR;
  } else if (enemyType === 'rag') {
    const ragMat = getPaintedFabricMaterial('#3f6b4a', '#9ee862', true);
    const cloak = new THREE.Mesh(createDrapedCapeGeometry(0.26, 0.85, 1.85, 24, 8, Math.PI * 2), ragMat);
    cloak.position.y = 1.05;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.05, 10, 28),
      mat(0x88f542, { emissive: 0x62d926, emissiveIntensity: 1.8, transparent: true, opacity: 0.75 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.35;
    const eyeMat = mat(0xc2ff59, { emissive: 0x99ff22, emissiveIntensity: 2.3 });
    const eL = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), eyeMat);
    eL.position.set(-0.22, 1.48, 0.38);
    const eR = eL.clone();
    eR.position.x = 0.22;
    bodyPivot.add(cloak, halo, eL, eR);
  } else if (enemyType === 'blender') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 0.94, 24),
      getPaintedMetalMaterial('#b82e2e', 0.32, 0.72)
    );
    base.position.y = 0.47;
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), getPaintedMetalMaterial('#d4deea', 0.22, 0.9));
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0, 0.34, 1.06);
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.96, 0.74, 1.70, 24),
      mat(0xa8ece4, { transparent: true, opacity: 0.48, roughness: 0.08, metalness: 0.15 })
    );
    jar.position.y = 1.76;
    const vortex = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 1.25, 20),
      mat(0xff6b35, { emissive: 0xff3b00, emissiveIntensity: 1.4, transparent: true, opacity: 0.75 })
    );
    vortex.rotation.x = Math.PI;
    vortex.position.y = 1.65;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.02, 0.24, 24), getPaintedMetalMaterial('#22222c', 0.3, 0.7));
    lid.position.y = 2.68;
    const bladeMat = getPaintedMetalMaterial('#e8f0fa', 0.15, 0.95);
    const blades = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 0.24), bladeMat);
    blades.position.y = 1.28;
    const blades2 = blades.clone();
    blades2.rotation.y = Math.PI / 2;
    const bladeGroup = new THREE.Group();
    bladeGroup.add(blades, blades2);
    const eyeMat = mat(0xffbe2e, { emissive: 0xff8400, emissiveIntensity: 2.3 });
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.12), eyeMat);
    e1.position.set(-0.34, 0.62, 1.02);
    const e2 = e1.clone();
    e2.position.x = 0.34;
    bodyPivot.add(base, dial, jar, vortex, lid, bladeGroup, e1, e2);
    root.userData.bladeGroup = bladeGroup;
  }

  enableShadows(bodyPivot);
  root.userData = { ...root.userData, bodyPivot, ring, insectLegs, antennae, elytra, rig: null, disposed: false };

  // Usar SOLO los GLB 3D animados/proporcionales (cucarachas y hormigas mantienen su versión HD de 6 patas animadas!)
  if (enemyType === 'moth') {
    propLib.spawnRigged('enemy_wasp', { maxDim: 1.55 }).then((rig) => {
      if (!rig || root.userData.disposed) return;
      bodyPivot.children.forEach((c) => { c.visible = false; });
      rig.wrapper.position.y = 0.65;
      rig.cloned.traverse((o) => {
        if (!o.isMesh || !o.material?.color) return;
        const mn = (o.material.name || '').toLowerCase();
        if (mn.includes('yellow')) o.material.color.setHex(0xd4b6f0);
        if (mn.includes('orange')) o.material.color.setHex(0x88e862);
      });
      bodyPivot.add(rig.wrapper);
      root.userData.wingL = null;
      root.userData.wingR = null;
      root.userData.rig = {
        mixer: rig.mixer,
        actions: rig.actions,
        current: 'idle',
        attackAnim: 'attack_1h'
      };
    });
  } else if (enemyType === 'rag') {
    propLib.spawnRigged('enemy_ghost', { maxDim: 1.75 }).then((rig) => {
      if (!rig || root.userData.disposed) return;
      bodyPivot.children.forEach((c) => { c.visible = false; });
      rig.wrapper.position.y = 0.25;
      rig.cloned.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mn = (o.material.name || '').toLowerCase();
        if (mn.includes('main') && o.material.color) {
          o.material.color.setHex(0x5da87a);
          if (o.material.emissive) {
            o.material.emissive.setHex(0x2d7a4a);
            o.material.emissiveIntensity = 0.45;
          }
        }
      });
      bodyPivot.add(rig.wrapper);
      root.userData.rig = {
        mixer: rig.mixer,
        actions: rig.actions,
        current: 'idle',
        attackAnim: 'attack_1h'
      };
    });
  } else if (enemyType === 'blender') {
    propLib.spawn('enemy_blender', { height: 2.75 }).then((m) => {
      if (!m || root.userData.disposed) return;
      bodyPivot.children.forEach((c) => { c.visible = false; });
      bodyPivot.add(m);

      // Cuchillas arcanas girando alrededor de la licuadora poseída
      const bladeGroup = new THREE.Group();
      const bMat = mat(0x7beeff, { emissive: 0x00d9ff, emissiveIntensity: 1.8, transparent: true, opacity: 0.88 });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.24), bMat);
      b1.position.y = 1.42;
      const b2 = b1.clone();
      b2.rotation.y = Math.PI / 2;
      const coreGlow = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.06, 10, 28),
        mat(0xff6b35, { emissive: 0xff3b00, emissiveIntensity: 2.0 })
      );
      coreGlow.rotation.x = Math.PI / 2;
      coreGlow.position.y = 1.25;
      bladeGroup.add(b1, b2, coreGlow);
      bodyPivot.add(bladeGroup);
      root.userData.bladeGroup = bladeGroup;
    });
  }

  return root;
}

// ============================================================================
// EL BOLLO DE PAN SAGRADO (OBJETIVO FINAL DE LA GUILD)
// ============================================================================
export function createBolloDePanMesh() {
  const g = new THREE.Group();

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.9, 1.2, 24),
    mat(0x4a3b38, { roughness: 0.72 })
  );
  pedestal.position.y = 0.6;
  g.add(pedestal);

  propLib.spawn('plate', { height: 0.28, y: 1.2, scale: 2.3 }).then((m) => { if (m) g.add(m); });
  propLib.spawn('candle_triple', { height: 1.15, x: -1.7, z: -1.5 }).then((m) => { if (m) g.add(m); });
  propLib.spawn('candle_triple', { height: 1.15, x: -1.7, z: 1.5 }).then((m) => { if (m) g.add(m); });

  const custom = modelRegistry.instantiate('bollo_pan');
  const loafGroup = new THREE.Group();
  loafGroup.position.y = 2.15;

  if (custom) {
    loafGroup.add(custom);
  } else {
    const breadMat = mat(0xd8933c, { emissive: 0x6e3a08, emissiveIntensity: 0.55, roughness: 0.58 });
    const crustMat = mat(0xf6d48b, { emissive: 0xc98926, emissiveIntensity: 0.75, roughness: 0.45 });

    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.92, 28, 22), breadMat);
    loaf.scale.set(1.45, 0.78, 0.95);
    loafGroup.add(loaf);

    for (let i = -1; i <= 1; i++) {
      const score = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.95), crustMat);
      score.position.set(i * 0.48, 0.62, 0);
      score.rotation.y = 0.35;
      loafGroup.add(score);
    }
  }

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.06, 14, 42),
    new THREE.MeshBasicMaterial({ color: 0xffd56b, transparent: true, opacity: 0.9 })
  );
  halo.rotation.x = Math.PI / 2;
  loafGroup.add(halo);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.35, 14, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffdf7a, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
  );
  beam.position.y = 7.5;
  g.add(beam);

  const light = new THREE.PointLight(0xffcb57, 16, 24, 1.3);
  light.position.y = 3.2;
  g.add(light);

  g.add(loafGroup);
  g.userData.loafGroup = loafGroup;
  g.userData.halo = halo;
  return enableShadows(g);
}
