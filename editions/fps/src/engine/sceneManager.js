// ============================================================================
// RENDERIZADOR HD-2D ISOMÉTRICO 3D + PIXEL ART (THREE.JS · ESTILO OCTOPATH / DIABLO 2)
// Mundo 3D con texturas pixel-art nítidas + Sprites 2.5D animados + Iluminación dinámica
// ============================================================================

import * as THREE from 'three';
import {
  BOLLO_ALTAR_POS,
  DUNGEON_GATES,
  INTERACTABLES,
  SOLID_PROP_PLACEMENTS,
  WORLD_BOUNDS,
  WORLD_OBSTACLES
} from '../data/dungeon.js';
import { CLASSES } from '../data/classes.js';
import { RARITIES } from '../data/items.js';
import {
  getEnemyTextures,
  getFakeJimmyTextures,
  getLootTexture,
  getPixelWorldMaterial,
  getPropTexture,
  getRatHeroTextures,
  getVfxTexture
} from './pixelArtFactory.js';

function createShadowDisc(radius = 0.72) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    new THREE.MeshBasicMaterial({ color: 0x050206, transparent: true, opacity: 0.48, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.025;
  return m;
}

function createPixelSprite(tex, width, height) {
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.35
  });
  const sp = new THREE.Sprite(mat);
  sp.center.set(0.5, 0);
  sp.scale.set(width, height, 1);
  return sp;
}

export class SceneManager {
  constructor(canvas, overlayEl) {
    this.canvas = canvas;
    this.overlayEl = overlayEl;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x140c10);
    this.scene.fog = new THREE.FogExp2(0x140c10, 0.0135);

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.15, 240);
    this.camZoom = 18.5;
    this.camTarget = new THREE.Vector3(-124, 0, 0);
    this.shakeMag = 0;
    this.fpsYaw = Math.PI / 2; // Mirando hacia +X (Este, hacia el fondo de la dungeon)
    this.fpsPitch = -0.04;
    this.fpsWalkPhase = 0;

    // Renderizado pixelado nítido + súper ligero para 60 FPS en cualquier PC
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.raycaster = new THREE.Raycaster();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.mouseNdc = new THREE.Vector2(0, 0);
    this.cursorWorld = new THREE.Vector3(-82, 0, 0);

    this.playerMeshes = new Map();
    this.enemyMeshes = new Map();
    this.gateMeshes = new Map();
    this.chestMeshes = new Map();
    this.projectileMeshes = new Map();
    this.hazardMeshes = new Map();
    this.lootMeshes = new Map();
    this.summonMeshes = new Map();
    this.particles = [];
    this.vfxAnims = [];
    this.floaters = [];
    this.nameplates = new Map();
    this.worldTags = new Map();
    this.onLootTagClick = null;
    this.onChestTagClick = null;

    this.lobbyPreviewMesh = null;
    this.lobbyPreviewKey = '';
    this.lobbyStageGroup = null;
    this.animatedSprites = [];
    this.torchLights = [];
    this.zoneLights = [];
    this.godRays = [];
    this.flashLights = [];
    this.dustPoints = null;
    this.emberPoints = null;
    this.playerLight = null;
    this.hemiLight = null;
    this.dirLight = null;
    this.targetFogColor = new THREE.Color(0x160e12);
    this.targetHemiColor = new THREE.Color(0xffe7cb);
    this.targetHemiGround = new THREE.Color(0x261a2c);
    this.targetDirColor = new THREE.Color(0xffebd0);

    this.time = 0;
    this.quality = 'high';
    this.maxLightDist = 42;
    this.enemyCullDist = 48;
    this.flashEnabled = true;

    this.setupLighting();
    this.buildKitchenDungeon();
    this.populatePixelProps();
    this.buildLobbyStage();
    this.buildAtmosphericParticles();
    this.buildVolumetricGodRays();
    this.buildCursorReticle();
    this.buildAimAndTargetIndicators();

    window.addEventListener('resize', () => this.onResize());
  }

  renderFrame() {
    this.renderer.render(this.scene, this.camera);
  }

  setQuality(level) {
    const q = ['high', 'medium', 'low'].includes(level) ? level : 'high';
    this.quality = q;
    const low = q === 'low';
    const med = q === 'medium';
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, low ? 0.7 : (med ? 1.0 : 1.25)));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = q === 'high';
    if (this.dirLight) this.dirLight.castShadow = q === 'high';
    this.maxLightDist = low ? 22 : (med ? 30 : 42);
    this.enemyCullDist = low ? 34 : (med ? 42 : 48);
    for (const r of this.godRays) r.mesh.visible = q === 'high';
    if (this.dustPoints) this.dustPoints.visible = !low;
    if (this.emberPoints) this.emberPoints.visible = !low;
    this.flashEnabled = !low;
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setupLighting() {
    const hemi = new THREE.HemisphereLight(0xffe7cb, 0x2a1c30, 1.05);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const dir = new THREE.DirectionalLight(0xffebd0, 1.45);
    dir.position.set(18, 42, 24);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -64;
    dir.shadow.camera.right = 64;
    dir.shadow.camera.top = 36;
    dir.shadow.camera.bottom = -36;
    this.scene.add(dir);
    this.dirLight = dir;

    this.playerLight = new THREE.PointLight(0xffc97d, 8.5, 13, 1.35);
    this.playerLight.position.set(-86, 2.5, 0);
    this.scene.add(this.playerLight);

    for (let i = 0; i < 3; i++) {
      const fl = new THREE.PointLight(0xff9933, 0, 15, 1.4);
      fl.visible = false;
      this.scene.add(fl);
      this.flashLights.push({ light: fl, life: 0, maxLife: 0.25, base: 14 });
    }

    const addZoneLight = (x, y, z, col, intensity, dist) => {
      const l = new THREE.PointLight(col, intensity, dist, 1.3);
      l.position.set(x, y, z);
      this.scene.add(l);
      this.zoneLights.push(l);
      return l;
    };
    addZoneLight(-122, 5.2, 2.0, 0xffa44a, 20, 36);
    addZoneLight(-80, 10.5, 0, 0xffd796, 18, 42);
    addZoneLight(-32, 10.5, 0, 0x8af0b4, 16, 42);
    addZoneLight(16,  10.5, 0, 0xe8b5ff, 18, 42);
    addZoneLight(66,  10.5, 0, 0x9be0ff, 18, 42);
    this.ovenLight = addZoneLight(134, 6.0, 0, 0xff5e24, 28, 48);
    addZoneLight(116, 11.5, 2.5, 0xffcf94, 20, 44);
  }

  addTorchLight(x, y, z, color = 0xff9234, intensity = 12, distance = 16) {
    const light = new THREE.PointLight(color, intensity, distance, 1.35);
    light.position.set(x, y, z);
    this.scene.add(light);
    this.torchLights.push({ light, base: intensity, phase: Math.random() * 10 });
  }

  buildCursorReticle() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.62, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    outer.rotation.x = -Math.PI / 2;
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide })
    );
    dot.rotation.x = -Math.PI / 2;
    g.add(outer, dot);
    g.position.y = 0.06;
    this.scene.add(g);
    this.cursorReticle = g;
  }

  buildKitchenDungeon() {
    const w = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 6;
    const d = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 6;

    const floorMat = getPixelWorldMaterial('floor_tiles', 112, 30);
    const wallMat = getPixelWorldMaterial('wall_stone', 48, 3);
    const pillarMat = getPixelWorldMaterial('wall_stone', 2, 3);
    const woodMat = getPixelWorldMaterial('wood_planks', 2, 2);
    const counterWoodMat = getPixelWorldMaterial('wood_planks', 28, 2);
    const metalMat = getPixelWorldMaterial('metal_oven', 3, 2);
    const marbleMat = getPixelWorldMaterial('marble', 4, 2);

    // Piso 3D con baldosas pixel-art + Techo de madera oscura para Primera Persona
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ceilMat = getPixelWorldMaterial('wood_planks', 52, 16);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 10.2;
    this.scene.add(ceiling);

    // Paredes perimetrales + mesada gigante al norte
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(w, 14, 2), wallMat);
    northWall.position.set(0, 7, WORLD_BOUNDS.minZ - 1.5);
    northWall.receiveShadow = true;
    this.scene.add(northWall);

    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(w - 6, 4.5, 4.2), counterWoodMat);
    counterBase.position.set(0, 2.25, WORLD_BOUNDS.minZ - 2.4);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(w - 5, 0.65, 5.0), marbleMat);
    counterTop.position.set(0, 4.8, WORLD_BOUNDS.minZ - 2.2);
    this.scene.add(counterBase, counterTop);

    // Horno infernal gigante pixel-art detrás de Fake Jimmy (Este)
    const ovenFrame = new THREE.Mesh(new THREE.BoxGeometry(4, 15, 24), metalMat);
    ovenFrame.position.set(WORLD_BOUNDS.maxX + 2.2, 7.5, 0);
    const ovenGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7.5),
      new THREE.MeshBasicMaterial({ color: 0xff621a })
    );
    ovenGlow.rotation.y = -Math.PI / 2;
    ovenGlow.position.set(WORLD_BOUNDS.maxX + 0.1, 4.5, 0);
    this.scene.add(ovenFrame, ovenGlow);

    // Pared Oeste
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(2, 13, d), wallMat);
    westWall.position.set(WORLD_BOUNDS.minX - 1.5, 6.5, 0);
    this.scene.add(westWall);

    // Obstáculos sólidos 3D con texturas pixel-art (dimensiones exactas hw*2 x hd*2)
    for (const ob of WORLD_OBSTACLES) {
      const m = ob.kind === 'island' ? marbleMat : (ob.kind === 'pillar' ? pillarMat : (ob.kind === 'wall' ? wallMat : woodMat));
      const h = ob.height || (ob.kind === 'wall' ? 9.0 : 3.4);
      const box = new THREE.Mesh(new THREE.BoxGeometry(ob.hw * 2, h, ob.hd * 2), m);
      box.position.set(ob.x, h / 2, ob.z);
      box.castShadow = true;
      box.receiveShadow = true;
      this.scene.add(box);
    }

    // Compuertas de hierro entre zonas (dimensiones exactas hw*2 x hd*2)
    for (const gate of DUNGEON_GATES) {
      const g = new THREE.Group();
      const bar = new THREE.Mesh(new THREE.BoxGeometry(gate.hw * 2, 6.8, gate.hd * 2), metalMat);
      bar.position.y = 3.4;
      const seal = new THREE.Mesh(
        new THREE.BoxGeometry(gate.hw * 2 + 0.25, 0.45, gate.hd * 2),
        new THREE.MeshBasicMaterial({ color: 0xffa833 })
      );
      seal.position.y = 5.6;
      g.add(bar, seal);
      g.position.set(gate.x, 0, gate.z);
      this.scene.add(g);
      this.gateMeshes.set(gate.id, g);
    }

    // Estaciones e interactuables en 3D VOLUMÉTRICO PIXEL ART (con volumen, sombras y profundidad real!)
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b43c, metalness: 0.72, roughness: 0.3 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x3b404e, metalness: 0.65, roughness: 0.4 });
    for (const it of INTERACTABLES) {
      if (it.kind === 'anvil') {
        const g = new THREE.Group();
        const foot = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.4), darkMetal);
        foot.position.y = 0.28;
        const waist = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 0.95), darkMetal);
        waist.position.y = 0.85;
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.52, 1.35), metalMat);
        top.position.y = 1.42;
        const rune = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: 0xb27aff }));
        rune.rotation.x = Math.PI / 2;
        rune.position.y = 0.06;
        g.add(foot, waist, top, rune);
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
      } else if (it.kind === 'guildbank') {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 1.75), woodMat);
        body.position.y = 0.62;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.48, 1.85), goldMat);
        lid.position.y = 1.44;
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 1.92), goldMat);
        clasp.position.y = 1.15;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffd054 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.06;
        g.add(body, lid, clasp, ring);
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
      } else if (it.kind === 'campfire') {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0x69e07a, transparent: true, opacity: 0.48 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05;
        for (let i = 0; i < 4; i++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.2, 8), woodMat);
          log.rotation.z = Math.PI / 2;
          log.rotation.y = (i * Math.PI) / 4;
          log.position.y = 0.22;
          g.add(log);
        }
        const t1 = getPropTexture('campfire_1');
        const t2 = getPropTexture('campfire_2');
        const sp = createPixelSprite(t1, 3.0, 3.0);
        sp.position.y = 0.15;
        g.add(ring, sp);
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
        this.animatedSprites.push({ sprite: sp, frames: [t1, t2], speed: 6 });
      } else if (it.kind === 'chest') {
        const g = new THREE.Group();
        const isGold = it.id.endsWith('b');
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.45), isGold ? goldMat : woodMat);
        body.position.y = 0.52;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 1.52), goldMat);
        lid.position.y = 1.24;
        const chestRing = new THREE.Mesh(
          new THREE.RingGeometry(1.25, 1.56, 24),
          new THREE.MeshBasicMaterial({ color: 0xffd24c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        chestRing.rotation.x = -Math.PI / 2;
        chestRing.position.y = 0.06;
        const chestBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.20, 0.78, 6.8, 10, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xffcb52, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
        );
        chestBeam.position.y = 3.4;
        g.add(body, lid, chestRing, chestBeam);
        g.userData = { lid, chestRing, chestBeam, opened: false };
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
        this.chestMeshes.set(it.id, g);
      }
    }

    // EL BOLLO DE PAN SAGRADO en pixel art brillante
    const bollo = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 1.1, 16), pillarMat);
    ped.position.y = 0.55;
    const bolloSp = createPixelSprite(getPropTexture('bollo_pan'), 2.8, 2.8);
    bolloSp.position.y = 1.45;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.35, 13, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffdf7a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 7;
    bollo.add(ped, bolloSp, beam);
    bollo.position.set(BOLLO_ALTAR_POS.x, 0, BOLLO_ALTAR_POS.z);
    this.scene.add(bollo);
    this.bolloSprite = bolloSp;
  }

  populatePixelProps() {
    const woodMat = getPixelWorldMaterial('wood_planks', 1, 1);
    const metalMat = getPixelWorldMaterial('metal_oven', 1, 1);
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x353947, metalness: 0.65, roughness: 0.4 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const bunMat = new THREE.MeshStandardMaterial({ color: 0xe6a84c, roughness: 0.65 });
    const stewMat = new THREE.MeshBasicMaterial({ color: 0x5ce66c });
    const t1 = getPropTexture('torch_1');
    const t2 = getPropTexture('torch_2');

    const build3DProp = (key, pr) => {
      const g = new THREE.Group();
      const w = (pr.hw || 1.0) * 2;
      const d = (pr.hd || 1.0) * 2;
      const h = Math.max(1.8, Math.min(4.2, pr.height || 2.4));

      if (key.includes('barrel') || key.includes('keg')) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.44, h, 10), woodMat);
        cyl.position.y = h / 2;
        const hoop1 = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.50, w * 0.50, 0.22, 10), ironMat);
        hoop1.position.y = h * 0.26;
        const hoop2 = hoop1.clone();
        hoop2.position.y = h * 0.74;
        g.add(cyl, hoop1, hoop2);
      } else if (key.includes('crate') || key.includes('box')) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.75, d), woodMat);
        box.position.y = h * 0.375;
        g.add(box);
        if (key.includes('buns')) {
          for (const [bx, bz] of [[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]]) {
            const bun = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), bunMat);
            bun.scale.set(1.1, 0.68, 1.0);
            bun.position.set(bx, h * 0.78, bz);
            g.add(bun);
          }
        } else if (key.includes('stacked')) {
          const topBox = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.52, d * 0.72), woodMat);
          topBox.position.set(0.15, h * 0.98, -0.1);
          topBox.rotation.y = 0.25;
          g.add(topBox);
        }
      } else if (key.includes('table')) {
        const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, d), woodMat);
        top.position.y = 1.65;
        g.add(top);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 0.28), woodMat);
            leg.position.set(sx * (w * 0.42), 0.82, sz * (d * 0.4));
            g.add(leg);
          }
        }
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.55, 8), ironMat);
        pot.position.set(0, 2.08, 0);
        g.add(pot);
      } else if (key.includes('pot')) {
        const cauldron = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.38, h * 0.72, 10), metalMat);
        cauldron.position.y = h * 0.36;
        const stew = new THREE.Mesh(new THREE.CircleGeometry(w * 0.42, 10), stewMat);
        stew.rotation.x = -Math.PI / 2;
        stew.position.y = h * 0.73;
        g.add(cauldron, stew);
      } else if (key.includes('lantern') || key.includes('post')) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, h * 0.78, 0.32), ironMat);
        post.position.y = h * 0.39;
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.85), glowMat);
        head.position.y = h * 0.84;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.55, 4), ironMat);
        cap.position.y = h * 0.84 + 0.72;
        cap.rotation.y = Math.PI / 4;
        g.add(post, head, cap);
      } else {
        const sp = createPixelSprite(getPropTexture(key.includes('candle') ? 'candle' : 'barrel'), h * 1.1, h * 1.1);
        g.add(sp);
      }
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.position.set(pr.x, pr.y || 0, pr.z);
      return g;
    };

    for (const pr of SOLID_PROP_PLACEMENTS) {
      if (!pr.key) continue;
      this.scene.add(build3DProp(pr.key, pr));
    }

    // Antorchas en los 5 arcos divisores + estandartes pixel-art
    const torchCoords = [
      [-102, -11.5, 0xff9b3d], [-102, 11.5, 0xff9b3d],
      [-54,  -11.5, 0x8ef085], [-54,  11.5, 0x8ef085],
      [-6,   -11.5, 0xd49eff], [-6,   11.5, 0xd49eff],
      [44,   -11.5, 0x8cd8ff], [44,   11.5, 0x8cd8ff],
      [90,   -11.5, 0xff8b36], [90,   11.5, 0xff8b36]
    ];
    for (const [tx, tz, col] of torchCoords) {
      this.addTorchLight(tx, 3.6, tz, col, 11, 16);
      const sp = createPixelSprite(t1, 2.4, 2.4);
      sp.position.set(tx, 0, tz);
      this.scene.add(sp);
      this.animatedSprites.push({ sprite: sp, frames: [t1, t2], speed: 7 });
    }

    const banners = [
      [-105.6, -12.5, 'banner_red'], [-105.6, 12.5, 'banner_red'],
      [-57.6,  -12.5, 'banner_green'], [-57.6,  12.5, 'banner_green'],
      [-9.6,   -12.5, 'banner_red'], [-9.6,   12.5, 'banner_red'],
      [40.4,   -12.5, 'banner_blue'], [40.4,   12.5, 'banner_blue'],
      [90.4,   -12.5, 'banner_red'], [90.4,   12.5, 'banner_red']
    ];
    for (const [bx, bz, bk] of banners) {
      const sp = createPixelSprite(getPropTexture(bk), 3.6, 4.2);
      sp.position.set(bx, 1.5, bz);
      this.scene.add(sp);
    }
  }

  buildLobbyStage() {
    const stage = new THREE.Group();
    stage.position.set(-120, 0, 2.2);

    const stoneMat = getPixelWorldMaterial('wall_stone', 2, 1);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, metalness: 0.7, roughness: 0.35 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.45, 0.34, 24), stoneMat);
    base.position.y = 0.17;
    const step = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.88, 0.14, 24), stoneMat);
    step.position.y = 0.39;
    const runeRing = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.055, 8, 32), goldMat);
    runeRing.rotation.x = Math.PI / 2;
    runeRing.position.y = 0.46;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 0.8), getPixelWorldMaterial('wall_stone', 6, 3));
    backWall.position.set(0, 5, -3.5);
    stage.add(base, step, runeRing, backWall);

    const t1 = getPropTexture('torch_1');
    const t2 = getPropTexture('torch_2');
    for (const sx of [-2.4, 2.4]) {
      const torchSp = createPixelSprite(t1, 2.4, 2.4);
      torchSp.position.set(sx, 0.3, -1.2);
      stage.add(torchSp);
      this.animatedSprites.push({ sprite: torchSp, frames: [t1, t2], speed: 7 });

      const ban = createPixelSprite(getPropTexture('banner_red'), 2.8, 3.6);
      ban.position.set(sx * 1.15, 1.2, -2.6);
      stage.add(ban);
    }
    const candle = createPixelSprite(getPropTexture('candle'), 1.2, 1.2);
    candle.position.set(-1.65, 0.35, 0.8);
    const chest = createPixelSprite(getPropTexture('chest_gold'), 1.5, 1.5);
    chest.position.set(2.1, 0.25, -1.4);
    stage.add(candle, chest);

    this.scene.add(stage);
    this.lobbyStageGroup = stage;
  }

  buildAtmosphericParticles() {
    // Partículas cuadradas estilo pixel-art (motas de polvo + brasas)
    const dustCount = 140;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);
    const dustSpeeds = new Float32Array(dustCount);
    const c = new THREE.Color();
    for (let i = 0; i < dustCount; i++) {
      const x = -94 + Math.random() * 188;
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = 0.6 + Math.random() * 8.4;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
      dustSpeeds[i] = 0.2 + Math.random() * 0.45;
      if (x < -26) c.setHex(0xffd79e);
      else if (x < 14) c.setHex(0x88f2b8);
      else if (x < 56) c.setHex(0x9bd4ff);
      else c.setHex(0xff9a5c);
      dustCol[i * 3] = c.r; dustCol[i * 3 + 1] = c.g; dustCol[i * 3 + 2] = c.b;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    this.dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      size: 0.22, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false
    }));
    this.dustSpeeds = dustSpeeds;
    this.scene.add(this.dustPoints);

    const emberCount = 70;
    const emberPos = new Float32Array(emberCount * 3);
    const emberBaseX = new Float32Array(emberCount);
    const emberSpeed = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      const isAltar = i < 42;
      const bx = isAltar ? 62 + Math.random() * 32 : -84 + Math.random() * 11;
      emberBaseX[i] = bx;
      emberPos[i * 3] = bx;
      emberPos[i * 3 + 1] = 0.3 + Math.random() * 8.5;
      emberPos[i * 3 + 2] = isAltar ? (Math.random() - 0.5) * 34 : -2 + (Math.random() - 0.5) * 12;
      emberSpeed[i] = 0.9 + Math.random() * 1.8;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.emberPoints = new THREE.Points(emberGeo, new THREE.PointsMaterial({
      size: 0.26, color: 0xffa038, transparent: true, opacity: 0.9, depthWrite: false
    }));
    this.emberBaseX = emberBaseX;
    this.emberSpeed = emberSpeed;
    this.scene.add(this.emberPoints);
  }

  buildVolumetricGodRays() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    const v = ctx.createLinearGradient(0, 0, 0, 128);
    v.addColorStop(0, 'rgba(255,255,255,0)');
    v.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    v.addColorStop(0.75, 'rgba(255,255,255,0.18)');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 64, 128);
    const tex = new THREE.CanvasTexture(c);
    const rays = [
      { x: -120, y: 4.8, z: -0.2, w: 4.5, h: 10, rx: 0.52, rz: 0.05, color: 0xffcc88, base: 0.20 },
      { x: -80,  y: 6.5, z: -4, w: 8.5, h: 14, rx: 0.38, rz: -0.14, color: 0xffc16e, base: 0.13 },
      { x: -32,  y: 6.5, z: -3, w: 9.0, h: 14, rx: 0.36, rz: -0.12, color: 0x5df2aa, base: 0.13 },
      { x: 16,   y: 6.8, z: -3, w: 9.5, h: 15, rx: 0.35, rz: -0.11, color: 0xd99eff, base: 0.14 },
      { x: 66,   y: 6.8, z: -3, w: 9.5, h: 15, rx: 0.35, rz: -0.10, color: 0x7bc2ff, base: 0.14 },
      { x: 116,  y: 7.0, z: -2, w: 11,  h: 16, rx: 0.32, rz: -0.14, color: 0xff6b2b, base: 0.15 }
    ];
    rays.forEach((r, i) => {
      const matRay = new THREE.MeshBasicMaterial({
        map: tex, color: r.color, transparent: true, opacity: r.base,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), matRay);
      mesh.position.set(r.x, r.y, r.z);
      mesh.rotation.set(r.rx, 0, r.rz);
      this.scene.add(mesh);
      this.godRays.push({ mesh, mat: matRay, base: r.base, baseRz: r.rz, phase: i * 1.4 });
    });
  }

  buildAimAndTargetIndicators() {
    const aim = new THREE.Group();
    const arc = 0.85;
    const wedge = new THREE.Mesh(
      new THREE.CircleGeometry(2.8, 16, -arc / 2 - Math.PI / 2, arc),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.16 })
    );
    wedge.rotation.x = -Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(2.68, 2.84, 16, 1, -arc / 2 - Math.PI / 2, arc),
      new THREE.MeshBasicMaterial({ color: 0xffe48f, side: THREE.DoubleSide, transparent: true, opacity: 0.62 })
    );
    rim.rotation.x = -Math.PI / 2;
    aim.add(wedge, rim);
    aim.position.y = 0.06;
    aim.visible = false;
    this.scene.add(aim);
    this.aimIndicator = aim;

    const tRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.38, 20),
      new THREE.MeshBasicMaterial({ color: 0xffc83d, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
    );
    tRing.rotation.x = -Math.PI / 2;
    tRing.position.y = 0.07;
    tRing.visible = false;
    this.scene.add(tRing);
    this.targetRing = tRing;
  }

  updateMouseNdc(clientX, clientY) {
    this.mouseNdc.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouseNdc.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    this.raycaster.ray.intersectPlane(this.floorPlane, this.cursorWorld);
    this.cursorWorld.x = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, this.cursorWorld.x));
    this.cursorWorld.z = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, this.cursorWorld.z));
    if (this.cursorReticle) this.cursorReticle.position.set(this.cursorWorld.x, 0.06, this.cursorWorld.z);
    return this.cursorWorld;
  }

  rotateFpsCamera(dx, dy) {
    const sens = 0.0026;
    this.fpsYaw -= dx * sens;
    this.fpsPitch = Math.max(-0.55, Math.min(0.45, this.fpsPitch - dy * sens));
  }

  getFpsForwardAndRight() {
    const fwdX = Math.sin(this.fpsYaw);
    const fwdZ = Math.cos(this.fpsYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    return { fwdX, fwdZ, rightX, rightZ };
  }

  adjustZoom(deltaY) {
    this.camZoom = Math.max(13, Math.min(34, this.camZoom + Math.sign(deltaY) * 1.8));
  }

  addShake(amount) {
    this.shakeMag = Math.min(1.5, Math.max(this.shakeMag, amount));
  }

  createPixelPlayerNode(p) {
    const g = new THREE.Group();
    const cls = CLASSES[p.classId] || CLASSES.melee;
    const frames = getRatHeroTextures(p);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.82, 1.04, 24),
      new THREE.MeshBasicMaterial({ color: cls.roleColor, side: THREE.DoubleSide, transparent: true, opacity: 0.80 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const sp = createPixelSprite(frames.idle, 3.25, 3.25);
    const shield = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.36, 24),
      new THREE.MeshBasicMaterial({ color: 0x66c4ff, side: THREE.DoubleSide, transparent: true, opacity: 0.70 })
    );
    shield.rotation.x = -Math.PI / 2;
    shield.position.y = 0.08;
    shield.visible = false;
    g.add(createShadowDisc(0.95), ring, shield, sp);
    g.userData = { sp, frames, ring, shield, baseW: 3.25, baseH: 3.25 };
    return g;
  }

  createPixelEnemyNode(enemyType) {
    const g = new THREE.Group();
    if (enemyType === 'jimmy') {
      const phases = getFakeJimmyTextures();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.15, 2.65, 32),
        new THREE.MeshBasicMaterial({ color: 0xff453a, side: THREE.DoubleSide, transparent: true, opacity: 0.86 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      const sp = createPixelSprite(phases[1].idle, 6.2, 6.8);
      g.add(createShadowDisc(2.2), ring, sp);
      g.userData = { sp, phases, isJimmy: true, baseW: 6.2, baseH: 6.8 };
      return g;
    }

    const frames = getEnemyTextures(enemyType);
    const sizeMap = {
      roach: [2.5, 1.9, 1.05],
      king_roach: [4.2, 3.3, 1.8],
      ant: [2.05, 1.55, 0.82],
      moth: [2.7, 2.4, 0.95],
      rag: [2.8, 3.2, 1.15],
      blender: [3.6, 4.3, 1.65]
    };
    const [bw, bh, rad] = sizeMap[enemyType] || [1.8, 1.8, 0.9];
    const isMini = enemyType === 'king_roach' || enemyType === 'blender';
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rad * 0.85, rad * 1.05, 20),
      new THREE.MeshBasicMaterial({ color: isMini ? 0xff9d2e : 0xd94545, side: THREE.DoubleSide, transparent: true, opacity: isMini ? 0.78 : 0.56 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const sp = createPixelSprite(frames.idle, bw, bh);
    if (enemyType === 'moth') sp.position.y = 0.55;
    if (enemyType === 'rag') sp.position.y = 0.25;
    g.add(createShadowDisc(rad * 0.8), ring, sp);
    g.userData = { sp, frames, baseW: bw, baseH: bh, baseY: sp.position.y };
    return g;
  }

  renderLobbyPreview(character, dt) {
    this.time += dt;
    if (this.camera.fov !== 38) {
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
    }
    if (this.cursorReticle) this.cursorReticle.visible = false;
    if (this.lobbyStageGroup) this.lobbyStageGroup.visible = true;

    const eq = character.equipVis || {};
    const key = `${character.classId}_${character.appearance?.fur}_${character.appearance?.cape}_${character.appearance?.hat}_${character.appearance?.eyes}_${eq.weaponRarity || ''}_${eq.weaponEnchant || ''}_${eq.armorRarity || ''}_${eq.hatRarity || ''}`;
    if (!this.lobbyPreviewMesh || this.lobbyPreviewKey !== key) {
      if (this.lobbyPreviewMesh) this.scene.remove(this.lobbyPreviewMesh);
      this.lobbyPreviewMesh = this.createPixelPlayerNode(character);
      this.lobbyPreviewMesh.scale.setScalar(1.38);
      this.lobbyPreviewMesh.position.set(-120, 0.45, 2.2);
      this.scene.add(this.lobbyPreviewMesh);
      this.lobbyPreviewKey = key;
    }
    this.lobbyPreviewMesh.visible = true;
    const ud = this.lobbyPreviewMesh.userData;
    const cycle = Math.floor(this.time * 2.5) % 4;
    ud.sp.material.map = cycle === 1 ? ud.frames.walk1 : (cycle === 3 ? ud.frames.walk2 : ud.frames.idle);
    ud.sp.position.y = Math.sin(this.time * 4) * 0.05;

    this.updateAmbientAtmosphere(dt, -120);
    this.updateZoneAtmosphere(dt, -120, true);

    this.camera.position.set(-120 + Math.sin(this.time * 0.25) * 0.35, 2.75, 9.2);
    this.camera.lookAt(-120, 1.7, 2.2);
    this.renderFrame();
  }

  hideLobbyPreview() {
    if (this.lobbyPreviewMesh) this.lobbyPreviewMesh.visible = false;
    if (this.lobbyStageGroup) this.lobbyStageGroup.visible = false;
    if (this.cursorReticle) this.cursorReticle.visible = true;
  }

  syncState(snapshot, localPlayerId, dt) {
    this.hideLobbyPreview();
    if (this.cursorReticle) this.cursorReticle.visible = false;
    if (this.camera.fov !== 74) {
      this.camera.fov = 74;
      this.camera.updateProjectionMatrix();
    }
    this.time += dt;

    // 1. Compuertas
    for (const [id, mesh] of this.gateMeshes.entries()) {
      const open = snapshot.openGates?.includes(id);
      const targetY = open ? -6.5 : 0;
      mesh.position.y += (targetY - mesh.position.y) * Math.min(1, dt * 6);
      mesh.visible = mesh.position.y > -6.0;
    }

    // 2. Cofres y Estaciones
    const activeTags = new Set();
    const localPlayerRef = (snapshot.players || []).find((pl) => pl.id === localPlayerId) || null;
    for (const [id, mesh] of this.chestMeshes.entries()) {
      const opened = snapshot.openedChests?.includes(id);
      if (opened && !mesh.userData.opened) {
        mesh.userData.opened = true;
        if (mesh.userData.lid) {
          mesh.userData.lid.rotation.x = -1.1;
          mesh.userData.lid.position.z = -0.55;
        }
      }
      mesh.userData.chestRing.visible = !opened;
      mesh.userData.chestBeam.visible = !opened;
      if (!opened && localPlayerRef) {
        const d = Math.hypot(localPlayerRef.x - mesh.position.x, localPlayerRef.z - mesh.position.z);
        if (d <= 20) {
          const tagKey = `chest_${id}`;
          activeTags.add(tagKey);
          this.updateWorldTag(tagKey, mesh.position.x, 2.35, mesh.position.z, {
            text: d <= 4.6 ? '✦ COFRE DEL BOTÍN [E]' : '✦ COFRE DEL BOTÍN',
            cls: `world-station-tag chest ${d <= 4.6 ? 'in-range' : ''}`,
            onClick: () => this.onChestTagClick?.(id)
          });
        }
      }
    }

    if (localPlayerRef) {
      for (const it of INTERACTABLES) {
        if (it.kind === 'chest') continue;
        const d = Math.hypot(localPlayerRef.x - it.x, localPlayerRef.z - it.z);
        if (d <= 15) {
          const tagKey = `st_${it.id}`;
          activeTags.add(tagKey);
          const lbl = it.kind === 'anvil'
            ? (d <= 4.4 ? '⚒ YUNQUE [E]' : '⚒ YUNQUE')
            : (it.kind === 'guildbank' ? (d <= 4.4 ? '◆ BAÚL DE GUILD [E]' : '◆ BAÚL DE GUILD') : '🔥 FOGATA CURATIVA');
          this.updateWorldTag(tagKey, it.x, 2.3, it.z, {
            text: lbl,
            cls: `world-station-tag ${it.kind} ${d <= 4.4 ? 'in-range' : ''}`
          });
        }
      }
    }

    // 3. Jugadores Pixel Art 2.5D
    const activePlayerIds = new Set();
    let localPlayer = null;
    for (const p of snapshot.players || []) {
      if (p.id === localPlayerId) localPlayer = p;
      // Si es el jugador local (Primera Persona) o controla a Fake Jimmy, no mostrar su propio sprite delante de la cámara
      if (p.isJimmy || p.id === localPlayerId) {
        const prev = this.playerMeshes.get(p.id);
        if (prev) prev.mesh.visible = false;
        this.removeNameplate(`p_${p.id}`);
        continue;
      }
      activePlayerIds.add(p.id);

      let entry = this.playerMeshes.get(p.id);
      const eq = p.equipVis || {};
      const appearanceKey = `${p.classId}_${p.appearance?.fur}_${p.appearance?.cape}_${p.appearance?.hat}_${p.appearance?.eyes}_${eq.weaponRarity || ''}_${eq.weaponEnchant || ''}_${eq.armorRarity || ''}_${eq.hatRarity || ''}`;
      if (!entry || entry.appearanceKey !== appearanceKey) {
        if (entry) this.scene.remove(entry.mesh);
        const mesh = this.createPixelPlayerNode(p);
        mesh.position.set(p.x, 0, p.z);
        this.scene.add(mesh);
        entry = { mesh, appearanceKey, lastX: p.x, lastZ: p.z, facingLeft: false };
        this.playerMeshes.set(p.id, entry);
      }

      const m = entry.mesh;
      const lerp = Math.min(1, dt * 16);
      m.position.x += (p.x - m.position.x) * lerp;
      m.position.z += (p.z - m.position.z) * lerp;
      const speed = Math.hypot(p.x - entry.lastX, p.z - entry.lastZ) / Math.max(0.001, dt);
      entry.lastX = p.x;
      entry.lastZ = p.z;

      const ud = m.userData;
      ud.shield.visible = (p.shield || 0) > 1;
      if (Math.abs(Math.sin(p.rot)) > 0.15) entry.facingLeft = Math.sin(p.rot) < 0;
      ud.sp.scale.x = entry.facingLeft ? -ud.baseW : ud.baseW;

      if (p.downed) {
        ud.sp.material.map = ud.frames.downed;
        ud.sp.material.rotation = 0;
        ud.sp.position.set(0, 0, 0);
        ud.sp.scale.set(entry.facingLeft ? -ud.baseW : ud.baseW, ud.baseH, 1);
        ud.ring.material.color.setHex(0xff3838);
      } else if (p.animState === 'attack') {
        ud.sp.material.map = ud.frames.attack;
        // Impulso hacia adelante + inclinación + squash-and-stretch en el golpe!
        const pulse = 1 + Math.sin(this.time * 36) * 0.08;
        ud.sp.scale.set((entry.facingLeft ? -ud.baseW : ud.baseW) * 1.12 * pulse, ud.baseH * 1.06, 1);
        ud.sp.material.rotation = entry.facingLeft ? 0.16 : -0.16;
        ud.sp.position.set(Math.sin(p.rot) * 0.32, 0.14, Math.cos(p.rot) * 0.32);
      } else if (speed > 0.6) {
        ud.sp.material.map = Math.floor(this.time * 10) % 2 === 0 ? ud.frames.walk1 : ud.frames.walk2;
        ud.sp.material.rotation = Math.sin(this.time * 14) * 0.05;
        ud.sp.scale.set(entry.facingLeft ? -ud.baseW : ud.baseW, ud.baseH, 1);
        ud.sp.position.set(0, Math.abs(Math.sin(this.time * 14)) * 0.12, 0);
      } else {
        ud.sp.material.map = ud.frames.idle;
        ud.sp.material.rotation = 0;
        ud.sp.scale.set(entry.facingLeft ? -ud.baseW : ud.baseW, ud.baseH, 1);
        ud.sp.position.set(0, Math.sin(this.time * 3.5) * 0.03, 0);
      }

      this.updateNameplate(`p_${p.id}`, p.name, p.hp, p.maxHp, m.position.x, 2.5, m.position.z, {
        isPlayer: true, isSelf: p.id === localPlayerId, downed: p.downed
      });
    }
    for (const [id, entry] of this.playerMeshes.entries()) {
      if (!activePlayerIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.playerMeshes.delete(id);
        this.removeNameplate(`p_${id}`);
      }
    }

    // 4. Enemigos y Boss Fake Jimmy Pixel Art 2.5D
    const activeEnemyIds = new Set();
    for (const e of snapshot.enemies || []) {
      if (e.dead) continue;
      activeEnemyIds.add(e.id);

      let mesh = this.enemyMeshes.get(e.id);
      if (!mesh) {
        mesh = this.createPixelEnemyNode(e.type);
        mesh.position.set(e.x, 0, e.z);
        this.scene.add(mesh);
        this.enemyMeshes.set(e.id, mesh);
      }

      const lerp = Math.min(1, dt * 14);
      mesh.position.x += (e.x - mesh.position.x) * lerp;
      mesh.position.z += (e.z - mesh.position.z) * lerp;

      const farAway = !e.isBoss && Math.abs(mesh.position.x - this.camTarget.x) > this.enemyCullDist;
      const isSelfJimmy = Boolean(e.isBoss && localPlayer?.isJimmy);
      mesh.visible = !farAway && !isSelfJimmy;
      if (farAway || isSelfJimmy) {
        const np = this.nameplates.get(`e_${e.id}`);
        if (np) np.style.display = 'none';
        continue;
      }

      const ud = mesh.userData;
      const faceLeft = Math.sin(e.rot) < 0;
      ud.sp.scale.x = faceLeft ? -ud.baseW : ud.baseW;

      const frameKey = (e.animState === 'attack' || e.animState === 'cast')
        ? 'attack'
        : (e.moving ? (Math.floor(this.time * 9 + e.x) % 2 === 0 ? 'walk' : 'idle') : 'idle');

      if (ud.isJimmy) {
        const ph = e.phase || 1;
        const jFrame = e.animState === 'cast'
          ? 'windup'
          : (e.animState === 'attack' ? 'attack' : (e.moving ? (Math.floor(this.time * 9 + e.x) % 2 === 0 ? 'walk' : 'idle') : 'idle'));
        ud.sp.material.map = ud.phases[ph]?.[jFrame] || ud.phases[1].idle;
        if (jFrame === 'windup') {
          // Temblor y elevación de carga antes del escobazo!
          const wob = Math.sin(this.time * 38) * 0.08;
          ud.sp.scale.set((faceLeft ? -ud.baseW : ud.baseW) * 1.08, ud.baseH * 1.1, 1);
          ud.sp.material.rotation = (faceLeft ? -0.10 : 0.10) + wob * 0.4;
          ud.sp.position.set(wob, 0.22, 0);
        } else if (jFrame === 'attack') {
          // Estocada y barrido brutal hacia adelante!
          ud.sp.scale.set((faceLeft ? -ud.baseW : ud.baseW) * 1.16, ud.baseH * 0.96, 1);
          ud.sp.material.rotation = faceLeft ? 0.18 : -0.18;
          ud.sp.position.set(Math.sin(e.rot) * 0.65, 0.10, Math.cos(e.rot) * 0.65);
        } else {
          ud.sp.scale.set(faceLeft ? -ud.baseW : ud.baseW, ud.baseH, 1);
          ud.sp.material.rotation = e.moving ? Math.sin(this.time * 9) * 0.04 : 0;
          ud.sp.position.set(0, e.moving ? Math.abs(Math.sin(this.time * 9)) * 0.14 : Math.sin(this.time * 3) * 0.05, 0);
        }
      } else {
        ud.sp.material.map = ud.frames[frameKey] || ud.frames.idle;
        ud.sp.position.y = (ud.baseY || 0) + (e.stunned > 0 ? Math.sin(this.time * 24) * 0.08 : Math.sin(this.time * 5 + e.x) * 0.06);
      }

      if (!e.isBoss) {
        this.updateNameplate(`e_${e.id}`, e.name, e.hp, e.maxHp, mesh.position.x, ud.baseH + 0.3, mesh.position.z, {
          isEnemy: true, elite: e.elite, stunned: e.stunned > 0
        });
      }
    }
    for (const [id, mesh] of this.enemyMeshes.entries()) {
      if (!activeEnemyIds.has(id)) {
        this.scene.remove(mesh);
        this.enemyMeshes.delete(id);
        this.removeNameplate(`e_${id}`);
      }
    }

    // 5. Proyectiles pixel-art brillantes con estela
    const activeProj = new Set();
    for (const pr of snapshot.projectiles || []) {
      activeProj.add(pr.id);
      let mesh = this.projectileMeshes.get(pr.id);
      if (!mesh) {
        const hex = `#${new THREE.Color(pr.color || 0xff9933).getHexString()}`;
        const sz = Math.max(1.1, (pr.radius || 0.4) * 3.0);
        mesh = createPixelSprite(getVfxTexture('orb', hex), sz, sz);
        mesh.center.set(0.5, 0.5);
        this.scene.add(mesh);
        this.projectileMeshes.set(pr.id, mesh);
      }
      mesh.position.set(pr.x, 1.15, pr.z);
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!activeProj.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }

    // 6. Invocaciones (Ratitas pixel art)
    const activeSummons = new Set();
    for (const su of snapshot.summons || []) {
      activeSummons.add(su.id);
      let mesh = this.summonMeshes.get(su.id);
      if (!mesh) {
        const frames = getEnemyTextures(su.kind === 'kamikaze' ? 'summon_kamikaze' : 'summon_pack');
        mesh = createPixelSprite(frames.idle, 1.25, 1.05);
        mesh.userData = { frames };
        this.scene.add(mesh);
        this.summonMeshes.set(su.id, mesh);
      }
      mesh.position.set(su.x, 0.1 + Math.abs(Math.sin(this.time * 14 + su.x)) * 0.16, su.z);
      mesh.material.map = Math.floor(this.time * 10) % 2 === 0 ? mesh.userData.frames.walk : mesh.userData.frames.idle;
    }
    for (const [id, mesh] of this.summonMeshes.entries()) {
      if (!activeSummons.has(id)) {
        this.scene.remove(mesh);
        this.summonMeshes.delete(id);
      }
    }

    // 7. Hazards / Telegraphs
    const activeHazards = new Set();
    for (const hz of snapshot.hazards || []) {
      activeHazards.add(hz.id);
      let mesh = this.hazardMeshes.get(hz.id);
      if (!mesh) {
        mesh = this.createHazardMesh(hz);
        this.scene.add(mesh);
        this.hazardMeshes.set(hz.id, mesh);
      }
      mesh.position.set(hz.x, 0.08, hz.z);
      if (hz.angle !== undefined) mesh.rotation.y = hz.angle;
      if (mesh.userData.fill && hz.progress !== undefined) {
        const s = Math.max(0.08, Math.min(1, hz.progress));
        mesh.userData.fill.scale.set(s, s, 1);
      }
    }
    for (const [id, mesh] of this.hazardMeshes.entries()) {
      if (!activeHazards.has(id)) {
        this.scene.remove(mesh);
        this.hazardMeshes.delete(id);
      }
    }

    // 8. Loot Drops en Pixel Art + Haz de luz + Etiquetas Diablo clicables
    const activeLoot = new Set();
    for (const drop of snapshot.lootDrops || []) {
      activeLoot.add(drop.id);
      let mesh = this.lootMeshes.get(drop.id);
      if (!mesh) {
        mesh = this.createLootDropMesh(drop);
        mesh.position.set(drop.x, 0, drop.z);
        this.scene.add(mesh);
        this.lootMeshes.set(drop.id, mesh);
      }
      if (mesh.userData.icon) {
        mesh.userData.icon.position.y = 0.25 + Math.sin(this.time * 4.5 + drop.x) * 0.14;
      }
      const tagKey = `loot_${drop.id}`;
      activeTags.add(tagKey);
      const rar = RARITIES[drop.rarity] || RARITIES.common;
      const inRange = localPlayerRef && Math.hypot(localPlayerRef.x - drop.x, localPlayerRef.z - drop.z) <= 5.0;
      this.updateWorldTag(tagKey, drop.x, 1.45, drop.z, {
        text: `${drop.kind === 'flask' ? '✦ Frasco Biliar' : drop.name}${inRange ? ' [E]' : ''}`,
        cls: `world-loot-tag rarity-${drop.rarity || 'common'} ${inRange ? 'in-range' : ''}`,
        color: drop.kind === 'flask' ? '#67f07c' : rar.color,
        onClick: () => this.onLootTagClick?.(drop.id)
      });
    }
    for (const [id, mesh] of this.lootMeshes.entries()) {
      if (!activeLoot.has(id)) {
        this.scene.remove(mesh);
        this.lootMeshes.delete(id);
      }
    }
    for (const [key, el] of this.worldTags.entries()) {
      if (!activeTags.has(key)) {
        el.remove();
        this.worldTags.delete(key);
      }
    }

    // En Primera Persona ocultamos el cono del suelo (la mira central apunta directo)
    if (this.aimIndicator) this.aimIndicator.visible = false;
    if (this.targetRing) this.targetRing.visible = false;

    if (this.bolloSprite) {
      this.bolloSprite.position.y = 1.5 + Math.sin(this.time * 2.8) * 0.22;
    }

    // Cámara en PRIMERA PERSONA (ojos de la rata o de Fake Jimmy!) + atmósfera dinámica
    const focus = localPlayer || snapshot.players?.[0];
    let sx = 0, sz = 0;
    if (this.shakeMag > 0.01) {
      sx = (Math.random() - 0.5) * this.shakeMag * 0.35;
      sz = (Math.random() - 0.5) * this.shakeMag * 0.35;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 3.8);
    }

    if (focus) {
      const moveSpd = Math.hypot(focus.x - this.camTarget.x, focus.z - this.camTarget.z) / Math.max(0.001, dt);
      this.camTarget.x += (focus.x - this.camTarget.x) * Math.min(1, dt * 18);
      this.camTarget.z += (focus.z - this.camTarget.z) * Math.min(1, dt * 18);
      if (moveSpd > 0.8) this.fpsWalkPhase += dt * 11;
      const headBob = moveSpd > 0.8 ? Math.sin(this.fpsWalkPhase) * 0.09 : Math.sin(this.time * 2.5) * 0.02;

      const eyeY = focus.downed ? 0.55 : (focus.isJimmy ? 3.55 : 1.78) + headBob;
      const eyeX = this.camTarget.x + sx;
      const eyeZ = this.camTarget.z + sz;

      const cosP = Math.cos(this.fpsPitch);
      const lookDirX = Math.sin(this.fpsYaw) * cosP;
      const lookDirY = Math.sin(this.fpsPitch);
      const lookDirZ = Math.cos(this.fpsYaw) * cosP;

      this.camera.position.set(eyeX, eyeY, eyeZ);
      this.camera.lookAt(eyeX + lookDirX * 10, eyeY + lookDirY * 10, eyeZ + lookDirZ * 10);

      // Proyectar punto de mira en el mundo para que todas las habilidades disparen hacia la cruz central!
      const fwdX = Math.sin(this.fpsYaw);
      const fwdZ = Math.cos(this.fpsYaw);
      let aimDist = 11;
      let bestSnap = null;
      let bestCross = 2.6;
      for (const e of snapshot.enemies || []) {
        if (e.dead || (e.isBoss && focus.isJimmy)) continue;
        const ex = e.x - focus.x;
        const ez = e.z - focus.z;
        const along = ex * fwdX + ez * fwdZ;
        if (along > 0.8 && along < 24) {
          const perp = Math.abs(ex * fwdZ - ez * fwdX);
          if (perp < bestCross) {
            bestCross = perp;
            bestSnap = e;
          }
        }
      }
      if (bestSnap) {
        this.cursorWorld.set(bestSnap.x, 0, bestSnap.z);
      } else {
        this.cursorWorld.set(
          Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, focus.x + fwdX * aimDist)),
          0,
          Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, focus.z + fwdZ * aimDist))
        );
      }

      if (this.playerLight) this.playerLight.position.set(focus.x, eyeY + 0.6, focus.z);
      this.updateZoneAtmosphere(dt, focus.x, false);
      this.updateAmbientAtmosphere(dt, focus.x);
    }

    this.updateParticles(dt);
    this.updateFloaters(dt);
    this.renderFrame();
  }

  updateZoneAtmosphere(dt, focusX, inLobby = false) {
    let fogHex = 0x160e12, fogDens = 0.0135, hemiHex = 0xffe7cb, groundHex = 0x261a2c, dirHex = 0xffebd0;
    if (inLobby) { fogHex = 0x120b11; fogDens = 0.012; }
    else if (focusX < -104) { fogHex = 0x160e12; }
    else if (focusX < -56) { fogHex = 0x19120c; hemiHex = 0xffdfb0; groundHex = 0x2e2116; }
    else if (focusX < -8) { fogHex = 0x091714; fogDens = 0.0155; hemiHex = 0xc6f7dc; groundHex = 0x102820; dirHex = 0xbef5db; }
    else if (focusX < 42) { fogHex = 0x160c1f; fogDens = 0.0145; hemiHex = 0xe8c7ff; groundHex = 0x241436; dirHex = 0xe6ccff; }
    else if (focusX < 92) { fogHex = 0x0c1220; fogDens = 0.0145; hemiHex = 0xc7dfff; groundHex = 0x182138; dirHex = 0xc9e4ff; }
    else { fogHex = 0x210908; fogDens = 0.014; hemiHex = 0xffc69e; groundHex = 0x3b120e; dirHex = 0xffb382; }

    const k = Math.min(1, dt * 1.8);
    this.targetFogColor.setHex(fogHex);
    this.scene.fog.color.lerp(this.targetFogColor, k);
    this.scene.background.lerp(this.targetFogColor, k);
    this.scene.fog.density += (fogDens - this.scene.fog.density) * k;
    if (this.hemiLight) {
      this.targetHemiColor.setHex(hemiHex);
      this.targetHemiGround.setHex(groundHex);
      this.hemiLight.color.lerp(this.targetHemiColor, k);
      this.hemiLight.groundColor.lerp(this.targetHemiGround, k);
    }
    if (this.dirLight) {
      this.targetDirColor.setHex(dirHex);
      this.dirLight.color.lerp(this.targetDirColor, k);
    }
  }

  updateAmbientAtmosphere(dt, focusX = null) {
    const cx = focusX !== null ? focusX : this.camTarget.x;
    for (const zl of this.zoneLights) zl.visible = Math.abs(zl.position.x - cx) < this.maxLightDist;
    for (const t of this.torchLights) {
      const near = Math.abs(t.light.position.x - cx) < this.maxLightDist - 6;
      t.light.visible = near;
      if (near) t.light.intensity = t.base + Math.sin(this.time * 11 + t.phase) * 1.8;
    }
    for (const a of this.animatedSprites) {
      const idx = Math.floor(this.time * a.speed) % a.frames.length;
      a.sprite.material.map = a.frames[idx];
    }
    if (this.dustPoints && this.dustPoints.visible) {
      const attr = this.dustPoints.geometry.attributes.position;
      const arr = attr.array;
      for (let i = 0; i < this.dustSpeeds.length; i++) {
        arr[i * 3 + 1] += this.dustSpeeds[i] * dt * 0.6;
        if (arr[i * 3 + 1] > 9.2) arr[i * 3 + 1] = 0.5;
      }
      attr.needsUpdate = true;
    }
    if (this.emberPoints && this.emberPoints.visible) {
      const attr = this.emberPoints.geometry.attributes.position;
      const arr = attr.array;
      for (let i = 0; i < this.emberSpeed.length; i++) {
        arr[i * 3 + 1] += this.emberSpeed[i] * dt;
        arr[i * 3] = this.emberBaseX[i] + Math.sin(this.time * 1.9 + i * 0.7) * 0.55;
        if (arr[i * 3 + 1] > 9.4) arr[i * 3 + 1] = 0.25;
      }
      attr.needsUpdate = true;
    }
    for (const r of this.godRays) {
      if (r.mesh.visible) r.mat.opacity = r.base * (0.82 + Math.sin(this.time * 1.2 + r.phase) * 0.22);
    }
    for (const fl of this.flashLights) {
      if (fl.life > 0) {
        fl.life = Math.max(0, fl.life - dt);
        fl.light.intensity = fl.base * (fl.life / fl.maxLife);
        if (fl.life <= 0) fl.light.visible = false;
      }
    }
  }

  createHazardMesh(hz) {
    const g = new THREE.Group();
    const color = hz.color || 0xff3b30;
    if (hz.shape === 'beam') {
      const len = hz.length || 15;
      const wid = hz.width || 2.6;
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(wid, len),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.z = len / 2;
      g.add(beam);
      return g;
    }
    if (hz.shape === 'cone') {
      const r = hz.radius || 7;
      const arc = hz.arc || 1.2;
      const cone = new THREE.Mesh(
        new THREE.CircleGeometry(r, 20, -arc / 2 - Math.PI / 2, arc),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
      );
      cone.rotation.x = -Math.PI / 2;
      const rim = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.22, r, 20, 1, -arc / 2 - Math.PI / 2, arc),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      rim.rotation.x = -Math.PI / 2;
      g.add(cone, rim);
      return g;
    }
    const r = hz.radius || 3.5;
    const border = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.1, r - 0.2), r, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    border.rotation.x = -Math.PI / 2;
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(r, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: hz.kind === 'heal' ? 0.28 : 0.22 })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = -0.01;
    g.add(border, fill);
    g.userData.fill = fill;
    return g;
  }

  createLootDropMesh(drop) {
    const g = new THREE.Group();
    const rar = RARITIES[drop.rarity] || RARITIES.common;
    const hex = drop.kind === 'flask' ? '#58e86b' : rar.color;
    const col = new THREE.Color(hex).getHex();

    const icon = createPixelSprite(getLootTexture(drop.kind === 'flask' ? 'flask' : (drop.slot || 'weapon'), hex), 1.15, 1.15);
    icon.position.y = 0.25;
    g.add(icon);
    g.userData.icon = icon;

    const beamH = drop.rarity === 'legendary' ? 9 : (drop.rarity === 'epic' ? 6.5 : 4);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.36, beamH, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = beamH / 2;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 16),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    g.add(beam, ring);
    return g;
  }

  updateWorldTag(key, x, y, z, opts = {}) {
    let el = this.worldTags.get(key);
    if (!el) {
      el = document.createElement('div');
      if (opts.onClick) el.addEventListener('click', (e) => { e.stopPropagation(); el._onClick?.(); });
      this.overlayEl.appendChild(el);
      this.worldTags.set(key, el);
    }
    el.className = opts.cls || 'world-station-tag';
    el.textContent = opts.text || '';
    if (opts.color) { el.style.color = opts.color; el.style.borderColor = opts.color; }
    el._onClick = opts.onClick || null;

    const pos = new THREE.Vector3(x, y, z).project(this.camera);
    if (pos.z > 1 || pos.x < -1.1 || pos.x > 1.1 || pos.y < -1.1 || pos.y > 1.1) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    el.style.left = `${(pos.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-pos.y * 0.5 + 0.5) * window.innerHeight}px`;
  }

  spawnBurst(x, y, z, color = 0xff9933, count = 12) {
    const hex = `#${new THREE.Color(color).getHexString()}`;
    if (this.flashEnabled) {
      const slot = this.flashLights.find((f) => f.life <= 0) || this.flashLights[0];
      if (slot) {
        slot.light.color.setHex(color);
        slot.light.position.set(x, Math.max(1.1, y), z);
        slot.light.intensity = slot.base;
        slot.light.visible = true;
        slot.life = slot.maxLife;
      }
    }

    // 1. Onda expansiva pixel-art en el suelo
    const ringMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.4),
      new THREE.MeshBasicMaterial({ map: getVfxTexture('ring', hex), transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(x, 0.14, z);
    this.scene.add(ringMesh);
    this.vfxAnims.push({ mesh: ringMesh, life: 0.34, maxLife: 0.34, startScale: 0.9, endScale: count >= 14 ? 4.4 : 2.8, isRing: true });

    // 2. Destello/corte pixel-art en el aire
    const sparkKind = count >= 12 ? 'spark' : 'slash';
    const sp = createPixelSprite(getVfxTexture(sparkKind, hex), 2.1, 2.1);
    sp.center.set(0.5, 0.5);
    sp.position.set(x, Math.max(1.0, y), z);
    this.scene.add(sp);
    this.vfxAnims.push({ mesh: sp, life: 0.28, maxLife: 0.28, startScale: 1.5, endScale: 3.1, isRing: false });

    // 3. Píxeles/chispas con física
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 6.0;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: Math.cos(a) * spd, vy: 3.2 + Math.random() * 5.0, vz: Math.sin(a) * spd, life: 0.42 + Math.random() * 0.32 });
    }
  }

  spawnAttackVfx(ev) {
    const kind = ev.kind || 'rat_slash';
    const x = ev.x || 0;
    const z = ev.z || 0;
    const angle = ev.angle || 0;
    const radius = ev.radius || 3.5;
    const color = ev.color || 0xffcc55;
    const hex = `#${new THREE.Color(color).getHexString()}`;

    if (this.flashEnabled) {
      const slot = this.flashLights.find((f) => f.life <= 0) || this.flashLights[0];
      if (slot) {
        slot.light.color.setHex(color);
        slot.light.position.set(x, 2.0, z);
        slot.light.intensity = slot.base * 1.2;
        slot.light.visible = true;
        slot.life = slot.maxLife;
      }
    }

    if (kind === 'broom_sweep') {
      // Gran barrido horizontal giratorio de la escoba de Fake Jimmy!
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.45, z);
      const startRot = angle - 0.95;
      const endRot = angle + 0.95;
      pivot.rotation.y = startRot;

      const mat = new THREE.MeshBasicMaterial({
        map: getVfxTexture('broom_sweep', hex),
        transparent: true, opacity: 0.96, depthWrite: false, side: THREE.DoubleSide
      });
      const arcPlane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.35, radius * 0.72), mat);
      arcPlane.rotation.x = -Math.PI / 2;
      arcPlane.position.z = radius * 0.56;
      pivot.add(arcPlane);
      this.scene.add(pivot);
      this.vfxAnims.push({
        mesh: pivot, mat, life: 0.34, maxLife: 0.34,
        startScale: 0.85, endScale: 1.25, sweepStart: startRot, sweepEnd: endRot
      });

      // Chispas y polvo de escoba saliendo en abanico
      for (let i = 0; i < 16; i++) {
        const a = angle + (Math.random() - 0.5) * 1.7;
        const spd = 4.5 + Math.random() * 8.5;
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.28, 0.28),
          new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? color : 0xfff2b0 })
        );
        m.position.set(x + Math.sin(a) * 1.5, 0.9, z + Math.cos(a) * 1.5);
        this.scene.add(m);
        this.particles.push({ mesh: m, vx: Math.sin(a) * spd, vy: 2.2 + Math.random() * 4.2, vz: Math.cos(a) * spd, life: 0.45 + Math.random() * 0.25 });
      }
    } else if (kind === 'broom_slam') {
      // Impacto sísmico con grietas pixel-art en el suelo + onda expansiva
      const mat = new THREE.MeshBasicMaterial({
        map: getVfxTexture('broom_slam', hex),
        transparent: true, opacity: 0.96, depthWrite: false, side: THREE.DoubleSide
      });
      const slamMesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.1, radius * 2.1), mat);
      slamMesh.rotation.x = -Math.PI / 2;
      slamMesh.position.set(x, 0.16, z);
      this.scene.add(slamMesh);
      this.vfxAnims.push({ mesh: slamMesh, mat, life: 0.52, maxLife: 0.52, startScale: 0.35, endScale: 1.22, spinSpeed: 1.2 });

      const ringMat = new THREE.MeshBasicMaterial({
        map: getVfxTexture('ring', '#fff0a8'),
        transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.0, radius * 2.0), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.20, z);
      this.scene.add(ring);
      this.vfxAnims.push({ mesh: ring, mat: ringMat, life: 0.40, maxLife: 0.40, startScale: 0.25, endScale: 1.38 });
    } else if (kind === 'rat_slash' || kind === 'cross_slash') {
      // Corte direccional rápido del arma de la rata
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.05, z);
      const startRot = angle - 0.72;
      const endRot = angle + 0.72;
      pivot.rotation.y = startRot;

      const mat = new THREE.MeshBasicMaterial({
        map: getVfxTexture(kind, hex),
        transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide
      });
      const sz = Math.max(2.3, radius * 0.95);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.z = Math.max(1.2, radius * 0.52);
      pivot.add(plane);
      this.scene.add(pivot);
      this.vfxAnims.push({
        mesh: pivot, mat, life: 0.24, maxLife: 0.24,
        startScale: 0.78, endScale: 1.22, sweepStart: startRot, sweepEnd: endRot
      });

      // Chispas direccionales
      for (let i = 0; i < 7; i++) {
        const a = angle + (Math.random() - 0.5) * 1.1;
        const spd = 4.0 + Math.random() * 5.0;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? color : 0xffffff }));
        m.position.set(x + Math.sin(a) * 1.0, 1.0, z + Math.cos(a) * 1.0);
        this.scene.add(m);
        this.particles.push({ mesh: m, vx: Math.sin(a) * spd, vy: 2.0 + Math.random() * 2.5, vz: Math.cos(a) * spd, life: 0.30 + Math.random() * 0.15 });
      }
    } else if (kind === 'spin_slash') {
      // Torbellino 360° giratorio (Tanque / Pícaro)
      const mat = new THREE.MeshBasicMaterial({
        map: getVfxTexture('broom_slam', hex),
        transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.0, radius * 2.0), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.85, z);
      this.scene.add(mesh);
      this.vfxAnims.push({ mesh, mat, life: 0.38, maxLife: 0.38, startScale: 0.45, endScale: 1.18, spinSpeed: 13.0 });
    } else if (kind === 'magic_burst') {
      // Destello rúnico al lanzar hechizo
      const sp = createPixelSprite(getVfxTexture('magic_burst', hex), 2.4, 2.4);
      sp.center.set(0.5, 0.5);
      sp.position.set(x, 1.25, z);
      this.scene.add(sp);
      this.vfxAnims.push({ mesh: sp, mat: sp.material, life: 0.32, maxLife: 0.32, startScale: 0.8, endScale: 2.6, spriteSpin: 9.0 });
    } else if (kind === 'heal_pillar') {
      // Columna de luz curativa + chispas ascendentes
      const sp = createPixelSprite(getVfxTexture('heal_pillar', hex), Math.max(2.6, radius * 0.75), 4.2);
      sp.position.set(x, 0.1, z);
      this.scene.add(sp);
      this.vfxAnims.push({ mesh: sp, mat: sp.material, life: 0.55, maxLife: 0.55, startScale: 0.9, endScale: 1.25, riseSpeed: 1.6 });

      const ringMat = new THREE.MeshBasicMaterial({
        map: getVfxTexture('ring', hex),
        transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.9, radius * 1.9), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.15, z);
      this.scene.add(ring);
      this.vfxAnims.push({ mesh: ring, mat: ringMat, life: 0.50, maxLife: 0.50, startScale: 0.35, endScale: 1.15 });
    }
  }

  updateParticles(dt) {
    for (let i = this.vfxAnims.length - 1; i >= 0; i--) {
      const v = this.vfxAnims[i];
      v.life -= dt;
      if (v.life <= 0) { this.scene.remove(v.mesh); this.vfxAnims.splice(i, 1); continue; }
      const t = 1 - v.life / v.maxLife;
      const sc = v.startScale + (v.endScale - v.startScale) * t;
      v.mesh.scale.set(sc, sc, v.mesh.isGroup ? sc : 1);
      if (v.sweepStart !== undefined && v.sweepEnd !== undefined) {
        v.mesh.rotation.y = v.sweepStart + (v.sweepEnd - v.sweepStart) * Math.min(1, t * 1.25);
      }
      if (v.spinSpeed) v.mesh.rotation.z += v.spinSpeed * dt;
      if (v.spriteSpin && v.mat) v.mat.rotation += v.spriteSpin * dt;
      if (v.riseSpeed) v.mesh.position.y += v.riseSpeed * dt;
      const targetMat = v.mat || v.mesh.material;
      if (targetMat) targetMat.opacity = Math.max(0, 1 - t * t);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.mesh); this.particles.splice(i, 1); continue; }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.1, p.life * 1.6));
    }
  }

  spawnFloater(x, y, z, text, kind = 'dmg') {
    const el = document.createElement('div');
    el.className = `world-floater ${kind}`;
    el.textContent = text;
    this.overlayEl.appendChild(el);
    this.floaters.push({ el, pos: new THREE.Vector3(x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.8), life: 1.0, maxLife: 1.0 });
  }

  updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) { f.el.remove(); this.floaters.splice(i, 1); continue; }
      f.pos.y += dt * 1.9;
      const p = f.pos.clone().project(this.camera);
      if (p.z > 1) f.el.style.display = 'none';
      else {
        f.el.style.display = 'block';
        f.el.style.left = `${(p.x * 0.5 + 0.5) * window.innerWidth}px`;
        f.el.style.top = `${(-p.y * 0.5 + 0.5) * window.innerHeight}px`;
        f.el.style.opacity = `${Math.min(1, f.life * 1.7)}`;
      }
    }
  }

  updateNameplate(key, name, hp, maxHp, x, y, z, opts = {}) {
    let el = this.nameplates.get(key);
    if (!el) {
      el = document.createElement('div');
      el.className = `world-nameplate ${opts.isPlayer ? 'player' : 'enemy'} ${opts.isSelf ? 'self' : ''} ${opts.elite ? 'elite' : ''}`;
      el.innerHTML = `<div class="np-name"></div><div class="np-bar"><div class="np-fill"></div></div>`;
      this.overlayEl.appendChild(el);
      this.nameplates.set(key, el);
    }
    const pos = new THREE.Vector3(x, y, z).project(this.camera);
    if (pos.z > 1 || pos.x < -1.1 || pos.x > 1.1 || pos.y < -1.1 || pos.y > 1.1) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    el.style.left = `${(pos.x * 0.5 + 0.5) * window.innerWidth}px`;
    el.style.top = `${(-pos.y * 0.5 + 0.5) * window.innerHeight}px`;
    el.querySelector('.np-name').textContent = opts.downed
      ? (opts.isSelf ? `💀 ${name} (CAÍDO)` : `💀 ${name} [E Revivir]`)
      : (opts.stunned ? `💫 ${name}` : name);
    el.querySelector('.np-fill').style.width = `${Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100))}%`;
  }

  removeNameplate(key) {
    const el = this.nameplates.get(key);
    if (el) { el.remove(); this.nameplates.delete(key); }
  }

  clearAllDynamicVisuals() {
    for (const m of this.playerMeshes.values()) this.scene.remove(m.mesh);
    for (const m of this.enemyMeshes.values()) this.scene.remove(m);
    for (const m of this.projectileMeshes.values()) this.scene.remove(m);
    for (const m of this.hazardMeshes.values()) this.scene.remove(m);
    for (const m of this.lootMeshes.values()) this.scene.remove(m);
    for (const m of this.summonMeshes.values()) this.scene.remove(m);
    for (const el of this.nameplates.values()) el.remove();
    for (const el of this.worldTags.values()) el.remove();
    this.playerMeshes.clear();
    this.enemyMeshes.clear();
    this.projectileMeshes.clear();
    this.hazardMeshes.clear();
    this.lootMeshes.clear();
    this.summonMeshes.clear();
    this.nameplates.clear();
    this.worldTags.clear();
    if (this.aimIndicator) this.aimIndicator.visible = false;
    if (this.targetRing) this.targetRing.visible = false;
  }
}
