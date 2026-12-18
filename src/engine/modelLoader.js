// ============================================================================
// CARGADOR AUTOMÁTICO DE MODELOS .GLB Y .FBX (CON FALLBACK A PROCEDURALES)
// Permite soltar fake_jimmy.fbx / .glb y rat_base.fbx / .glb en public/models/
// ============================================================================

import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const MODEL_CANDIDATES = {
  rat_base: ['./models/rat_base.glb', './models/rat_base.fbx'],
  fake_jimmy: ['./models/fake_jimmy.glb', './models/fake_jimmy.fbx'],
  enemy_roach: ['./models/enemy_roach.glb', './models/enemy_roach.fbx'],
  enemy_ant: ['./models/enemy_ant.glb', './models/enemy_ant.fbx'],
  enemy_moth: ['./models/enemy_moth.glb', './models/enemy_moth.fbx'],
  enemy_rag: ['./models/enemy_rag.glb', './models/enemy_rag.fbx'],
  miniboss_blender: ['./models/miniboss_blender.glb', './models/miniboss_blender.fbx'],
  bollo_pan: ['./models/bollo_pan.glb', './models/bollo_pan.fbx']
};

const TARGET_HEIGHTS = {
  rat_base: 1.45,
  fake_jimmy: 4.3,
  enemy_roach: 1.35,
  enemy_ant: 1.05,
  enemy_moth: 1.5,
  enemy_rag: 1.9,
  miniboss_blender: 2.9,
  bollo_pan: 1.5
};

function fixMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      // FBX exportados desde herramientas IA a veces traen roughness=0 o shininess raro
      if (m.isMeshPhongMaterial && m.shininess > 60) m.shininess = 28;
    }
  });
}

class ModelRegistry {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.fbxLoader = new FBXLoader();
    this.cache = new Map();
    this.loadedList = [];
  }

  async preloadAvailable() {
    const keysToTry = new Set(['rat_base', 'fake_jimmy']);
    try {
      const mRes = await fetch('./models/manifest.json');
      const ct = mRes.headers.get('content-type') || '';
      if (mRes.ok && ct.includes('application/json')) {
        const data = await mRes.json();
        for (const k of data.models || []) {
          if (MODEL_CANDIDATES[k]) keysToTry.add(k);
        }
      }
    } catch {}

    await Promise.all(Array.from(keysToTry).map((key) => this.tryLoadAny(key)));
    return this.loadedList;
  }

  async tryLoadAny(key) {
    const urls = MODEL_CANDIDATES[key] || [];
    for (const url of urls) {
      const loaded = await this.tryLoad(key, url);
      if (loaded) return loaded;
    }
    this.cache.set(key, null);
    return null;
  }

  async tryLoad(key, url) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || ct.includes('text/html')) return null;

      let sceneObj = null;
      let animations = [];
      if (url.toLowerCase().endsWith('.fbx')) {
        const fbx = await this.fbxLoader.loadAsync(url);
        sceneObj = fbx;
        animations = fbx.animations || [];
      } else {
        const gltf = await this.gltfLoader.loadAsync(url);
        sceneObj = gltf.scene;
        animations = gltf.animations || [];
      }

      fixMaterials(sceneObj);

      // Normalizar escala y centrar X/Z con pies en Y = 0
      sceneObj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(sceneObj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const targetH = TARGET_HEIGHTS[key] || 1.6;
      const scale = size.y > 0.001 ? targetH / size.y : 1;

      this.cache.set(key, {
        scene: sceneObj,
        animations,
        scale,
        offsetX: -center.x * scale,
        offsetY: -box.min.y * scale,
        offsetZ: -center.z * scale,
        url
      });
      this.loadedList.push(`${key} (${url.split('/').pop()})`);
      console.info(`[ModelRegistry] Modelo personalizado cargado: ${key} -> ${url}`);
      return this.cache.get(key);
    } catch (err) {
      console.warn(`[ModelRegistry] No se pudo cargar ${url}:`, err);
      return null;
    }
  }

  has(key) {
    return Boolean(this.cache.get(key));
  }

  instantiate(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const wrapper = new THREE.Group();
    const cloned = SkeletonUtils.clone(entry.scene);
    cloned.scale.setScalar(entry.scale);
    cloned.position.set(entry.offsetX, entry.offsetY, entry.offsetZ);
    wrapper.add(cloned);

    let mixer = null;
    const actions = {};
    if (entry.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned);
      const findClip = (terms) => entry.animations.find((c) => {
        const n = c.name.toLowerCase();
        return terms.some((t) => n.includes(t));
      });
      const idleClip = findClip(['idle', 'stand', 'breath', 'mixamo']) || entry.animations[0];
      const runClip = findClip(['run', 'walk', 'move']);
      const attackClip = findClip(['attack', 'slash', 'swing', 'punch', 'hit']);
      const castClip = findClip(['cast', 'spell', 'magic', 'roar']);
      const deathClip = findClip(['death', 'die', 'down', 'fall']);

      if (idleClip) actions.idle = mixer.clipAction(idleClip);
      if (runClip) actions.run = mixer.clipAction(runClip);
      if (attackClip) actions.attack = mixer.clipAction(attackClip);
      if (castClip) actions.cast = mixer.clipAction(castClip);
      if (deathClip) actions.death = mixer.clipAction(deathClip);
      if (actions.idle) actions.idle.play();
    }

    // Buscar hueso de mano derecha si el modelo viene riggeado (Mixamo / Blender)
    let rightHandBone = null;
    cloned.traverse((o) => {
      if (o.isBone && /right.*hand|hand.*r$/i.test(o.name)) {
        rightHandBone = o;
      }
    });

    wrapper.userData.customGltf = true;
    wrapper.userData.mixer = mixer;
    wrapper.userData.actions = actions;
    wrapper.userData.currentAction = 'idle';
    wrapper.userData.rightHandBone = rightHandBone;
    return wrapper;
  }
}

export const modelRegistry = new ModelRegistry();
