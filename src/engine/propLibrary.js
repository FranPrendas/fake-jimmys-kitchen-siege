// ============================================================================
// LIBRERÍA DE RECURSOS CC0 (POLY HAVEN 1K PBR + KAYKIT DUNGEON/RESTAURANT/RPG)
// Todos los archivos viven localmente en public/models/kaykit/ y public/textures/
// ============================================================================

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const PROP_PATHS = {
  // ---- KayKit Dungeon Remastered ----
  torch_lit: './models/kaykit/dungeon/Assets/gltf/torch_lit.gltf.glb',
  torch_mounted: './models/kaykit/dungeon/Assets/gltf/torch_mounted.gltf.glb',
  candle_lit: './models/kaykit/dungeon/Assets/gltf/candle_lit.gltf.glb',
  candle_triple: './models/kaykit/dungeon/Assets/gltf/candle_triple.gltf.glb',
  chest: './models/kaykit/dungeon/Assets/gltf/chest.glb',
  chest_gold: './models/kaykit/dungeon/Assets/gltf/chest_gold.glb',
  barrel_large: './models/kaykit/dungeon/Assets/gltf/barrel_large_decorated.gltf.glb',
  barrel_stack: './models/kaykit/dungeon/Assets/gltf/barrel_small_stack.gltf.glb',
  keg: './models/kaykit/dungeon/Assets/gltf/keg_decorated.gltf.glb',
  crates_stacked: './models/kaykit/dungeon/Assets/gltf/crates_stacked.gltf.glb',
  banner_red: './models/kaykit/dungeon/Assets/gltf/banner_red.gltf.glb',
  banner_blue: './models/kaykit/dungeon/Assets/gltf/banner_blue.gltf.glb',
  banner_green: './models/kaykit/dungeon/Assets/gltf/banner_green.gltf.glb',
  pillar_decorated: './models/kaykit/dungeon/Assets/gltf/pillar_decorated.gltf.glb',
  table_long: './models/kaykit/dungeon/Assets/gltf/table_long_decorated_A.gltf.glb',
  bottle_green: './models/kaykit/dungeon/Assets/gltf/bottle_A_labeled_green.gltf.glb',
  bottle_brown: './models/kaykit/dungeon/Assets/gltf/bottle_A_labeled_brown.gltf.glb',
  rubble_large: './models/kaykit/dungeon/Assets/gltf/rubble_large.gltf.glb',
  plate_food: './models/kaykit/dungeon/Assets/gltf/plate_food_A.gltf.glb',
  plate: './models/kaykit/dungeon/Assets/gltf/plate.gltf.glb',
  coin_stack: './models/kaykit/dungeon/Assets/gltf/coin_stack_large.gltf.glb',
  wall_gated: './models/kaykit/dungeon/Assets/gltf/wall_gated.gltf.glb',
  wall_arched: './models/kaykit/dungeon/Assets/gltf/wall_arched.gltf.glb',
  wall_archedwindow_gated: './models/kaykit/dungeon/Assets/gltf/wall_archedwindow_gated.gltf.glb',
  sword_shield_gold: './models/kaykit/dungeon/Assets/gltf/sword_shield_gold.gltf.glb',

  // ---- KayKit Restaurant Bits (Cocina Gigante!) ----
  fridge_deco: './models/kaykit/restaurant/Assets/gltf/fridge_A_decorated.gltf',
  stove_multi: './models/kaykit/restaurant/Assets/gltf/stove_multi_decorated.gltf',
  oven: './models/kaykit/restaurant/Assets/gltf/oven.gltf',
  extractorhood: './models/kaykit/restaurant/Assets/gltf/extractorhood.gltf',
  counter_sink: './models/kaykit/restaurant/Assets/gltf/kitchencounter_sink_backsplash.gltf',
  counter_a: './models/kaykit/restaurant/Assets/gltf/kitchencounter_straight_A_decorated.gltf',
  counter_b: './models/kaykit/restaurant/Assets/gltf/kitchencounter_straight_B_backsplash.gltf',
  shelf_paper: './models/kaykit/restaurant/Assets/gltf/shelf_papertowel_decorated.gltf',
  pot_large: './models/kaykit/restaurant/Assets/gltf/pot_large.gltf',
  pot_stew_a: './models/kaykit/restaurant/Assets/gltf/pot_A_stew.gltf',
  pot_stew_b: './models/kaykit/restaurant/Assets/gltf/pot_B_stew.gltf',
  pan_a: './models/kaykit/restaurant/Assets/gltf/pan_A.gltf',
  knife: './models/kaykit/restaurant/Assets/gltf/knife.gltf',
  cuttingboard: './models/kaykit/restaurant/Assets/gltf/cuttingboard.gltf',
  dishrack: './models/kaykit/restaurant/Assets/gltf/dishrack_plates.gltf',
  crate_buns: './models/kaykit/restaurant/Assets/gltf/crate_buns.gltf',
  crate_cheese: './models/kaykit/restaurant/Assets/gltf/crate_cheese.gltf',
  crate_tomatoes: './models/kaykit/restaurant/Assets/gltf/crate_tomatoes.gltf',
  crate_potatoes: './models/kaykit/restaurant/Assets/gltf/crate_potatoes.gltf',
  jar_large: './models/kaykit/restaurant/Assets/gltf/jar_A_large.gltf',
  jar_b: './models/kaykit/restaurant/Assets/gltf/jar_B_large.gltf',
  burger: './models/kaykit/restaurant/Assets/gltf/food_burger.gltf',
  bowl_dirty: './models/kaykit/restaurant/Assets/gltf/bowl_dirty.gltf',
  table_round: './models/kaykit/restaurant/Assets/gltf/table_round_A_decorated.gltf',

  // ---- KayKit Halloween Bits (Atmósfera Gótica) ----
  lantern_standing: './models/kaykit/halloween/Assets/gltf/lantern_standing.gltf',
  post_lantern: './models/kaykit/halloween/Assets/gltf/post_lantern.gltf',
  post_skull: './models/kaykit/halloween/Assets/gltf/post_skull.gltf',
  bone_a: './models/kaykit/halloween/Assets/gltf/bone_A.gltf',
  coffin: './models/kaykit/halloween/Assets/gltf/coffin_decorated.gltf',
  plaque_candles: './models/kaykit/halloween/Assets/gltf/plaque_candles.gltf',

  // ---- KayKit Character Pack Adventurers (Armas, Escudos, Grimorios) ----
  shield_badge: './models/kaykit/adventurers/Assets/gltf/shield_badge_color.gltf',
  shield_round: './models/kaykit/adventurers/Assets/gltf/shield_round_color.gltf',
  dagger: './models/kaykit/adventurers/Assets/gltf/dagger.gltf',
  staff: './models/kaykit/adventurers/Assets/gltf/staff.gltf',
  wand: './models/kaykit/adventurers/Assets/gltf/wand.gltf',
  axe_1h: './models/kaykit/adventurers/Assets/gltf/axe_1handed.gltf',
  sword_1h: './models/kaykit/adventurers/Assets/gltf/sword_1handed.gltf',
  spellbook: './models/kaykit/adventurers/Assets/gltf/spellbook_open.gltf',
  mug_full: './models/kaykit/adventurers/Assets/gltf/mug_full.gltf',

  // ---- KayKit Adventurers Personajes Riggeados con 76 Animaciones ----
  char_knight: './models/kaykit/adventurers/Characters/gltf/Knight.glb',
  char_rogue: './models/kaykit/adventurers/Characters/gltf/Rogue_Hooded.glb',
  char_mage: './models/kaykit/adventurers/Characters/gltf/Mage.glb',
  char_barbarian: './models/kaykit/adventurers/Characters/gltf/Barbarian.glb',

  // ---- Poly Pizza (Quaternius CC0 / MilkAndBanana CC0) ----
  rat_quaternius: './models/characters/rat_quaternius.glb',
  enemy_wasp: './models/characters/wasp.glb',
  enemy_ghost: './models/characters/ghost.glb',
  enemy_blender: './models/characters/blender.glb'
};

class PropLibrary {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.texLoader = new THREE.TextureLoader();
    this.modelCache = new Map();
    this.pending = new Map();
  }

  loadPbrMaterial(name, opts = {}) {
    const base = `./textures/${name}`;
    const rx = opts.repeatX ?? 1;
    const ry = opts.repeatY ?? 1;

    const configure = (tex, isColor) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      tex.anisotropy = 4;
      if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const map = configure(this.texLoader.load(`${base}/color.jpg`), true);
    const normalMap = configure(this.texLoader.load(`${base}/normal.jpg`), false);
    const roughnessMap = configure(this.texLoader.load(`${base}/roughness.jpg`), false);

    return new THREE.MeshStandardMaterial({
      color: opts.tint ?? 0xffffff,
      map,
      normalMap,
      normalScale: new THREE.Vector2(opts.normalScale ?? 1.0, opts.normalScale ?? 1.0),
      roughnessMap,
      roughness: opts.roughness ?? 0.9,
      metalness: opts.metalness ?? 0.1
    });
  }

  async getModel(key) {
    if (this.modelCache.has(key)) return this.modelCache.get(key);
    if (this.pending.has(key)) return this.pending.get(key);

    const url = PROP_PATHS[key];
    if (!url) return null;

    const promise = this.gltfLoader.loadAsync(url)
      .then((gltf) => {
        const scene = gltf.scene;
        scene.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.isSkinnedMesh) obj.frustumCulled = false;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (m.roughness !== undefined && m.roughness < 0.25) m.roughness = 0.55;
          }
        });
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z);

        const entry = {
          scene,
          animations: gltf.animations || [],
          size,
          maxDim,
          center,
          minY: box.min.y
        };
        this.modelCache.set(key, entry);
        return entry;
      })
      .catch((err) => {
        console.warn(`[PropLibrary] No se pudo cargar ${key}:`, err?.message || err);
        this.modelCache.set(key, null);
        return null;
      })
      .finally(() => {
        this.pending.delete(key);
      });

    this.pending.set(key, promise);
    return promise;
  }

  async spawn(key, opts = {}) {
    const entry = await this.getModel(key);
    if (!entry) return null;

    const wrapper = new THREE.Group();
    const cloned = entry.scene.clone(true);
    let s = opts.scale ?? 1;
    if (opts.maxDim && entry.maxDim > 0.001) {
      s = opts.maxDim / entry.maxDim;
    } else if (opts.height && entry.size.y > 0.001) {
      s = opts.height / entry.size.y;
    }
    cloned.scale.setScalar(s);

    // Centrar X/Z y apoyar base exactamente en Y = 0
    if (opts.centerXZ !== false) {
      cloned.position.set(
        -entry.center.x * s,
        -entry.minY * s,
        -entry.center.z * s
      );
    } else {
      cloned.position.y = -entry.minY * s;
    }

    if (opts.noShadow || (opts.height && opts.height < 2.4)) {
      cloned.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = !opts.noShadow;
        }
      });
    }

    wrapper.add(cloned);
    wrapper.position.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
    if (opts.rotY !== undefined) wrapper.rotation.y = opts.rotY;
    if (opts.rotX !== undefined) wrapper.rotation.x = opts.rotX;
    if (opts.rotZ !== undefined) wrapper.rotation.z = opts.rotZ;
    return wrapper;
  }

  async spawnRigged(key, opts = {}) {
    const entry = await this.getModel(key);
    if (!entry) return null;

    const wrapper = new THREE.Group();
    const cloned = SkeletonUtils.clone(entry.scene);

    // Clonar materiales para permitir tintes de clase/capa por instancia
    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = !opts.noShadow;
      obj.receiveShadow = !opts.noShadow;
      if (obj.isSkinnedMesh) obj.frustumCulled = false;
      if (obj.material) {
        obj.material = Array.isArray(obj.material)
          ? obj.material.map((m) => (m ? m.clone() : m))
          : obj.material.clone();
      }
    });

    let s = opts.scale ?? 1;
    if (opts.maxDim && entry.maxDim > 0.001) {
      s = opts.maxDim / entry.maxDim;
    } else if (opts.height && entry.size.y > 0.001) {
      s = opts.height / entry.size.y;
    }
    cloned.scale.setScalar(s);
    cloned.position.set(0, -entry.minY * s, 0);
    if (opts.rotY !== undefined) cloned.rotation.y = opts.rotY;
    wrapper.add(cloned);

    const bones = {};
    const nodes = {};
    cloned.traverse((obj) => {
      if (obj.name) {
        nodes[obj.name] = obj;
        if (obj.isBone) bones[obj.name] = obj;
      }
    });

    const mixer = new THREE.AnimationMixer(cloned);
    const clipMap = new Map();
    for (const clip of entry.animations || []) {
      clipMap.set(clip.name, clip);
      // Quaternius antepone "ArmatureName|ClipName"; indexamos también el nombre corto
      const short = clip.name.includes('|') ? clip.name.split('|').pop() : clip.name;
      if (!clipMap.has(short)) clipMap.set(short, clip);
    }

    const pick = (...names) => {
      for (const n of names) {
        if (clipMap.has(n)) return mixer.clipAction(clipMap.get(n));
      }
      return null;
    };

    const actions = {
      idle: pick('Idle', 'Rat_Idle', 'Flying_Idle', 'Spider_Idle', 'Wasp_Flying', 'Idle_Neutral', 'Unarmed_Idle', '2H_Melee_Idle'),
      run: pick('Run', 'Running_A', 'Running_B', 'Rat_Run', 'Fast_Flying', 'Spider_Walk', 'Wasp_Flying', 'Walk', 'Rat_Walk', 'Walking_A'),
      walk: pick('Walk', 'Walking_A', 'Rat_Walk', 'Spider_Walk', 'Flying_Idle'),
      attack_1h: pick('Sword_Slash', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop', 'Rat_Attack', 'Wasp_Attack', 'Spider_Attack', 'Punch', 'Punch_Right', 'Headbutt'),
      attack_dual: pick('Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Chop', 'Punch_Left', 'Rat_Attack', 'Sword_Slash'),
      cast: pick('Idle_Gun_Shoot', 'Spellcast_Shoot', 'Spellcasting', 'Headbutt', 'Wasp_Attack', 'Rat_Attack'),
      cast_raise: pick('Spellcast_Raise', 'Spellcast_Long', 'Wave', 'Headbutt'),
      dodge: pick('Roll', 'Dodge_Forward', 'Dodge_Backward', 'Rat_Jump', 'Spider_Jump'),
      hit: pick('HitRecieve', 'HitRecieve_2', 'HitReact', 'Hit_A', 'Hit_B'),
      death: pick('Death', 'Death_A', 'Death_B', 'Rat_Death', 'Wasp_Death', 'Spider_Death'),
      cheer: pick('Wave', 'Cheer', 'Yes', 'Idle'),
      block: pick('Block', 'Blocking', 'Idle_Sword')
    };

    if (actions.death) {
      actions.death.setLoop(THREE.LoopOnce, 1);
      actions.death.clampWhenFinished = true;
    }
    for (const k of ['attack_1h', 'attack_dual', 'cast', 'cast_raise', 'hit', 'dodge']) {
      if (actions[k]) {
        actions[k].setLoop(THREE.LoopOnce, 1);
        actions[k].clampWhenFinished = false;
      }
    }
    if (actions.idle) {
      actions.idle.play();
    }

    // Calcular Box3 tras aplicar la pose inicial para apoyar pies exactamente en Y = 0
    mixer.update(0);
    cloned.updateMatrixWorld(true);
    const postBox = new THREE.Box3().setFromObject(cloned);
    if (Number.isFinite(postBox.min.y)) {
      cloned.position.y -= postBox.min.y;
    }

    return { wrapper, cloned, mixer, actions, bones, nodes, size: entry.size, scale: s };
  }
}

export const propLib = new PropLibrary();
