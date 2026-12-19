// ============================================================================
// RENDERIZADOR 3D ESTILO DIABLO (THREE.JS · CÁMARA ISOMÉTRICA · VFX · TELEGRAPHS)
// ============================================================================

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  BOLLO_ALTAR_POS,
  DUNGEON_GATES,
  INTERACTABLES,
  SOLID_PROP_PLACEMENTS,
  WORLD_BOUNDS,
  WORLD_OBSTACLES
} from '../data/dungeon.js';
import { RARITIES } from '../data/items.js';
import {
  createBolloDePanMesh,
  createEnemyMesh,
  createRatMesh,
  createSummonRatMesh
} from './proceduralModels.js';
import { propLib } from './propLibrary.js';

export class SceneManager {
  constructor(canvas, overlayEl) {
    this.canvas = canvas;
    this.overlayEl = overlayEl;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c080c);
    this.scene.fog = new THREE.FogExp2(0x100a0e, 0.0145);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 190);
    this.camZoom = 23;
    this.camTarget = new THREE.Vector3(-82, 0, 0);
    this.shakeMag = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.raycaster = new THREE.Raycaster();
    this.floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.mouseNdc = new THREE.Vector2(0, 0);
    this.cursorWorld = new THREE.Vector3(-40, 0, 0);

    // Colecciones vivas sincronizadas
    this.playerMeshes = new Map();
    this.enemyMeshes = new Map();
    this.gateMeshes = new Map();
    this.chestMeshes = new Map();
    this.projectileMeshes = new Map();
    this.hazardMeshes = new Map();
    this.lootMeshes = new Map();
    this.summonMeshes = new Map();
    this.particles = [];
    this.floaters = [];
    this.nameplates = new Map();
    this.worldTags = new Map();
    this.onLootTagClick = null;
    this.onChestTagClick = null;

    // Pedestal 3D en vivo para pantalla de selección de personaje (Lobby Diablo/WoW)
    this.lobbyPreviewMesh = null;
    this.lobbyPreviewKey = '';
    this.lobbyStageGroup = null;
    this.lobbyDragYaw = 0.18;
    this.lobbyDragging = false;
    this.lobbyLastDragX = 0;
    this.lobbySpot = null;
    this.torchLights = [];
    this.zoneLights = [];
    this.godRays = [];
    this.mistPlanes = [];
    this.dustPoints = null;
    this.emberPoints = null;
    this.flashLights = [];
    this.playerLight = null;
    this.hemiLight = null;
    this.dirLight = null;
    this.targetFogColor = new THREE.Color(0x160e12);
    this.targetHemiColor = new THREE.Color(0xffe7cb);
    this.targetHemiGround = new THREE.Color(0x261a2c);
    this.targetDirColor = new THREE.Color(0xffebd0);

    this.time = 0;
    this.quality = 'high';
    this.useComposer = true;
    this.maxLightDist = 42;
    this.enemyCullDist = 48;
    this.envTexture = null;
    this.setupEnvironmentAndComposer();
    this.setupLighting();
    this.buildKitchenDungeon();
    this.populateCc0Props();
    this.buildLobbyStage();
    this.buildAmbientEmbers();
    this.buildVolumetricGodRays();
    this.buildGroundMist();
    this.buildCursorReticle();
    this.buildAimAndTargetIndicators();

    window.addEventListener('resize', () => this.onResize());
    // Arrastre 360° para girar la rata héroe en el Lobby
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.lobbyStageGroup?.visible && e.button === 0) {
        this.lobbyDragging = true;
        this.lobbyLastDragX = e.clientX;
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.lobbyDragging) {
        const dx = e.clientX - this.lobbyLastDragX;
        this.lobbyLastDragX = e.clientX;
        this.lobbyDragYaw += dx * 0.014;
      }
    });
    window.addEventListener('pointerup', () => { this.lobbyDragging = false; });
  }

  setupEnvironmentAndComposer() {
    // PMREM RoomEnvironment para reflejos metálicos reales en armaduras, cadenas, escudos y baldosas
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const room = new RoomEnvironment();
      this.envTexture = pmrem.fromScene(room, 0.04).texture;
      this.scene.environment = this.envTexture;
      this.scene.environmentIntensity = 0.52;
      pmrem.dispose();
    } catch (err) {
      console.warn('[SceneManager] PMREM no disponible:', err);
    }

    // Post-processing con Bloom HDR sutil (antorchas, ojos, hechizos, haces de loot legendario)
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(window.innerWidth / 2), Math.floor(window.innerHeight / 2)),
        0.34,
        0.45,
        0.82
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch (err) {
      console.warn('[SceneManager] Composer fallback a WebGLRenderer:', err);
      this.composer = null;
    }
  }

  renderFrame() {
    if (this.composer && this.useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // Calidad gráfica: 'high' | 'medium' | 'low' (optimizado para laptops y GPU integrada)
  setQuality(level) {
    const q = ['high', 'medium', 'low'].includes(level) ? level : 'high';
    this.quality = q;
    const low = q === 'low';
    const med = q === 'medium';
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, low ? 0.75 : (med ? 1.0 : 1.25)));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.composer) this.composer.setSize(window.innerWidth, window.innerHeight);
    this.useComposer = q === 'high';
    this.renderer.shadowMap.enabled = q === 'high';
    if (this.dirLight) this.dirLight.castShadow = q === 'high';
    if (this.envTexture) this.scene.environment = low ? null : this.envTexture;
    this.maxLightDist = low ? 22 : (med ? 30 : 42);
    this.enemyCullDist = low ? 34 : (med ? 40 : 48);
    for (const r of this.godRays) r.mesh.visible = q === 'high';
    for (const m of this.mistPlanes) m.mesh.visible = q === 'high';
    if (this.dustPoints) this.dustPoints.visible = !low;
    if (this.emberPoints) this.emberPoints.visible = !low;
    for (const fl of this.flashLights) {
      if (low) { fl.light.visible = false; fl.life = 0; }
    }
    this.flashEnabled = q === 'high';
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.composer) {
      this.composer.setSize(window.innerWidth, window.innerHeight);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.floor(window.innerWidth / 2), Math.floor(window.innerHeight / 2));
    }
  }

  setupLighting() {
    const hemi = new THREE.HemisphereLight(0xffe7cb, 0x261a2c, 0.96);
    this.scene.add(hemi);
    this.hemiLight = hemi;

    const dir = new THREE.DirectionalLight(0xffebd0, 1.55);
    dir.position.set(18, 44, 24);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -64;
    dir.shadow.camera.right = 64;
    dir.shadow.camera.top = 36;
    dir.shadow.camera.bottom = -36;
    dir.shadow.bias = -0.0005;
    this.scene.add(dir);
    this.dirLight = dir;

    // Luz de antorcha dinámica que sigue al héroe local
    const playerLight = new THREE.PointLight(0xffc97d, 8.5, 13, 1.35);
    playerLight.position.set(-86, 2.4, 0);
    this.scene.add(playerLight);
    this.playerLight = playerLight;

    // Pool de 3 luces transitorias para destellos de hechizos, críticos y slams
    for (let i = 0; i < 3; i++) {
      const fl = new THREE.PointLight(0xff9933, 0, 16, 1.4);
      fl.visible = false;
      this.scene.add(fl);
      this.flashLights.push({ light: fl, life: 0, maxLife: 0.28, base: 16 });
    }

    // Luces cálidas de cocina a lo largo de las 5 salas (192m!)
    const hubLight = new THREE.PointLight(0xffa44a, 22, 34, 1.3);
    hubLight.position.set(-80, 5.2, 2.0);
    this.scene.add(hubLight);
    this.hubLight = hubLight;

    const lobbyFill = new THREE.PointLight(0xffe9cc, 14, 22, 1.4);
    lobbyFill.position.set(-79, 4.0, 6.2);
    this.scene.add(lobbyFill);

    const bodegaLight = new THREE.PointLight(0xffd796, 18, 38, 1.3);
    bodegaLight.position.set(-47, 10.5, 0);
    this.scene.add(bodegaLight);

    const sinkLight = new THREE.PointLight(0x9be8b8, 16, 38, 1.3);
    sinkLight.position.set(-6, 10.5, 0);
    this.scene.add(sinkLight);

    const islandLight = new THREE.PointLight(0x9be0ff, 18, 38, 1.3);
    islandLight.position.set(34, 10.5, 0);
    this.scene.add(islandLight);

    // Luz infernal del Horno gigante detrás de Fake Jimmy
    const ovenLight = new THREE.PointLight(0xff5e24, 30, 48, 1.15);
    ovenLight.position.set(92, 6.0, 0);
    this.scene.add(ovenLight);
    this.ovenLight = ovenLight;

    const bossArenaLight = new THREE.PointLight(0xffcf94, 22, 42, 1.25);
    bossArenaLight.position.set(76, 11.5, 2.5);
    this.scene.add(bossArenaLight);

    this.zoneLights.push(hubLight, lobbyFill, bodegaLight, sinkLight, islandLight, ovenLight, bossArenaLight);

    // Rim light azul frío estilo Blizzard (WoW/Diablo) para recortar siluetas de personajes
    const rimLight = new THREE.DirectionalLight(0x5da4ff, 1.15);
    rimLight.position.set(-25, 22, -26);
    this.scene.add(rimLight);
  }

  buildCursorReticle() {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    outer.rotation.x = -Math.PI / 2;
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 12),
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

    // Texturas PBR reales 1K CC0 de Poly Haven (Color + Normal + Roughness!)
    const floorMat = propLib.loadPbrMaterial('floor_tiles', {
      repeatX: 26, repeatY: 8, tint: 0xd9c7b5, normalScale: 1.25, roughness: 0.78, metalness: 0.1
    });
    const wallMat = propLib.loadPbrMaterial('wall_stone', {
      repeatX: 22, repeatY: 2.3, tint: 0xc2aca2, normalScale: 1.4, roughness: 0.88, metalness: 0.05
    });
    const pillarMat = propLib.loadPbrMaterial('wall_stone', {
      repeatX: 1.2, repeatY: 2.6, tint: 0xbda397, normalScale: 1.35, roughness: 0.86, metalness: 0.08
    });
    const woodMat = propLib.loadPbrMaterial('wood_planks', {
      repeatX: 2.2, repeatY: 1.6, tint: 0xd1b39b, normalScale: 1.2, roughness: 0.85, metalness: 0.05
    });
    const counterWallMat = propLib.loadPbrMaterial('wood_planks', {
      repeatX: 16, repeatY: 1.6, tint: 0xbda08c, normalScale: 1.15, roughness: 0.82, metalness: 0.08
    });
    const metalMat = propLib.loadPbrMaterial('metal_oven', {
      repeatX: 2.5, repeatY: 2.0, tint: 0xaab0b8, normalScale: 1.1, roughness: 0.55, metalness: 0.65
    });
    const marbleMat = propLib.loadPbrMaterial('floor_tiles', {
      repeatX: 2.4, repeatY: 1.8, tint: 0xe3dcd5, normalScale: 0.65, roughness: 0.38, metalness: 0.18
    });

    // Piso principal con relieve PBR real de baldosas
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Paredes perimetrales (ladrillo PBR + mesada gigante al norte)
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(w, 14, 2), wallMat);
    northWall.position.set(0, 7, WORLD_BOUNDS.minZ - 1.5);
    northWall.receiveShadow = true;
    this.scene.add(northWall);

    // Zócalo / mesada base al fondo (sobre ella montamos electrodomésticos gigantes CC0 de KayKit)
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(w - 6, 4.5, 4.2), counterWallMat);
    counterBase.position.set(0, 2.25, WORLD_BOUNDS.minZ - 2.4);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(w - 5, 0.65, 5.0), marbleMat);
    counterTop.position.set(0, 4.8, WORLD_BOUNDS.minZ - 2.2);
    this.scene.add(counterBase, counterTop);

    // Horno infernal gigante detrás de Fake Jimmy (Este)
    const ovenFrame = new THREE.Mesh(new THREE.BoxGeometry(4, 15, 24), metalMat);
    ovenFrame.position.set(WORLD_BOUNDS.maxX + 2.2, 7.5, 0);
    const ovenGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7.5),
      new THREE.MeshBasicMaterial({ color: 0xff6224, side: THREE.DoubleSide })
    );
    ovenGlow.rotation.y = -Math.PI / 2;
    ovenGlow.position.set(WORLD_BOUNDS.maxX + 0.1, 5.5, 0);
    this.scene.add(ovenFrame, ovenGlow);

    // Muro oeste y reja del desagüe (entrada de las ratas)
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(2, 12, d), wallMat);
    westWall.position.set(WORLD_BOUNDS.minX - 1.5, 6, 0);
    this.scene.add(westWall);

    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.5, 16), metalMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(WORLD_BOUNDS.minX - 0.3, 3.2, 0);
    this.scene.add(pipe);

    // Muro bajo al sur
    const southTrim = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 1.5), counterWallMat);
    southTrim.position.set(0, 0.6, WORLD_BOUNDS.maxZ + 1.2);
    this.scene.add(southTrim);

    // Obstáculos colisionables con texturas PBR reales
    for (const ob of WORLD_OBSTACLES) {
      let material = counterWallMat;
      if (ob.kind === 'crate') material = woodMat;
      if (ob.kind === 'island') material = marbleMat;
      if (ob.kind === 'pillar') material = pillarMat;
      if (ob.kind === 'oven_wall') material = wallMat;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(ob.hw * 2, ob.height, ob.hd * 2), material);
      mesh.position.set(ob.x, ob.height / 2, ob.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Antorcha / Brasero vivo sobre pilares altos
      if (ob.kind === 'pillar') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(ob.hw * 2.25, 0.45, ob.hd * 2.25), metalMat);
        cap.position.set(ob.x, ob.height + 0.22, ob.z);
        this.scene.add(cap);
        this.addTorchLight(ob.x, ob.height + 2.2, ob.z, 0xff9436, 16, 20);
      }
    }

    // Marcas doradas sutiles en el suelo guiando hacia el Este (Fake Jimmy!)
    const pathMat = new THREE.MeshBasicMaterial({ color: 0xf0be59, side: THREE.DoubleSide, transparent: true, opacity: 0.22 });
    for (let px = -72; px <= 64; px += 12) {
      const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.8, 3), pathMat);
      chevron.rotation.x = Math.PI / 2;
      chevron.rotation.z = -Math.PI / 2;
      chevron.position.set(px, 0.05, 0);
      this.scene.add(chevron);
    }

    // Compuertas de energía / rejas de horno entre salas
    for (const gate of DUNGEON_GATES) {
      const group = new THREE.Group();
      const barMat = new THREE.MeshStandardMaterial({
        color: 0xff5a36,
        emissive: 0xcc2b12,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.56
      });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.5, gate.hd * 2), barMat);
      wall.position.y = 2.75;
      group.add(wall);
      for (let i = -3; i <= 3; i++) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.2, 8), metalMat);
        bar.position.set(0, 3.1, i * 2.1);
        group.add(bar);
      }
      group.position.set(gate.x, 0, gate.z);
      this.scene.add(group);
      this.gateMeshes.set(gate.id, group);
    }

    // Estaciones interactivas y cofres (se enriquecen con GLB/GLTF reales de KayKit)
    for (const it of INTERACTABLES) {
      if (it.kind === 'anvil') {
        const g = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 1.1), metalMat);
        base.position.y = 0.5;
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 1.2), metalMat);
        top.position.y = 1.15;
        const rune = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.07, 8, 28), new THREE.MeshBasicMaterial({ color: 0xa475ff }));
        rune.rotation.x = Math.PI / 2;
        rune.position.y = 0.08;
        g.add(base, top, rune);
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
      } else if (it.kind === 'guildbank') {
        const g = new THREE.Group();
        const fbBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.4), woodMat);
        fbBox.position.y = 0.65;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.25, 1.5), new THREE.MeshStandardMaterial({ color: 0xe3b142, metalness: 0.72, roughness: 0.3 }));
        trim.position.y = 1.1;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.07, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd054 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.08;
        g.add(fbBox, trim, ring);
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
        propLib.spawn('chest_gold', { height: 1.7, rotY: Math.PI / 2 }).then((m) => {
          if (m) { fbBox.visible = false; trim.visible = false; g.add(m); }
        });
      } else if (it.kind === 'campfire') {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0x69e07a, transparent: true, opacity: 0.48 }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05;
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.5, 8), new THREE.MeshBasicMaterial({ color: 0xff9436 }));
        flame.position.y = 0.75;
        const core = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0xffe680 }));
        core.position.y = 0.52;
        g.add(ring, flame, core);
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
        this.campfireFlame = flame;
      } else if (it.kind === 'chest') {
        const g = new THREE.Group();
        const fbBody = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1.1), woodMat);
        fbBody.position.y = 0.45;
        const lid = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.35, 1.16), new THREE.MeshStandardMaterial({ color: 0xd9a136, metalness: 0.65, roughness: 0.3 }));
        lid.position.y = 1.05;
        g.add(fbBody, lid);

        // Indicador luminoso dorado pulsante para cofres sin abrir (estilo Diablo!)
        const chestRing = new THREE.Mesh(
          new THREE.RingGeometry(1.15, 1.44, 32),
          new THREE.MeshBasicMaterial({ color: 0xffd24c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        chestRing.rotation.x = -Math.PI / 2;
        chestRing.position.y = 0.06;
        const chestBeam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.72, 6.5, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xffcb52, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
        );
        chestBeam.position.y = 3.25;
        const chestLight = new THREE.PointLight(0xffcb52, 9, 12, 1.4);
        chestLight.position.y = 1.8;
        g.add(chestRing, chestBeam, chestLight);

        g.userData.lid = lid;
        g.userData.chestRing = chestRing;
        g.userData.chestBeam = chestBeam;
        g.userData.chestLight = chestLight;
        g.position.set(it.x, 0, it.z);
        this.scene.add(g);
        this.chestMeshes.set(it.id, g);
        const key = it.id === 'chest_z4b' ? 'chest_gold' : 'chest';
        propLib.spawn(key, { height: 1.55, rotY: Math.PI }).then((m) => {
          if (m) { fbBody.visible = false; g.add(m); g.userData.lid = null; g.userData.realChest = m; }
        });
      }
    }

    // EL BOLLO DE PAN SAGRADO esperando detrás de Fake Jimmy!
    this.bolloMesh = createBolloDePanMesh();
    this.bolloMesh.position.set(BOLLO_ALTAR_POS.x, 0, BOLLO_ALTAR_POS.z);
    this.scene.add(this.bolloMesh);
  }

  addTorchLight(x, y, z, color = 0xff9234, intensity = 14, distance = 18) {
    const light = new THREE.PointLight(color, intensity, distance, 1.35);
    light.position.set(x, y, z);
    this.scene.add(light);
    this.torchLights.push({ light, base: intensity, phase: Math.random() * 10 });
  }

  createSoftParticleTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,244,210,0.85)');
    g.addColorStop(0.65, 'rgba(255,190,110,0.22)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  createGodRayTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    const v = ctx.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    v.addColorStop(0.20, 'rgba(255,255,255,0.52)');
    v.addColorStop(0.65, 'rgba(255,255,255,0.24)');
    v.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 128, 256);
    // Suavizar bordes laterales
    ctx.globalCompositeOperation = 'destination-in';
    const h = ctx.createLinearGradient(0, 0, 128, 0);
    h.addColorStop(0.0, 'rgba(0,0,0,0)');
    h.addColorStop(0.32, 'rgba(0,0,0,1)');
    h.addColorStop(0.68, 'rgba(0,0,0,1)');
    h.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, 128, 256);
    return new THREE.CanvasTexture(c);
  }

  buildAmbientEmbers() {
    const spriteTex = this.createSoftParticleTexture();

    // 1. ~140 motas de polvo / esporas flotando suavemente por las 5 zonas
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
      dustSpeeds[i] = 0.2 + Math.random() * 0.5;
      if (x < -26) c.setHex(0xffd79e);
      else if (x < 14) c.setHex(0x88f2b8);
      else if (x < 56) c.setHex(0x9bd4ff);
      else c.setHex(0xff9a5c);
      dustCol[i * 3] = c.r;
      dustCol[i * 3 + 1] = c.g;
      dustCol[i * 3 + 2] = c.b;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.42,
      map: spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.dustSpeeds = dustSpeeds;
    this.scene.add(this.dustPoints);

    // 2. ~65 brasas incandescentes alrededor del Lobby, fogata y Horno de Fake Jimmy
    const emberCount = 65;
    const emberPos = new Float32Array(emberCount * 3);
    const emberBaseX = new Float32Array(emberCount);
    const emberSpeed = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      const isAltar = i < 40;
      const bx = isAltar ? 62 + Math.random() * 32 : -84 + Math.random() * 11;
      emberBaseX[i] = bx;
      emberPos[i * 3] = bx;
      emberPos[i * 3 + 1] = 0.3 + Math.random() * 8.5;
      emberPos[i * 3 + 2] = isAltar ? (Math.random() - 0.5) * 34 : -2 + (Math.random() - 0.5) * 12;
      emberSpeed[i] = 0.9 + Math.random() * 1.9;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      size: 0.56,
      map: spriteTex,
      color: 0xff9b38,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberBaseX = emberBaseX;
    this.emberSpeed = emberSpeed;
    this.scene.add(this.emberPoints);
  }

  buildVolumetricGodRays() {
    const tex = this.createGodRayTexture();
    const rays = [
      // Lobby cathedral arched window
      { x: -79, y: 4.9, z: -0.2, w: 4.8, h: 10.5, rx: 0.55, rz: 0.06, color: 0xffcc88, base: 0.22 },
      // Hub / Bodega warm amber shafts
      { x: -82, y: 6.2, z: -5, w: 7.5, h: 14, rx: 0.42, rz: -0.18, color: 0xffc67d, base: 0.14 },
      { x: -46, y: 6.5, z: -4, w: 9.0, h: 15, rx: 0.38, rz: -0.15, color: 0xffc16e, base: 0.13 },
      // Fregadero toxic emerald mist beams
      { x: -8, y: 6.5, z: -3, w: 9.5, h: 15, rx: 0.36, rz: -0.12, color: 0x5df2aa, base: 0.13 },
      // Isla de Cuchillos cold moonlit steel shafts
      { x: 34, y: 6.8, z: -3, w: 10.0, h: 15.5, rx: 0.35, rz: -0.10, color: 0x7bc2ff, base: 0.15 },
      // Altar de Fake Jimmy infernal furnace shafts
      { x: 76, y: 7.0, z: -2, w: 11.5, h: 16.5, rx: 0.32, rz: -0.14, color: 0xff6b2b, base: 0.16 },
      { x: 90, y: 7.2, z: 0, w: 8.5, h: 15.0, rx: 0.24, rz: 0.0, color: 0xffd26e, base: 0.18 }
    ];
    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      const matRay = new THREE.MeshBasicMaterial({
        map: tex,
        color: r.color,
        transparent: true,
        opacity: r.base,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.h), matRay);
      mesh.position.set(r.x, r.y, r.z);
      mesh.rotation.set(r.rx, 0, r.rz);
      this.scene.add(mesh);
      this.godRays.push({ mesh, mat: matRay, base: r.base, baseRz: r.rz, phase: i * 1.4 });
    }
  }

  buildGroundMist() {
    const tex = this.createSoftParticleTexture();
    const mistZones = [
      { x: -10, z: -4, w: 32, h: 28, color: 0x45d694, opacity: 0.11 },
      { x: -2,  z: 6,  w: 26, h: 22, color: 0x38c28a, opacity: 0.09 },
      { x: 34,  z: 2,  w: 36, h: 28, color: 0x62a8f0, opacity: 0.09 },
      { x: 78,  z: 0,  w: 36, h: 34, color: 0xff5a26, opacity: 0.11 }
    ];
    for (let i = 0; i < mistZones.length; i++) {
      const z = mistZones[i];
      const matMist = new THREE.MeshBasicMaterial({
        map: tex,
        color: z.color,
        transparent: true,
        opacity: z.opacity,
        depthWrite: false
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.h), matMist);
      m.rotation.x = -Math.PI / 2;
      m.position.set(z.x, 0.14, z.z);
      this.scene.add(m);
      this.mistPlanes.push({ mesh: m, baseX: z.x, baseZ: z.z, phase: i * 2.1 });
    }
  }

  // ---- POBLAR LAS 5 SALAS CON MODELOS CC0 (1:1 CON SOLID_PROP_PLACEMENTS!) ----
  populateCc0Props() {
    const place = (key, opts) => {
      propLib.spawn(key, opts).then((m) => {
        if (m) this.scene.add(m);
      });
    };

    // ==== 1. TODOS LOS PROPS SÓLIDOS (EXACTAMENTE donde están sus colisiones!) ====
    for (const pr of SOLID_PROP_PLACEMENTS) {
      if (!pr.key) continue;
      place(pr.key, { height: pr.height, x: pr.x, y: pr.y || 0, z: pr.z, rotY: pr.rotY || 0 });
    }

    // Luces cálidas asociadas a antorchas de los arcos y pilares
    this.addTorchLight(-66.0, 3.6, -9.5, 0xff9b3d, 11, 16);
    this.addTorchLight(-66.0, 3.6, 9.5,  0xff9b3d, 11, 16);
    this.addTorchLight(-27.8, 3.6, -9.5, 0x99f085, 11, 16);
    this.addTorchLight(-27.8, 3.6, 9.5,  0x99f085, 11, 16);
    this.addTorchLight(12.2,  3.6, -9.5, 0x8cd8ff, 12, 16);
    this.addTorchLight(12.2,  3.6, 9.5,  0x8cd8ff, 12, 16);
    this.addTorchLight(54.0,  3.8, -9.5, 0xff8b36, 13, 18);
    this.addTorchLight(54.0,  3.8, 9.5,  0xff8b36, 13, 18);

    // ==== 2. ESCENOGRAFÍA GIGANTE DE COCINA EN LA PARED NORTE (192m!) ====
    const northRowZ = WORLD_BOUNDS.minZ - 0.5;
    place('fridge_deco',   { height: 12.0, x: -91, y: 0, z: northRowZ });
    place('counter_a',     { height: 5.5,  x: -60, y: 0, z: northRowZ });
    place('fridge_deco',   { height: 11.8, x: -46, y: 0, z: northRowZ });
    place('shelf_paper',   { height: 3.8,  x: -36, y: 6.4, z: northRowZ - 0.4 });
    place('counter_sink',  { height: 5.6,  x: -14, y: 0, z: northRowZ });
    place('counter_b',     { height: 5.5,  x: -4,  y: 0, z: northRowZ });
    place('dishrack',      { height: 2.8,  x: -4,  y: 5.1, z: northRowZ + 0.4 });
    place('stove_multi',   { height: 6.4,  x: 24,  y: 0, z: northRowZ });
    place('extractorhood', { height: 4.5,  x: 24,  y: 8.4, z: northRowZ });
    place('pot_large',     { height: 2.7,  x: 22.3, y: 5.2, z: northRowZ + 0.5 });
    place('pot_stew_a',    { height: 2.5,  x: 25.8, y: 5.2, z: northRowZ + 0.5 });
    place('counter_a',     { height: 5.5,  x: 40,  y: 0, z: northRowZ });
    place('jar_large',     { height: 2.8,  x: 41.5, y: 5.1, z: northRowZ + 0.4 });
    place('jar_b',         { height: 2.4,  x: 43.4, y: 5.1, z: northRowZ + 0.4 });
    place('oven',          { height: 10.2, x: 70,  y: 0, z: northRowZ });
    place('oven',          { height: 10.2, x: 84,  y: 0, z: northRowZ });

    // ==== 3. ESTANDARTES EN MUROS DIVISORIOS (decoración en pared, no estorban) ====
    place('banner_red',   { height: 5.0, x: -69.6, z: -10.5, rotY: -Math.PI / 2 });
    place('banner_red',   { height: 5.0, x: -69.6, z: 10.5,  rotY: -Math.PI / 2 });
    place('banner_green', { height: 5.0, x: -27.6, z: -10.5, rotY: -Math.PI / 2 });
    place('banner_green', { height: 5.0, x: -27.6, z: 10.5,  rotY: -Math.PI / 2 });
    place('banner_blue',  { height: 5.2, x: 12.4,  z: -10.5, rotY: -Math.PI / 2 });
    place('banner_blue',  { height: 5.2, x: 12.4,  z: 10.5,  rotY: -Math.PI / 2 });
    place('banner_red',   { height: 5.4, x: 54.4,  z: -10.5, rotY: -Math.PI / 2 });
    place('banner_red',   { height: 5.4, x: 54.4,  z: 10.5,  rotY: -Math.PI / 2 });
    place('banner_red',   { height: 5.6, x: 94.2,  z: -12.5, rotY: Math.PI / 2 });
    place('banner_red',   { height: 5.6, x: 94.2,  z: 12.5,  rotY: Math.PI / 2 });

    // ==== 4. UTENSILIOS GIGANTES SOBRE LA GRAN ISLA DE LOS CUCHILLOS (x=34, z=0, altura 3.5) ====
    place('cuttingboard', { height: 0.36, x: 32.0, y: 3.5, z: 0.0, rotY: 0.15 });
    place('knife',        { height: 5.2,  x: 33.4, y: 3.5, z: -0.4, rotZ: -0.22, rotY: 0.4 });
    place('pan_a',        { height: 1.0,  x: 37.2, y: 3.5, z: 2.0, rotY: -0.6 });
    place('pot_stew_b',   { height: 2.2,  x: 36.2, y: 3.5, z: -2.0 });
    place('burger',       { height: 1.65, x: 31.0, y: 3.8, z: 1.7 });
    place('bowl_dirty',   { height: 0.9,  x: 30.2, y: 3.5, z: -2.1 });

    // ==== 5. ANTORCHAS SOBRE LOS PILARES ALTOS + DETALLES MENORES DE SUELO ====
    for (const [px, pz, py] of [
      [-14, 0, 7.6], [2, 0, 7.6],
      [67, -12.5, 8.8], [67, 12.5, 8.8], [84, -12.5, 8.8], [84, 12.5, 8.8]
    ]) {
      place('torch_lit', { height: 3.2, x: px, y: py, z: pz });
    }
    place('candle_triple', { height: 1.25, x: -86.2, z: -8.5 });
    place('plate_food',    { height: 0.8,  x: 90.0,  y: 2.1, z: 17.5 });
    place('bone_a',        { height: 0.65, x: 73.5,  z: -19.5, rotY: 0.8 });
    place('bone_a',        { height: 0.65, x: 75.5,  z: 20.5,  rotY: 1.9 });
  }

  buildAimAndTargetIndicators() {
    // Indicador frontal en vivo (muestra la dirección EXACTA hacia el cursor!)
    const aim = new THREE.Group();
    const arc = 0.85;
    const wedge = new THREE.Mesh(
      new THREE.CircleGeometry(2.8, 18, -arc / 2 - Math.PI / 2, arc),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.14 })
    );
    wedge.rotation.x = -Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(2.68, 2.84, 18, 1, -arc / 2 - Math.PI / 2, arc),
      new THREE.MeshBasicMaterial({ color: 0xffe48f, side: THREE.DoubleSide, transparent: true, opacity: 0.58 })
    );
    rim.rotation.x = -Math.PI / 2;
    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.62, 3),
      new THREE.MeshBasicMaterial({ color: 0xffdf75, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0.02, 3.05);
    aim.add(wedge, rim, arrow);
    aim.position.y = 0.06;
    aim.visible = false;
    this.scene.add(aim);
    this.aimIndicator = aim;

    // Anillo objetivo bajo el enemigo más cercano al cursor
    const tRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.38, 28),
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
    if (this.cursorReticle) {
      this.cursorReticle.position.set(this.cursorWorld.x, 0.06, this.cursorWorld.z);
    }
    return this.cursorWorld;
  }

  adjustZoom(deltaY) {
    this.camZoom = Math.max(13, Math.min(34, this.camZoom + Math.sign(deltaY) * 1.8));
  }

  addShake(amount) {
    this.shakeMag = Math.min(1.6, Math.max(this.shakeMag, amount));
  }

  // ---- ESCENARIO GÓTICO DEL LOBBY (SOLO VISIBLE EN SELECCIÓN DE HÉROE) ----
  buildLobbyStage() {
    const stage = new THREE.Group();
    stage.position.set(-79, 0, 2.2);

    // Pedestal circular de piedra tallada + aro dorado rúnico
    const stoneMat = propLib.loadPbrMaterial('wall_stone', {
      repeatX: 2.2, repeatY: 0.7, tint: 0x8f7c73, normalScale: 1.3, roughness: 0.88, metalness: 0.08
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, metalness: 0.82, roughness: 0.28 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.45, 0.34, 40), stoneMat);
    base.position.y = 0.17;
    base.receiveShadow = true;
    const step = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.88, 0.14, 40), stoneMat);
    step.position.y = 0.39;
    step.receiveShadow = true;
    const runeRing = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.055, 12, 48), goldTrimMat);
    runeRing.rotation.x = Math.PI / 2;
    runeRing.position.y = 0.45;
    stage.add(base, step, runeRing);

    // Muro gótico curvo detrás del héroe (oculta el fondo de la cocina para un encuadre limpio MMORPG)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 10, 0.8), stoneMat);
    backWall.position.set(0, 5.0, -3.6);
    backWall.receiveShadow = true;
    stage.add(backWall);

    // Luces heroicas (key cálida + contra-luz fría tipo Diablo IV / WoW)
    const keyLight = new THREE.PointLight(0xffcf88, 28, 20, 1.3);
    keyLight.position.set(2.4, 4.6, 3.8);
    const rimLight = new THREE.PointLight(0x5fa8ff, 22, 18, 1.2);
    rimLight.position.set(-2.6, 3.9, -2.1);
    stage.add(keyLight, rimLight);

    // Props góticos CC0 (arcos, estandartes, antorchas, candelabros, cofre de oro)
    const addStageProp = (key, opts) => {
      propLib.spawn(key, opts).then((m) => { if (m) stage.add(m); });
    };
    addStageProp('wall_archedwindow_gated', { height: 6.2, x: 0, y: 0, z: -3.05 });
    addStageProp('pillar_decorated', { height: 6.4, x: -3.1, y: 0, z: -2.75 });
    addStageProp('pillar_decorated', { height: 6.4, x: 3.1, y: 0, z: -2.75 });
    addStageProp('banner_red', { height: 4.5, x: -2.55, y: 0.7, z: -2.55, rotY: 0.22 });
    addStageProp('banner_red', { height: 4.5, x: 2.55, y: 0.7, z: -2.55, rotY: -0.22 });
    addStageProp('torch_lit', { height: 2.6, x: -2.15, y: 0, z: -1.15 });
    addStageProp('torch_lit', { height: 2.6, x: 2.15, y: 0, z: -1.15 });
    addStageProp('candle_triple', { height: 1.0, x: -1.75, y: 0, z: 0.9 });
    addStageProp('chest_gold', { height: 1.05, x: 2.35, y: 0, z: -1.65, rotY: -0.45 });
    addStageProp('sword_shield_gold', { height: 1.5, x: 0, y: 2.95, z: -2.85 });

    this.scene.add(stage);
    this.lobbyStageGroup = stage;
  }

  // ---- VISTA PREVIA 3D EN VIVO EN EL LOBBY (ESTILO DIABLO IV / WOW CHARACTER SELECT) ----
  renderLobbyPreview(character, dt) {
    this.time += dt;
    if (this.cursorReticle) this.cursorReticle.visible = false;
    if (this.lobbyStageGroup) this.lobbyStageGroup.visible = true;

    const key = `${character.classId}_${character.appearance?.fur}_${character.appearance?.cape}_${character.appearance?.hat}_${character.appearance?.eyes}_${character.appearance?.modelStyle || 'armored'}`;
    if (!this.lobbyPreviewMesh || this.lobbyPreviewKey !== key) {
      if (this.lobbyPreviewMesh) {
        this.lobbyPreviewMesh.userData.disposed = true;
        this.scene.remove(this.lobbyPreviewMesh);
      }
      this.lobbyPreviewMesh = createRatMesh(character);
      this.lobbyPreviewMesh.scale.setScalar(1.24);
      this.lobbyPreviewMesh.position.set(-79, 0.44, 2.2);
      this.scene.add(this.lobbyPreviewMesh);
      this.lobbyPreviewKey = key;
    }
    this.lobbyPreviewMesh.visible = true;
    if (!this.lobbyDragging) {
      this.lobbyDragYaw += dt * 0.22;
    }
    this.lobbyPreviewMesh.rotation.y = this.lobbyDragYaw;

    const ud = this.lobbyPreviewMesh.userData;
    if (ud?.rig?.mixer) {
      ud.rig.mixer.update(dt);
      this.updateRigAnim(ud.rig, 'idle');
    } else if (ud?.bodyPivot) {
      ud.bodyPivot.position.y = Math.sin(this.time * 3.0) * 0.03;
    }
    if (ud?.tailPivot) {
      ud.tailPivot.rotation.y = Math.sin(this.time * 3.2) * 0.26;
    }
    if (ud?.customModel?.userData?.mixer) {
      ud.customModel.userData.mixer.update(dt);
    }

    if (this.campfireFlame) {
      const f = 0.88 + Math.sin(this.time * 15) * 0.16;
      this.campfireFlame.scale.set(f, 0.9 + Math.cos(this.time * 19) * 0.2, f);
    }
    this.updateAmbientAtmosphere(dt);
    this.updateZoneAtmosphere(dt, -79, true);

    // Encuadre cinematográfico heroico con margen superior para sombreros altos
    this.camera.position.set(-79 + Math.sin(this.time * 0.18) * 0.25, 2.55, 9.6);
    this.camera.lookAt(-79, 1.55, 2.2);
    this.renderFrame();
  }

  hideLobbyPreview() {
    if (this.lobbyPreviewMesh) this.lobbyPreviewMesh.visible = false;
    if (this.lobbyStageGroup) this.lobbyStageGroup.visible = false;
    if (this.cursorReticle) this.cursorReticle.visible = true;
  }

  // ---- SINCRONIZACIÓN DE ENTIDADES DESDE SNAPSHOT DEL HOST ----
  syncState(snapshot, localPlayerId, dt) {
    this.hideLobbyPreview();
    this.time += dt;

    // 1. Compuertas
    for (const [id, mesh] of this.gateMeshes.entries()) {
      const open = snapshot.openGates?.includes(id);
      const targetY = open ? -6.5 : 0;
      mesh.position.y += (targetY - mesh.position.y) * Math.min(1, dt * 6);
      mesh.visible = mesh.position.y > -6.0;
    }

    // 2. Cofres con halo dorado y etiqueta flotante interactiva
    const activeTags = new Set();
    const localPlayerRef = (snapshot.players || []).find((pl) => pl.id === localPlayerId) || null;
    for (const [id, mesh] of this.chestMeshes.entries()) {
      const opened = snapshot.openedChests?.includes(id);
      if (mesh.userData.lid) {
        mesh.userData.lid.rotation.x = opened ? -1.1 : 0;
        mesh.userData.lid.position.z = opened ? -0.45 : 0;
      }
      if (mesh.userData.chestRing) {
        mesh.userData.chestRing.visible = !opened;
        const pulse = 1.0 + Math.sin(this.time * 4.5) * 0.12;
        mesh.userData.chestRing.scale.set(pulse, pulse, 1);
      }
      if (mesh.userData.chestBeam) {
        mesh.userData.chestBeam.visible = !opened;
        mesh.userData.chestBeam.material.opacity = 0.18 + Math.sin(this.time * 3.8) * 0.08;
      }
      if (mesh.userData.chestLight) {
        mesh.userData.chestLight.visible = !opened;
        mesh.userData.chestLight.intensity = 8.5 + Math.sin(this.time * 5.0) * 2.5;
      }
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

    // Estaciones del Hub (Yunque, Baúl de Guild, Fogata) con etiquetas flotantes
    if (localPlayerRef) {
      for (const it of INTERACTABLES) {
        if (it.kind === 'chest') continue;
        const d = Math.hypot(localPlayerRef.x - it.x, localPlayerRef.z - it.z);
        if (d <= 15) {
          const tagKey = `st_${it.id}`;
          activeTags.add(tagKey);
          const lbl = it.kind === 'anvil'
            ? (d <= 4.4 ? '⚒ YUNQUE [E]' : '⚒ YUNQUE')
            : (it.kind === 'guildbank'
              ? (d <= 4.4 ? '◆ BAÚL DE GUILD [E]' : '◆ BAÚL DE GUILD')
              : '🔥 FOGATA CURATIVA');
          this.updateWorldTag(tagKey, it.x, it.kind === 'campfire' ? 2.1 : 2.35, it.z, {
            text: lbl,
            cls: `world-station-tag ${it.kind} ${d <= 4.4 ? 'in-range' : ''}`
          });
        }
      }
    }

    // 3. Jugadores (hasta 8 ratas)
    const activePlayerIds = new Set();
    let localPlayer = null;
    for (const p of snapshot.players || []) {
      activePlayerIds.add(p.id);
      if (p.id === localPlayerId) localPlayer = p;

      let entry = this.playerMeshes.get(p.id);
      const appearanceKey = `${p.classId}_${p.appearance?.fur}_${p.appearance?.cape}_${p.appearance?.hat}_${p.appearance?.eyes}_${p.appearance?.modelStyle || 'armored'}`;
      if (!entry || entry.appearanceKey !== appearanceKey) {
        if (entry) {
          entry.mesh.userData.disposed = true;
          this.scene.remove(entry.mesh);
        }
        const mesh = createRatMesh(p);
        mesh.position.set(p.x, 0, p.z);
        this.scene.add(mesh);
        entry = { mesh, appearanceKey, lastX: p.x, lastZ: p.z };
        this.playerMeshes.set(p.id, entry);
      }

      const m = entry.mesh;
      const lerp = Math.min(1, dt * 16);
      m.position.x += (p.x - m.position.x) * lerp;
      m.position.z += (p.z - m.position.z) * lerp;

      // Rotación suave
      let diff = p.rot - m.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      m.rotation.y += diff * Math.min(1, dt * 15);

      const speed = Math.hypot(p.x - entry.lastX, p.z - entry.lastZ) / Math.max(0.001, dt);
      entry.lastX = p.x;
      entry.lastZ = p.z;

      const ud = m.userData;
      // Escudo visual
      if (ud.shieldBubble) ud.shieldBubble.visible = (p.shield || 0) > 1;

      // Estado KO / Derrota (tirado en el piso con el gag cómico en la cola!)
      if (ud.rig?.mixer) {
        ud.rig.mixer.update(dt);
        if (p.downed) {
          ud.bodyPivot.rotation.z = 0;
          ud.bodyPivot.position.y = 0;
          if (ud.tailGag) ud.tailGag.visible = true;
          if (ud.ring) ud.ring.material.color.setHex(0xff3838);
          this.updateRigAnim(ud.rig, 'death');
        } else {
          ud.bodyPivot.rotation.z = 0;
          ud.bodyPivot.position.y = 0;
          if (ud.tailGag) ud.tailGag.visible = false;
          if (ud.tailPivot) {
            ud.tailPivot.rotation.y = Math.sin(this.time * (speed > 0.6 ? 11 : 3.5)) * 0.30;
          }
          const desired = p.animState === 'attack'
            ? ud.rig.attackAnim
            : (speed > 0.6 ? 'run' : 'idle');
          this.updateRigAnim(ud.rig, desired);
        }
      } else if (p.downed) {
        ud.bodyPivot.rotation.z += (Math.PI / 2 - ud.bodyPivot.rotation.z) * Math.min(1, dt * 10);
        ud.bodyPivot.position.y = 0.24;
        if (ud.tailGag) ud.tailGag.visible = true;
        if (ud.ring) ud.ring.material.color.setHex(0xff3838);
      } else {
        ud.bodyPivot.rotation.z *= 0.8;
        ud.bodyPivot.position.y = speed > 0.6 ? Math.abs(Math.sin(this.time * 13)) * 0.14 : Math.sin(this.time * 3.5) * 0.03;
        if (ud.tailGag) ud.tailGag.visible = false;
        if (ud.tailPivot) {
          ud.tailPivot.rotation.y = Math.sin(this.time * (speed > 0.6 ? 12 : 4)) * 0.35;
        }
      }

      if (ud.customModel?.userData?.mixer) {
        ud.customModel.userData.mixer.update(dt);
        this.updateCustomAnim(ud.customModel, p.downed ? 'death' : (p.animState === 'attack' ? 'attack' : (speed > 0.6 ? 'run' : 'idle')));
      }

      this.updateNameplate(`p_${p.id}`, p.name, p.hp, p.maxHp, m.position.x, 2.05, m.position.z, {
        isPlayer: true,
        isSelf: p.id === localPlayerId,
        downed: p.downed,
        shield: p.shield
      });
    }
    for (const [id, entry] of this.playerMeshes.entries()) {
      if (!activePlayerIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.playerMeshes.delete(id);
        this.removeNameplate(`p_${id}`);
      }
    }

    // 4. Enemigos y Boss Fake Jimmy
    const activeEnemyIds = new Set();
    for (const e of snapshot.enemies || []) {
      if (e.dead) continue;
      activeEnemyIds.add(e.id);

      let mesh = this.enemyMeshes.get(e.id);
      if (!mesh) {
        mesh = createEnemyMesh(e.type);
        mesh.position.set(e.x, 0, e.z);
        this.scene.add(mesh);
        this.enemyMeshes.set(e.id, mesh);
      }

      const lerp = Math.min(1, dt * 14);
      mesh.position.x += (e.x - mesh.position.x) * lerp;
      mesh.position.z += (e.z - mesh.position.z) * lerp;

      // Culling por distancia para enemigos de otras zonas (gran mejora de FPS!)
      const farAway = !e.isBoss && Math.abs(mesh.position.x - this.camTarget.x) > this.enemyCullDist;
      mesh.visible = !farAway;
      if (farAway) {
        const np = this.nameplates.get(`e_${e.id}`);
        if (np) np.style.display = 'none';
        continue;
      }

      let diff = e.rot - mesh.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      mesh.rotation.y += diff * Math.min(1, dt * 12);

      const ud = mesh.userData;
      // Cambiar arma de Fake Jimmy dinámicamente según Fase 1/2/3
      if (e.type === 'jimmy' && ud.phaseWeapons) {
        const ph = e.phase || 1;
        if (ud.phaseWeapons[1]) ud.phaseWeapons[1].visible = ph === 1;
        if (ud.phaseWeapons[2]) ud.phaseWeapons[2].visible = ph === 2;
        if (ud.phaseWeapons[3]) ud.phaseWeapons[3].visible = ph === 3;
        if (ud.flameCone) {
          const s = 0.85 + Math.sin(this.time * 28) * 0.25;
          ud.flameCone.scale.set(s, s, 0.9 + Math.sin(this.time * 22) * 0.35);
        }
        if (ud.rightArm) {
          const armSwing = e.animState === 'cast' ? -1.4 : (e.animState === 'attack' ? -1.05 : Math.sin(this.time * 3) * 0.12);
          ud.rightArm.rotation.x += (armSwing - ud.rightArm.rotation.x) * Math.min(1, dt * 12);
        }
        if (ud.legL && ud.legR) {
          const swing = e.moving ? Math.sin(this.time * 8.5) * 0.42 : 0;
          ud.legL.rotation.x += (swing - ud.legL.rotation.x) * Math.min(1, dt * 12);
          ud.legR.rotation.x += (-swing - ud.legR.rotation.x) * Math.min(1, dt * 12);
        }
      }
      if (ud.bossInnerRing) {
        const pulse = 1.0 + Math.sin(this.time * 4.2) * 0.08;
        ud.bossInnerRing.scale.set(pulse, pulse, 1);
      }
      if (ud.insectLegs && ud.insectLegs.length > 0) {
        const active = e.moving || e.animState === 'attack';
        const amp = active ? 0.42 : 0.10;
        const freq = active ? 24 : 5;
        for (const il of ud.insectLegs) {
          il.group.rotation.y = Math.sin(this.time * freq + il.phase) * amp;
        }
      }
      if (ud.antennae && ud.antennae.length > 0) {
        for (const an of ud.antennae) {
          an.mesh.rotation.x = Math.sin(this.time * 9.5 + an.phase) * 0.14;
          an.mesh.rotation.y = Math.cos(this.time * 7.2 + an.phase) * 0.12;
        }
      }
      if (ud.elytra && ud.elytra.length > 0) {
        const spread = e.animState === 'attack' ? 0.24 : (e.moving ? Math.abs(Math.sin(this.time * 16)) * 0.08 : 0);
        for (const ew of ud.elytra) {
          ew.mesh.rotation.y = ew.baseY + ew.side * spread;
        }
      }
      if (ud.bladeGroup) ud.bladeGroup.rotation.y += dt * (e.animState === 'cast' ? 22 : 8);
      if (ud.wingL && ud.wingR) {
        const flap = Math.sin(this.time * 18) * 0.45;
        ud.wingL.rotation.z = flap;
        ud.wingR.rotation.z = -flap;
      }
      if (ud.bodyPivot) {
        ud.bodyPivot.position.y = e.stunned > 0
          ? Math.sin(this.time * 24) * 0.06
          : Math.sin(this.time * 4 + e.x) * 0.05;
        if (e.type === 'roach' || e.type === 'king_roach' || e.type === 'ant') {
          const lunge = e.animState === 'attack' ? 0.22 : (e.moving ? 0.05 : 0);
          const roll = e.moving ? Math.sin(this.time * 16 + e.z) * 0.09 : 0;
          ud.bodyPivot.rotation.x += (lunge - ud.bodyPivot.rotation.x) * Math.min(1, dt * 14);
          ud.bodyPivot.rotation.z += (roll - ud.bodyPivot.rotation.z) * Math.min(1, dt * 14);
        } else if (e.type === 'blender') {
          ud.bodyPivot.rotation.z = (e.animState === 'cast' || e.animState === 'attack') ? Math.sin(this.time * 36) * 0.09 : 0;
        }
      }
      if (ud.rig?.mixer) {
        ud.rig.mixer.update(dt);
        const desired = e.animState === 'cast'
          ? (ud.rig.castAnim || ud.rig.attackAnim || 'idle')
          : (e.animState === 'attack'
            ? (ud.rig.attackAnim || 'idle')
            : (e.moving ? 'run' : 'idle'));
        this.updateRigAnim(ud.rig, desired);
      }
      if (ud.customModel?.userData?.mixer) {
        ud.customModel.userData.mixer.update(dt);
        this.updateCustomAnim(ud.customModel, e.animState === 'cast' ? 'cast' : (e.animState === 'attack' ? 'attack' : 'run'));
      }

      if (!e.isBoss) {
        this.updateNameplate(`e_${e.id}`, e.name, e.hp, e.maxHp, mesh.position.x, e.type === 'blender' ? 3.5 : 1.95, mesh.position.z, {
          isEnemy: true,
          elite: e.elite,
          stunned: e.stunned > 0
        });
      }
    }
    for (const [id, mesh] of this.enemyMeshes.entries()) {
      if (!activeEnemyIds.has(id)) {
        mesh.userData.disposed = true;
        this.scene.remove(mesh);
        this.enemyMeshes.delete(id);
        this.removeNameplate(`e_${id}`);
      }
    }

    // 5. Proyectiles
    const activeProj = new Set();
    for (const pr of snapshot.projectiles || []) {
      activeProj.add(pr.id);
      let mesh = this.projectileMeshes.get(pr.id);
      if (!mesh) {
        const col = pr.color || 0xff9933;
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(pr.radius || 0.35, 10, 10),
          new THREE.MeshBasicMaterial({ color: col })
        );
        this.scene.add(mesh);
        this.projectileMeshes.set(pr.id, mesh);
      }
      mesh.position.set(pr.x, 1.0, pr.z);
    }
    for (const [id, mesh] of this.projectileMeshes.entries()) {
      if (!activeProj.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }

    // 6. Invocaciones (Ratitas 3D reales Kamikaze / Jauría Espectral)
    const activeSummons = new Set();
    for (const su of snapshot.summons || []) {
      activeSummons.add(su.id);
      let mesh = this.summonMeshes.get(su.id);
      if (!mesh) {
        mesh = createSummonRatMesh(su.kind);
        mesh.position.set(su.x, 0, su.z);
        this.scene.add(mesh);
        this.summonMeshes.set(su.id, mesh);
      }
      const dx = su.x - mesh.position.x;
      const dz = su.z - mesh.position.z;
      if (Math.hypot(dx, dz) > 0.02) mesh.rotation.y = Math.atan2(dx, dz);
      mesh.position.x += dx * Math.min(1, dt * 16);
      mesh.position.z += dz * Math.min(1, dt * 16);
      if (mesh.userData.rig?.mixer) {
        mesh.userData.rig.mixer.update(dt);
        this.updateRigAnim(mesh.userData.rig, 'run');
      }
    }
    for (const [id, mesh] of this.summonMeshes.entries()) {
      if (!activeSummons.has(id)) {
        mesh.userData.disposed = true;
        this.scene.remove(mesh);
        this.summonMeshes.delete(id);
      }
    }

    // 7. Zonas / Telegraphs en el suelo (Conos, Círculos, Charcos Cacique, Lanzallamas AXE, Curas)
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

    // 8. Loot Drops en el piso (Haces de luz + Anillo pulsante + Etiquetas clicables Diablo!)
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
      if (mesh.userData.orb) {
        mesh.userData.orb.position.y = 0.56 + Math.sin(this.time * 4.2 + drop.x) * 0.16;
        mesh.userData.orb.rotation.y += dt * 2.4;
      }
      if (mesh.userData.ring) {
        const pulse = 1 + Math.sin(this.time * 5 + drop.z) * 0.14;
        mesh.userData.ring.scale.set(pulse, pulse, 1);
      }
      // Etiqueta flotante Diablo clicable
      const tagKey = `loot_${drop.id}`;
      activeTags.add(tagKey);
      const rar = RARITIES[drop.rarity] || RARITIES.common;
      const inRange = localPlayerRef && Math.hypot(localPlayerRef.x - drop.x, localPlayerRef.z - drop.z) <= 5.0;
      const slotBadge = drop.slot ? ` · ${drop.slot.toUpperCase()}` : '';
      this.updateWorldTag(tagKey, drop.x, 1.45, drop.z, {
        text: `${drop.kind === 'flask' ? '✦ Frasco Biliar' : drop.name}${inRange ? ' [E]' : ''}`,
        cls: `world-loot-tag rarity-${drop.rarity || 'common'} ${inRange ? 'in-range' : ''}`,
        color: drop.kind === 'flask' ? '#67f07c' : rar.color,
        title: `${drop.name}${slotBadge} — Clic o [E] para recoger`,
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

    // Indicador frontal de puntería bajo el jugador local (100% alineado con el cursor!)
    if (this.aimIndicator) {
      const localEntry = localPlayer ? this.playerMeshes.get(localPlayer.id) : null;
      if (localEntry && !localPlayer.downed && snapshot.matchState === 'playing') {
        const lm = localEntry.mesh;
        this.aimIndicator.visible = true;
        this.aimIndicator.position.set(lm.position.x, 0.06, lm.position.z);
        this.aimIndicator.rotation.y = Math.atan2(this.cursorWorld.x - lm.position.x, this.cursorWorld.z - lm.position.z);
      } else {
        this.aimIndicator.visible = false;
      }
    }

    // Anillo de objetivo bajo el enemigo más cercano al cursor
    if (this.targetRing) {
      let bestE = null;
      let bestD = 4.6;
      for (const e of snapshot.enemies || []) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - this.cursorWorld.x, e.z - this.cursorWorld.z);
        if (d < bestD) {
          bestD = d;
          bestE = e;
        }
      }
      if (bestE) {
        const em = this.enemyMeshes.get(bestE.id);
        this.targetRing.visible = true;
        this.targetRing.position.set(em ? em.position.x : bestE.x, 0.07, em ? em.position.z : bestE.z);
        const s = bestE.isBoss ? 2.1 : (bestE.type === 'blender' || bestE.type === 'king_roach' ? 1.55 : 0.95);
        this.targetRing.scale.set(s, s, 1);
      } else {
        this.targetRing.visible = false;
      }
    }

    // Animaciones ambientales
    if (this.bolloMesh?.userData?.loafGroup) {
      this.bolloMesh.userData.loafGroup.position.y = 2.15 + Math.sin(this.time * 2.5) * 0.22;
      this.bolloMesh.userData.loafGroup.rotation.y += dt * 0.7;
    }
    if (this.campfireFlame) {
      const f = 0.88 + Math.sin(this.time * 15) * 0.16;
      this.campfireFlame.scale.set(f, 0.9 + Math.cos(this.time * 19) * 0.2, f);
    }
    if (this.ovenLight) {
      this.ovenLight.intensity = 24 + Math.sin(this.time * 9) * 4.5;
    }
    this.updateAmbientAtmosphere(dt);
    this.updateZoneAtmosphere(dt, -79, true);

    // Actualizar cámara Diablo y atmósfera dinámica de la zona actual
    const focus = localPlayer || snapshot.players?.[0];
    if (focus) {
      this.camTarget.x += (focus.x - this.camTarget.x) * Math.min(1, dt * 7);
      this.camTarget.z += (focus.z - this.camTarget.z) * Math.min(1, dt * 7);
      if (this.playerLight) {
        this.playerLight.position.set(focus.x, 2.5, focus.z);
      }
      this.updateZoneAtmosphere(dt, focus.x, false);
    }

    // Si hubo WIPE, hacer zoom dramático hacia la rata caída con el meme!
    const desiredZoom = snapshot.matchState === 'wipe' ? 11.5 : this.camZoom;
    let sx = 0;
    let sz = 0;
    if (this.shakeMag > 0.01) {
      sx = (Math.random() - 0.5) * this.shakeMag;
      sz = (Math.random() - 0.5) * this.shakeMag;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 3.8);
    }

    this.camera.position.set(
      this.camTarget.x + sx,
      desiredZoom * 0.92,
      this.camTarget.z + desiredZoom * 0.78 + sz
    );
    this.camera.lookAt(this.camTarget.x, 0.5, this.camTarget.z);

    this.updateParticles(dt);
    this.updateFloaters(dt);

    this.renderFrame();
  }

  updateZoneAtmosphere(dt, focusX, inLobby = false) {
    let fogHex = 0x160e12;
    let fogDens = 0.0145;
    let hemiHex = 0xffe7cb;
    let groundHex = 0x261a2c;
    let dirHex = 0xffebd0;

    if (inLobby) {
      fogHex = 0x120b11; fogDens = 0.013;
      hemiHex = 0xffe0be; groundHex = 0x23162a; dirHex = 0xffdfba;
    } else if (focusX < -68) {
      // Zona 1: Hub cálido
      fogHex = 0x160e12; fogDens = 0.0145;
    } else if (focusX < -26) {
      // Zona 2: Bodega dorada polvorienta
      fogHex = 0x19120c; fogDens = 0.0155;
      hemiHex = 0xffdfb0; groundHex = 0x2e2116; dirHex = 0xffe2b0;
    } else if (focusX < 14) {
      // Zona 3: Fregadero tóxico esmeralda
      fogHex = 0x091714; fogDens = 0.0175;
      hemiHex = 0xc6f7dc; groundHex = 0x102820; dirHex = 0xbef5db;
    } else if (focusX < 56) {
      // Zona 4: Isla de Cuchillos (acero frío bajo luz de luna)
      fogHex = 0x0c1220; fogDens = 0.0160;
      hemiHex = 0xc7dfff; groundHex = 0x182138; dirHex = 0xc9e4ff;
    } else {
      // Zona 5: Altar infernal del horno de Fake Jimmy
      fogHex = 0x210908; fogDens = 0.0150;
      hemiHex = 0xffc69e; groundHex = 0x3b120e; dirHex = 0xffb382;
    }

    const lerpAmt = Math.min(1, dt * 1.8);
    this.targetFogColor.setHex(fogHex);
    this.scene.fog.color.lerp(this.targetFogColor, lerpAmt);
    this.scene.background.lerp(this.targetFogColor, lerpAmt);
    this.scene.fog.density += (fogDens - this.scene.fog.density) * lerpAmt;

    if (this.hemiLight) {
      this.targetHemiColor.setHex(hemiHex);
      this.targetHemiGround.setHex(groundHex);
      this.hemiLight.color.lerp(this.targetHemiColor, lerpAmt);
      this.hemiLight.groundColor.lerp(this.targetHemiGround, lerpAmt);
    }
    if (this.dirLight) {
      this.targetDirColor.setHex(dirHex);
      this.dirLight.color.lerp(this.targetDirColor, lerpAmt);
    }
  }

  updateAmbientAtmosphere(dt, focusX = null) {
    const cx = focusX !== null ? focusX : this.camTarget.x;
    // Culling por distancia de luces de zona y antorchas (reduce luces activas de ~26 a ~5 -> mucho más FPS!)
    for (const zl of this.zoneLights) {
      zl.visible = Math.abs(zl.position.x - cx) < this.maxLightDist;
    }
    // Parpadeo cálido de antorchas cercanas
    for (const t of this.torchLights) {
      const near = Math.abs(t.light.position.x - cx) < this.maxLightDist - 6;
      t.light.visible = near;
      if (near) {
        t.light.intensity = t.base + Math.sin(this.time * 11 + t.phase) * 1.8 + Math.cos(this.time * 19 + t.phase) * 0.9;
      }
    }
    // Motas de polvo / esporas flotando suavemente
    if (this.dustPoints) {
      const attr = this.dustPoints.geometry.attributes.position;
      const arr = attr.array;
      for (let i = 0; i < this.dustSpeeds.length; i++) {
        arr[i * 3 + 1] += this.dustSpeeds[i] * dt * 0.6;
        arr[i * 3] += Math.sin(this.time * 0.7 + i) * dt * 0.25;
        if (arr[i * 3 + 1] > 9.2) arr[i * 3 + 1] = 0.5;
      }
      attr.needsUpdate = true;
    }
    // Brasas incandescentes subiendo
    if (this.emberPoints) {
      const attr = this.emberPoints.geometry.attributes.position;
      const arr = attr.array;
      for (let i = 0; i < this.emberSpeed.length; i++) {
        arr[i * 3 + 1] += this.emberSpeed[i] * dt;
        arr[i * 3] = this.emberBaseX[i] + Math.sin(this.time * 1.9 + i * 0.7) * 0.65;
        if (arr[i * 3 + 1] > 9.4) arr[i * 3 + 1] = 0.25;
      }
      attr.needsUpdate = true;
    }
    // Balanceo sutil de rayos volumétricos (god rays)
    for (const r of this.godRays) {
      r.mat.opacity = r.base * (0.82 + Math.sin(this.time * 1.2 + r.phase) * 0.22);
      r.mesh.rotation.z = r.baseRz + Math.sin(this.time * 0.5 + r.phase) * 0.03;
    }
    // Niebla baja deslizándose por el suelo
    for (const m of this.mistPlanes) {
      m.mesh.position.x = m.baseX + Math.sin(this.time * 0.22 + m.phase) * 2.2;
      m.mesh.position.z = m.baseZ + Math.cos(this.time * 0.18 + m.phase) * 1.4;
    }
    // Decaimiento de destellos dinámicos de combate
    for (const fl of this.flashLights) {
      if (fl.life > 0) {
        fl.life = Math.max(0, fl.life - dt);
        fl.light.intensity = fl.base * (fl.life / fl.maxLife);
        if (fl.life <= 0) fl.light.visible = false;
      }
    }
  }

  updateRigAnim(rig, desired) {
    if (!rig?.actions) return;
    if (rig.current === desired) return;
    const next = rig.actions[desired] || rig.actions.idle;
    const prev = rig.actions[rig.current];
    if (!next) return;
    if (prev && prev !== next) prev.fadeOut(0.14);
    next.reset().fadeIn(0.14).play();
    rig.current = desired;
  }

  updateCustomAnim(customModel, desired) {
    const ud = customModel.userData;
    if (!ud.actions || ud.currentAction === desired) return;
    const next = ud.actions[desired] || ud.actions.idle;
    const prev = ud.actions[ud.currentAction];
    if (next && next !== prev) {
      if (prev) prev.fadeOut(0.15);
      next.reset().fadeIn(0.15).play();
      ud.currentAction = desired;
    }
  }

  createHazardMesh(hz) {
    const g = new THREE.Group();
    const color = hz.color || 0xff3b30;

    if (hz.shape === 'beam') {
      // Lanzallamas giratorio de AXE
      const len = hz.length || 15;
      const wid = hz.width || 2.6;
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(wid, len),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.z = len / 2;
      const core = new THREE.Mesh(
        new THREE.PlaneGeometry(wid * 0.45, len),
        new THREE.MeshBasicMaterial({ color: 0xffe46b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      core.rotation.x = -Math.PI / 2;
      core.position.set(0, 0.04, len / 2);
      g.add(beam, core);
      return g;
    }

    if (hz.shape === 'cone') {
      // FIX: -arc / 2 - Math.PI / 2 apunta hacia +Z local, que al rotar Y por atan2(dx, dz) apunta 100% AL FRENTE del cursor!
      const r = hz.radius || 7;
      const arc = hz.arc || 1.3;
      const start = -arc / 2 - Math.PI / 2;
      const geo = new THREE.CircleGeometry(r, 28, start, arc);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: hz.opacity ?? 0.34 })
      );
      mesh.rotation.x = -Math.PI / 2;

      // Borde exterior brillante estilo Diablo/WoW
      const rim = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.1, r - 0.18), r, 28, 1, start, arc),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      );
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.01;

      // Aristas laterales del cono
      const edgeMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
      const leftPt = new THREE.Vector3(Math.sin(-arc / 2) * r, 0.02, Math.cos(-arc / 2) * r);
      const rightPt = new THREE.Vector3(Math.sin(arc / 2) * r, 0.02, Math.cos(arc / 2) * r);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        leftPt, new THREE.Vector3(0, 0.02, 0), rightPt
      ]);
      const edges = new THREE.Line(lineGeo, edgeMat);

      g.add(mesh, rim, edges);
      return g;
    }

    // Círculo estándar (telegraph, charco Cacique, aura curación, ventisca)
    const r = hz.radius || 4;
    const border = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.1, r - 0.22), r, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    border.rotation.x = -Math.PI / 2;
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(r, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: hz.opacity ?? 0.25 })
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
    const beamCol = drop.kind === 'flask' ? 0x69e05a : (drop.kind === 'bollo' ? 0xffd54f : rar.beam);
    const beamH = drop.kind === 'bollo' ? 12 : (drop.kind === 'flask' ? 4.0 : Math.max(4.4, rar.beamH + 1.2));

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.52, beamH, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: beamCol, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    beam.position.y = beamH / 2;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 28),
      new THREE.MeshBasicMaterial({ color: beamCol, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(drop.kind === 'bollo' ? 0.58 : 0.36, 0),
      new THREE.MeshStandardMaterial({ color: beamCol, emissive: beamCol, emissiveIntensity: 2.0, roughness: 0.16, metalness: 0.3 })
    );
    orb.position.y = 0.56;

    g.add(beam, ring, orb);
    g.userData.orb = orb;
    g.userData.ring = ring;
    return g;
  }

  updateWorldTag(key, x, y, z, opts = {}) {
    let el = this.worldTags.get(key);
    if (!el) {
      el = document.createElement('div');
      el.className = opts.cls || 'world-station-tag';
      if (opts.onClick) {
        el.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          e.preventDefault();
        });
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          el._onClick?.();
        });
      }
      this.overlayEl.appendChild(el);
      this.worldTags.set(key, el);
    }
    el.className = opts.cls || 'world-station-tag';
    el.textContent = opts.text || '';
    if (opts.color) {
      el.style.color = opts.color;
      el.style.borderColor = opts.color;
    }
    if (opts.title) el.title = opts.title;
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

  // ---- PARTÍCULAS & TEXTO FLOTANTE PROYECTADO ----
  spawnBurst(x, y, z, color = 0xff9933, count = 12) {
    // Destello de luz dinámica puntual en el impacto/hechizo
    const slot = this.flashEnabled === false ? null : (this.flashLights.find((f) => f.life <= 0) || this.flashLights[0]);
    if (slot) {
      slot.light.color.setHex(color);
      slot.light.position.set(x, Math.max(1.1, y), z);
      slot.light.intensity = slot.base;
      slot.light.visible = true;
      slot.life = slot.maxLife;
    }

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.18, 0.18),
        new THREE.MeshBasicMaterial({ color })
      );
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.0;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 3.0 + Math.random() * 5.0,
        vz: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.35
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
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
    this.floaters.push({
      el,
      pos: new THREE.Vector3(x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.8),
      life: 1.05,
      maxLife: 1.05
    });
  }

  updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.el.remove();
        this.floaters.splice(i, 1);
        continue;
      }
      f.pos.y += dt * 1.9;
      const p = f.pos.clone().project(this.camera);
      if (p.z > 1) {
        f.el.style.display = 'none';
      } else {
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

    const nameEl = el.querySelector('.np-name');
    nameEl.textContent = opts.downed
      ? (opts.isSelf ? `💀 ${name} (CAÍDO)` : `💀 ${name} [E Revivir]`)
      : (opts.stunned ? `💫 ${name}` : name);
    const fill = el.querySelector('.np-fill');
    const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
    fill.style.width = `${pct}%`;
  }

  removeNameplate(key) {
    const el = this.nameplates.get(key);
    if (el) {
      el.remove();
      this.nameplates.delete(key);
    }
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
