// Mon PC en 3D : modèle Blender exporté en glTF (tools/pc/build_pc.py).
// Les ventilateurs tournent, l'ARGB arc-en-ciel défile, on peut tourner autour à la souris ou au doigt.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const MODEL = "assets/models/pc.glb";
const DRACO = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

const stage = document.querySelector(".setup__stage");
if (stage) {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      init(stage);
    }
  }, { rootMargin: "500px 0px" });
  io.observe(stage);
}

// Même fond que les autres cadres du site (dégradés outremer et jaune), dessiné dans la scène.
function stageBackground() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#0F175E";
  g.fillRect(0, 0, 512, 512);
  const glow = (cx, cy, rx, ry, rgb, a) => {
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, `rgba(${rgb},${a})`);
    gr.addColorStop(0.6, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(-rx * 2, -rx * 2, rx * 4, rx * 4);
    g.restore();
  };
  glow(512, 512, 0.6 * 512, 0.8 * 512, "255,255,0", 0.32);
  glow(0.1 * 512, 0, 0.8 * 512, 1.1 * 512, "31,48,242", 0.6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Ombre de contact douce sous le boîtier.
function contactShadow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,8,0.75)");
  gr.addColorStop(0.55, "rgba(0,0,8,0.35)");
  gr.addColorStop(1, "rgba(0,0,8,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.66),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.0006;
  return m;
}

// Matériaux retouchés pour le réalisme : façade en plastique dur satiné, boîtier en métal mat, vernis, alu brossé.
const FINISH = {
  steel_black: { color: 0x1d1d20, metalness: 0.5, roughness: 0.52 },
  plastic_dark: { color: 0x161618, metalness: 0, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 },
  fan_frame_black: { color: 0x131315, metalness: 0, roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.4 },
  plastic_gloss: { color: 0x0b0b0c, metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 },
  glass_frit: { color: 0x060607, metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 },
  psu_black: { color: 0x151517, metalness: 0.35, roughness: 0.6 },
  anodized_black: { color: 0x131315, metalness: 0.75, roughness: 0.32 },
  gpu_shroud: { color: 0x1b1b1e, metalness: 0, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 },
  gpu_backplate: { color: 0x2b2b2f, metalness: 0.85, roughness: 0.4 },
  aluminium_fins: { color: 0xdadade, metalness: 1, roughness: 0.25 },
  heatsink_dark: { color: 0x1c1c1f, metalness: 0.8, roughness: 0.38 },
};

function init(stage) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  stage.dataset.ph = "Chargement du PC en 3D…";

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  } catch (err) {
    stage.dataset.ph = "La 3D n'est pas disponible sur ce navigateur.";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "setup__canvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label",
    "Mon PC en 3D : boîtier MSI MAG Forge 120A Airflow, carte graphique Gigabyte RTX 3070, ventirad Thermalright Phantom Spirit, ventilateurs ARGB. Glisser pour tourner autour.");
  stage.prepend(canvas);

  const scene = new THREE.Scene();
  scene.background = stageBackground();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  // Lumière principale fixe côté vitre, avec ombres douces au sol.
  const target = new THREE.Vector3(0, 0.225, 0);
  const sun = new THREE.DirectionalLight(0xfff3e6, 2.4);
  sun.position.set(-0.95, 1.0, 0.75);
  sun.target.position.copy(target);
  sun.castShadow = true;
  const sm = window.innerWidth < 700 ? 1024 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7, near: 0.5, far: 4 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.0008;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xc8d4ff, 0.7);
  rim.position.set(0.8, 0.9, -1.0);
  scene.add(rim);

  // Sol invisible qui ne garde que les ombres.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ color: 0x02041a, opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground, contactShadow());

  // Lumière colorée des ventilateurs ARGB qui se reflète dans le boîtier (coordonnées glTF : y en haut, façade vers +z).
  const spill = [
    [-0.05, 0.27, 0.09], [-0.06, 0.40, -0.03], [-0.06, 0.34, -0.13],
  ].map((p, i) => {
    const l = new THREE.PointLight(0xffffff, 0.012, 0.5, 2);
    l.position.set(...p);
    l.userData.phase = i * 0.33;
    scene.add(l);
    return l;
  });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = !reduce;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.55;
  controls.minPolarAngle = 0.18 * Math.PI;
  controls.maxPolarAngle = 0.6 * Math.PI;
  canvas.style.touchAction = "pan-y"; // le défilement vertical de la page reste possible au doigt

  // Rendu : MSAA + bloom pour que l'ARGB rayonne.
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Vue de départ : trois quarts côté vitre, comme sur les photos.
  const base = new THREE.Spherical().setFromVector3(new THREE.Vector3(-0.8, 0.26, 0.52));
  const RADIUS = 0.335;
  let dist = 1.3;
  const fit = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    dist = (RADIUS / Math.sin(Math.min(vfov, hfov) / 2)) * 0.98;
    camera.updateProjectionMatrix();
    const off = camera.position.clone().sub(target);
    if (off.lengthSq() < 1e-6) off.setFromSpherical(base);
    camera.position.copy(target).add(off.setLength(dist));
    camera.lookAt(target);
    if (reduce) render();
  };
  camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(base));

  const rotors = [], rgbMats = [], strips = [];
  const render = () => composer.render();

  const draco = new DRACOLoader().setDecoderPath(DRACO);
  new GLTFLoader().setDRACOLoader(draco).load(MODEL, (gltf) => {
    const pc = gltf.scene;
    const aniso = renderer.capabilities.getMaxAnisotropy();
    const finishes = {};
    pc.traverse((o) => {
      if (o.name.startsWith("rotor_")) rotors.push(o);
      if (!o.isMesh) return;
      let m = o.material;
      const name = m.name || "";
      if (FINISH[name]) {
        o.material = finishes[name] ||= new THREE.MeshPhysicalMaterial({ name, side: m.side, ...FINISH[name] });
        m = o.material;
      }
      o.castShadow = !m.transparent && m.alphaTest === 0;
      o.receiveShadow = true;
      if (name.startsWith("perf_")) {
        // Tôles perforées : fondu d'alpha (les trous trop fins pour l'écran deviennent un voile, sans moirage).
        m.alphaTest = 0;
        m.transparent = true;
        m.depthWrite = false;
        if (m.map) m.map.anisotropy = aniso;
        o.castShadow = false;
        o.renderOrder = 4;
      } else if (m.transparent) {
        m.depthWrite = false;
        o.renderOrder = 2;
      }
      if (name === "glass_tint") {
        o.renderOrder = 10;
        m.opacity = 0.12;
        m.roughness = 0.04;
        // Léger reflet du verre trempé, ajouté par-dessus la teinte.
        const refl = new THREE.Mesh(o.geometry, new THREE.MeshPhysicalMaterial({
          color: 0x000000, roughness: 0.05, metalness: 0, ior: 1.52, specularIntensity: 1, envMapIntensity: 1.3,
          transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        refl.renderOrder = 11;
        o.add(refl);
      }
      if (o.name.startsWith("rgb_") && name === "rgb_glow") {
        // Chaque ventilateur a sa propre copie de l'arc-en-ciel, décalée selon sa hauteur : la vague tourne.
        const mm = m.clone();
        mm.emissiveMap = m.emissiveMap.clone();
        mm.emissiveMap.center.set(0.5, 0.5);
        mm.emissiveMap.needsUpdate = true;
        mm.color.set(0x000000);
        mm.emissiveIntensity = 2.2;
        mm.blending = THREE.AdditiveBlending;
        mm.transparent = true;
        mm.depthWrite = false;
        o.material = mm;
        o.castShadow = false;
        o.renderOrder = 3;
        const wp = o.getWorldPosition(new THREE.Vector3());
        mm.userData.phase = wp.y * 6 + wp.z * 3;
        rgbMats.push(mm);
      }
      if (name === "glow_gpu_logo" || name === "glow_power") m.emissiveIntensity = 1.4;
      if (name === "fan_hub_frost") m.opacity = 0.35;
      if (name === "rgb_strip") {
        m.emissiveMap.wrapS = THREE.RepeatWrapping;
        m.emissiveMap.needsUpdate = true;
        m.emissiveIntensity = 3.5;
        strips.push(m.emissiveMap);
      }
    });
    scene.add(pc);
    stage.removeAttribute("data-ph");
    stage.classList.add("is-ready");
    fit();
    start();
  }, undefined, () => {
    stage.dataset.ph = "Le modèle 3D n'a pas pu se charger.";
    canvas.remove();
  });

  // Animation : ventilateurs, ARGB, légère oscillation de la caméra tant qu'on ne touche à rien.
  const clock = new THREE.Clock();
  const sph = new THREE.Spherical(), off = new THREE.Vector3(), col = new THREE.Color();
  let t = 0, idle = true, idleTimer = 0, running = false, visible = true, raf = 0;
  controls.addEventListener("start", () => { idle = false; clearTimeout(idleTimer); });
  controls.addEventListener("end", () => { idleTimer = setTimeout(() => (idle = true), 3500); });
  if (reduce) controls.addEventListener("change", render);

  const frame = () => {
    raf = 0;
    if (!running || !visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt;
    for (const r of rotors) r.rotateY((r.userData.spin || 8) * dt);
    for (const m of rgbMats) m.emissiveMap.rotation = -(t * 1.4 + m.userData.phase);
    for (const s of strips) s.offset.x = -t * 0.18;
    spill.forEach((l) => l.color.copy(col.setHSL((t * 0.22 + l.userData.phase) % 1, 1, 0.55)));
    if (idle) {
      off.copy(camera.position).sub(target);
      sph.setFromVector3(off);
      let d = base.theta + 0.38 * Math.sin(t * 0.21) - sph.theta;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      sph.theta += d * 0.025;
      sph.phi += (base.phi - sph.phi) * 0.025;
      camera.position.copy(target).add(off.setFromSpherical(sph));
    }
    controls.update();
    render();
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    running = true;
    if (reduce) { render(); return; }
    clock.getDelta();
    if (!raf) raf = requestAnimationFrame(frame);
  };

  new ResizeObserver(fit).observe(stage);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && running && !reduce && !raf) { clock.getDelta(); raf = requestAnimationFrame(frame); }
  }).observe(stage);
  fit();
}
