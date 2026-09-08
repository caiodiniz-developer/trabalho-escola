/**
 * Camada 3D da central — cidade FICTÍCIA de NOVA AURORA.
 *
 * Renderiza prédios, malha viária, partículas, radar, feixes de ocorrência,
 * rotas simuladas e a câmera cinematográfica controlada por GSAP.
 * Nenhum dado geoespacial real é utilizado.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { buildGroundTexture, WORLD } from '../sim/city';
import { districtAt } from '../data/locations';
import type { CityData } from '../sim/city';
import type { Vec2 } from '../types';

const FOG_COLOR = 0x05070a;

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
  depth: number;
}

export interface BeamSpec {
  id: string;
  pos: Vec2;
  color: string;
  intensidade: number;
}

export interface DotSpec {
  id: string;
  pos: Vec2;
  color: string;
}

type FrameCb = (project: (p: Vec2, altura?: number) => ProjectedPoint, dt: number) => void;

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */

const BUILDING_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vN;
varying float vLocalY;
varying vec3 vTint;

void main() {
  vLocalY = position.y;
  vTint = instanceColor;
  vec4 instPos = instanceMatrix * vec4(position, 1.0);
  vec4 world = modelMatrix * instPos;
  vWorld = world.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const BUILDING_FRAG = /* glsl */ `
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
uniform float uWindows;
uniform float uTime;
uniform vec3 uLightDir;
uniform vec3 uCorSol;
uniform vec3 uCorCeu;
uniform vec3 uCorChao;
uniform vec3 uFocus;
uniform float uFocusRadius;
uniform float uFocusAmt;

varying vec3 vWorld;
varying vec3 vN;
varying float vLocalY;
varying vec3 vTint;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 N = normalize(vN);
  vec3 L = normalize(uLightDir);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 H = normalize(L + V);

  float lambert = max(dot(N, L), 0.0);
  // meia-lambert: preenche as faces em sombra sem estourar as iluminadas
  float meia = pow(dot(N, L) * 0.5 + 0.5, 1.6);
  float top = step(0.85, N.y);
  float side = 1.0 - top;

  // hemisférica: céu por cima, reflexo do asfalto por baixo
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambiente = mix(uCorChao, uCorCeu, hemi);

  vec3 albedo = mix(vec3(0.030, 0.038, 0.050), vTint * 0.16, 0.55);
  vec3 base = albedo * (ambiente + uCorSol * (lambert * 0.85 + meia * 0.35));

  // especular suave: dá materialidade às fachadas
  float spec = pow(max(dot(N, H), 0.0), 42.0) * side;
  base += uCorSol * spec * 0.32;

  float g = clamp(vLocalY, 0.0, 1.0);
  // oclusão de contato: escurece a base, onde a luz do céu não chega
  float ao = smoothstep(0.0, 0.16, g) * 0.55 + 0.45;
  base *= ao;
  base += vTint * 0.045 * pow(g, 2.2);

  // fresnel discreto na silhueta
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.5) * side;
  base += uCorCeu * fres * 0.55;

  // janelas fictícias
  vec2 cell = vec2(floor((vWorld.x + vWorld.z * 0.61) / 7.5), floor(vWorld.y / 6.2));
  float gx = fract((vWorld.x + vWorld.z * 0.61) / 7.5);
  float gy = fract(vWorld.y / 6.2);
  float win = step(0.30, gx) * step(gx, 0.78) * step(0.32, gy) * step(gy, 0.80);
  float lit = step(0.58, hash(cell));
  float flick = 0.86 + 0.14 * sin(uTime * 1.7 + hash(cell) * 40.0);
  vec3 winCol = vec3(1.0, 0.68, 0.32) * 0.30 + vTint * 0.10;
  base += winCol * win * lit * side * uWindows * flick * 1.15;

  // aresta superior holográfica
  float rim = smoothstep(0.955, 1.0, g) * side;
  base += vec3(0.12, 0.42, 0.80) * rim * 0.7;
  base += uCorCeu * top * 0.85 + uCorSol * top * 0.20;

  // halo discreto de foco da ocorrência selecionada (só realça as arestas)
  float dFocus = distance(vWorld.xz, uFocus.xz);
  float focusRing = (1.0 - smoothstep(uFocusRadius * 0.4, uFocusRadius, dFocus)) * uFocusAmt;
  base += vec3(1.0, 0.28, 0.34) * focusRing * (0.012 + rim * 0.30);

  float d = length(vWorld - cameraPosition);
  float f = smoothstep(uFogNear, uFogFar, d);
  gl_FragColor = vec4(mix(base, uFog, f), 1.0);
}
`;

const PARTICLE_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute float aSeed;
attribute float aSize;
varying float vAlpha;

void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.32 + aSeed * 12.0) * 26.0;
  p.x += sin(uTime * 0.18 + aSeed * 7.0) * 18.0;
  p.z += cos(uTime * 0.21 + aSeed * 9.0) * 18.0;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = -mv.z;
  // some quando muito perto da câmera para não virar um borrão gigante
  float perto = smoothstep(60.0, 420.0, dist);
  vAlpha = smoothstep(3200.0, 500.0, dist) * perto * (0.30 + 0.55 * fract(aSeed * 3.7));
  gl_PointSize = min(aSize * uPixelRatio * (420.0 / max(dist, 1.0)), 7.0);
  gl_Position = projectionMatrix * mv;
}
`;

const PARTICLE_FRAG = /* glsl */ `
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.05, d) * vAlpha;
  gl_FragColor = vec4(vec3(0.45, 0.70, 1.0), a);
}
`;

const RADAR_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float ang = atan(p.y, p.x);
  float sweepAng = mod(-uTime * 0.65, 6.2831853);
  float diff = mod(ang - sweepAng + 6.2831853, 6.2831853);
  float sweep = pow(1.0 - clamp(diff / 1.5, 0.0, 1.0), 3.0);

  float rings = 0.0;
  for (int i = 1; i <= 4; i++) {
    float rr = float(i) / 4.0;
    rings += smoothstep(0.006, 0.0, abs(r - rr)) * 0.6;
  }
  float pulse = smoothstep(0.02, 0.0, abs(r - fract(uTime * 0.14))) * 0.55;
  float cross_ = smoothstep(0.004, 0.0, abs(p.x)) * 0.35 + smoothstep(0.004, 0.0, abs(p.y)) * 0.35;
  float edge = smoothstep(0.02, 0.0, abs(r - 1.0)) * 0.9;

  float a = (sweep * 0.42 + rings * 0.18 + pulse * 0.25 + cross_ * 0.10 + edge * 0.35);
  a *= (1.0 - smoothstep(0.85, 1.0, r) * 0.35);
  vec3 col = mix(vec3(0.10, 0.55, 1.0), vec3(0.35, 0.85, 1.0), sweep);
  gl_FragColor = vec4(col, a * uOpacity);
}
`;

const RADAR_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BEAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const BEAM_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  float fade = pow(1.0 - vUv.y, 1.9);
  float pulse = 0.65 + 0.35 * sin(uTime * 2.6 - vUv.y * 9.0);
  float scan = smoothstep(0.02, 0.0, abs(fract(vUv.y * 3.0 - uTime * 0.45) - 0.5) - 0.46);
  float edge = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
  float a = (fade * 0.55 + scan * 0.35) * pulse * uOpacity * (0.35 + edge * 0.9);
  gl_FragColor = vec4(uColor, a);
}
`;

const ROUTE_VERT = /* glsl */ `
attribute float aDist;
varying float vDist;
void main() {
  vDist = aDist;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ROUTE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uTime;
uniform float uProgress;
uniform float uTotal;
varying float vDist;

void main() {
  float done = step(vDist, uProgress * uTotal);
  float dash = smoothstep(0.45, 0.5, abs(fract(vDist * 0.028 - uTime * 0.9) - 0.5));
  float head = smoothstep(60.0, 0.0, abs(vDist - uProgress * uTotal));
  float a = mix(0.16, 0.85, done) * (0.42 + dash * 0.58) + head * 0.9;
  gl_FragColor = vec4(uColor + vec3(0.5) * head, a);
}
`;

/* ------------------------------------------------------------------ */
/* Cena                                                                */
/* ------------------------------------------------------------------ */

export class NexusCity {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private clock = new THREE.Clock();
  private container!: HTMLElement;
  private raf = 0;
  private ro?: ResizeObserver;
  private disposed = false;

  private buildings?: THREE.InstancedMesh;
  private buildingMat!: THREE.ShaderMaterial;
  private ground!: THREE.Mesh;
  private groundTex!: THREE.CanvasTexture;
  private particles?: THREE.Points;
  private particleMat!: THREE.ShaderMaterial;
  private radar?: THREE.Mesh;
  private radarMat!: THREE.ShaderMaterial;
  private gridHelper?: THREE.LineSegments;

  private beams = new Map<string, { group: THREE.Group; mat: THREE.ShaderMaterial; ring: THREE.Mesh }>();
  private dots = new Map<string, { mesh: THREE.Group; target: THREE.Vector3; halo: THREE.Mesh }>();
  private routes = new Map<string, { line: THREE.Line; mat: THREE.ShaderMaterial; pulses: THREE.Mesh[]; pts: Vec2[]; total: number }>();
  private links = new Map<string, THREE.Line>();

  /** rig de câmera controlado por GSAP */
  readonly rig = { tx: 0, tz: -60, dist: 1580, polar: 1.16, azim: -0.35, zoom: 0.92, roll: 0 };
  private idleDrift = true;
  private followGetter: (() => Vec2 | null) | null = null;
  private frameCbs: FrameCb[] = [];
  private tmpV = new THREE.Vector3();
  private quality: 'alta' | 'media' | 'baixa' = 'alta';
  private ceu?: THREE.Mesh;
  private materiaisChao: THREE.Material[] = [];
  private sol!: THREE.DirectionalLight;
  private gotas: THREE.Points | null = null;
  private matGotas: THREE.ShaderMaterial | null = null;
  private frameAcc = 0;
  private frameCount = 0;
  private ultimoFrame = 0;

  private static _glow: THREE.Texture | null = null;
  /** Gradiente radial reaproveitado por todos os brilhos de chão. */
  static texGlow() {
    if (NexusCity._glow) return NexusCity._glow;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    NexusCity._glow = new THREE.CanvasTexture(cv);
    return NexusCity._glow;
  }

  /* ------------------------- ciclo de vida ------------------------- */

  mount(container: HTMLElement, city: CityData) {
    this.container = container;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 900 ? 1.15 : 1.5));
    this.renderer.setSize(w, h);
    this.renderer.setClearColor(FOG_COLOR, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(FOG_COLOR, 1700, 6400);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 2, 9000);
    this.updateCamera();

    /* ---- chão / mapa ---- */
    const texCanvas = buildGroundTexture(city);
    this.groundTex = new THREE.CanvasTexture(texCanvas);
    this.groundTex.colorSpace = THREE.SRGBColorSpace;
    this.groundTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.groundTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.groundTex.generateMipmaps = true;

    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD * 2, WORLD * 2, 1, 1),
      new THREE.MeshStandardMaterial({
        map: this.groundTex,
        // o mapa foi desenhado escuro para leitura: compensa a perda ao ser iluminado
        color: new THREE.Color(1.45, 1.45, 1.5),
        roughness: 0.96,
        metalness: 0.02,
        fog: true,
      }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.4;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    /* extensão escura além do limite fictício, para o horizonte não "cortar" */
    const entorno = new THREE.Mesh(
      new THREE.RingGeometry(WORLD * 1.41, WORLD * 6, 72),
      new THREE.MeshBasicMaterial({ color: 0x080b11, side: THREE.DoubleSide, fog: true }),
    );
    entorno.rotation.x = -Math.PI / 2;
    entorno.position.y = -1.5;
    this.scene.add(entorno);

    /* ---- céu, luzes e relevo do chão ---- */
    this.buildChaoCidade(city);
    this.buildCeu();
    this.buildLuzes();

    /* ---- malha luminosa sobre as avenidas ---- */
    this.buildGrid(city);

    /* ---- prédios ---- */
    this.buildBuildings(city);

    /* ---- partículas ---- */
    this.buildParticles();

    /* ---- radar de área ---- */
    this.buildRadar();

    /* ---- pós-processamento ---- */
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.72, 0.6, 0.3);
    this.composer.addPass(this.bloom);
    // converte o buffer linear de volta para sRGB — sem isso a cena sai quase preta
    this.composer.addPass(new OutputPass());
    this.composer.setSize(w, h);

    /* ---- interação ---- */
    this.bindPointer();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);

    this.loop();
  }

  /**
   * Chão de cidade de verdade: quadras com calçada em relevo, lotes,
   * parques com grama e faixas nas avenidas. Antes era só uma textura pintada.
   */
  private buildChaoCidade(city: CityData) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);

    const matCalcada = new THREE.MeshStandardMaterial({ color: 0x39414f, roughness: 0.94, metalness: 0.02 });
    const matLote = new THREE.MeshStandardMaterial({ color: 0x232a35, roughness: 0.96, metalness: 0.02 });
    const matGrama = new THREE.MeshStandardMaterial({ color: 0x1d3a26, roughness: 1, metalness: 0 });

    const calcadas: THREE.Matrix4[] = [];
    const lotes: THREE.Matrix4[] = [];
    const gramados: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4();

    for (let i = 0; i < city.gridX.length - 1; i++) {
      for (let j = 0; j < city.gridZ.length - 1; j++) {
        const gx0 = city.gridX[i];
        const gx1 = city.gridX[i + 1];
        const gz0 = city.gridZ[j];
        const gz1 = city.gridZ[j + 1];
        const x0 = gx0.p + (gx0.major ? 13 : 8);
        const x1 = gx1.p - (gx1.major ? 13 : 8);
        const z0 = gz0.p + (gz0.major ? 13 : 8);
        const z1 = gz1.p - (gz1.major ? 13 : 8);
        const w = x1 - x0;
        const d = z1 - z0;
        if (w < 20 || d < 20) continue;
        const cx = (x0 + x1) / 2;
        const cz = (z0 + z1) / 2;
        if (Math.abs(cx) > WORLD || Math.abs(cz) > WORLD) continue;

        const dist = districtAt(cx, cz);
        if (dist.kind === 'parque') {
          m.makeScale(w, 1.1, d);
          m.setPosition(cx, 0, cz);
          gramados.push(m.clone());
          continue;
        }

        m.makeScale(w, 2.2, d);
        m.setPosition(cx, 0, cz);
        calcadas.push(m.clone());

        const lw = w - 13;
        const ld = d - 13;
        if (lw > 12 && ld > 12) {
          m.makeScale(lw, 2.6, ld);
          m.setPosition(cx, 0, cz);
          lotes.push(m.clone());
        }
      }
    }

    const criar = (mat: THREE.Material, lista: THREE.Matrix4[]) => {
      if (!lista.length) return;
      const malha = new THREE.InstancedMesh(geo, mat, lista.length);
      lista.forEach((mm, k) => malha.setMatrixAt(k, mm));
      malha.instanceMatrix.needsUpdate = true;
      malha.frustumCulled = false;
      malha.receiveShadow = true;
      malha.castShadow = true;
      malha.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      this.scene.add(malha);
    };
    criar(matCalcada, calcadas);
    criar(matLote, lotes);
    criar(matGrama, gramados);

    /* faixas centrais das avenidas, um dedo acima do asfalto */
    const geoFaixa = new THREE.PlaneGeometry(1, 1);
    geoFaixa.rotateX(-Math.PI / 2);
    const matFaixa = new THREE.MeshStandardMaterial({
      color: 0x9a8443,
      roughness: 0.7,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const tracos: THREE.Matrix4[] = [];
    for (const r of city.roads) {
      if (r.kind !== 'avenida') continue;
      const comprimento = r.horizontal ? Math.abs(r.b.x - r.a.x) : Math.abs(r.b.z - r.a.z);
      const passo = 44;
      const n = Math.floor(comprimento / passo);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) * passo - comprimento / 2;
        const mm = new THREE.Matrix4();
        if (r.horizontal) {
          mm.makeScale(16, 1, 1.6);
          mm.setPosition(t, 0.5, r.a.z);
        } else {
          mm.makeScale(1.6, 1, 16);
          mm.setPosition(r.a.x, 0.5, t);
        }
        tracos.push(mm);
      }
    }
    if (tracos.length) {
      const malha = new THREE.InstancedMesh(geoFaixa, matFaixa, tracos.length);
      tracos.forEach((mm, k) => malha.setMatrixAt(k, mm));
      malha.instanceMatrix.needsUpdate = true;
      malha.frustumCulled = false;
      malha.receiveShadow = true;
      this.scene.add(malha);
    }

    this.materiaisChao = [matCalcada, matLote, matGrama, matFaixa];
  }

  /** Domo de céu com gradiente: substitui o fundo chapado. */
  private buildCeu() {
    const geo = new THREE.SphereGeometry(WORLD * 5.5, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uAlto: { value: new THREE.Color(0x040610) },
        uMeio: { value: new THREE.Color(0x0b1220) },
        uBaixo: { value: new THREE.Color(0x16233a) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 uAlto; uniform vec3 uMeio; uniform vec3 uBaixo;
        varying vec3 vP;
        void main() {
          float h = clamp(normalize(vP).y * 0.5 + 0.5, 0.0, 1.0);
          vec3 c = mix(uBaixo, uMeio, smoothstep(0.42, 0.58, h));
          c = mix(c, uAlto, smoothstep(0.58, 0.95, h));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.ceu = new THREE.Mesh(geo, mat);
    this.ceu.frustumCulled = false;
    this.scene.add(this.ceu);
  }

  /** Luar rasante com sombras longas — o que dá volume à cidade. */
  private buildLuzes() {
    this.scene.add(new THREE.HemisphereLight(0x2b3a5c, 0x0a0f18, 1.9));
    this.scene.add(new THREE.AmbientLight(0x18223a, 1.25));

    this.sol = new THREE.DirectionalLight(0x9fb8e4, 2.4);
    this.sol.position.set(620, 700, 420);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(1024, 1024);
    this.sol.shadow.camera.near = 200;
    this.sol.shadow.camera.far = 2600;
    const s = 900;
    this.sol.shadow.camera.left = -s;
    this.sol.shadow.camera.right = s;
    this.sol.shadow.camera.top = s;
    this.sol.shadow.camera.bottom = -s;
    this.sol.shadow.bias = -0.0006;
    this.sol.shadow.normalBias = 1.4;
    // sombra presente, mas sem virar buraco preto
    (this.sol.shadow as unknown as { intensity: number }).intensity = 0.6;
    this.scene.add(this.sol, this.sol.target);
  }

  private buildGrid(city: CityData) {
    const pts: number[] = [];
    for (const r of city.roads) {
      if (r.kind === 'rua') continue;
      pts.push(r.a.x, 0.6, r.a.z, r.b.x, 0.6, r.b.z);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x2ea6ff,
      transparent: true,
      opacity: 0.16,
      fog: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.gridHelper = new THREE.LineSegments(geo, mat);
    this.scene.add(this.gridHelper);
  }

  private buildBuildings(city: CityData) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);

    this.buildingMat = new THREE.ShaderMaterial({
      vertexShader: BUILDING_VERT,
      fragmentShader: BUILDING_FRAG,
      uniforms: {
        uFog: { value: new THREE.Color(FOG_COLOR) },
        uFogNear: { value: 1700 },
        uFogFar: { value: 6400 },
        uWindows: { value: 1 },
        uTime: { value: 0 },
        uLightDir: { value: new THREE.Vector3(0.42, 0.68, 0.3).normalize() },
        uCorSol: { value: new THREE.Color(0x6f8fc4) },
        uCorCeu: { value: new THREE.Color(0x131d30) },
        uCorChao: { value: new THREE.Color(0x070a10) },
        uFocus: { value: new THREE.Vector3(0, 0, 0) },
        uFocusRadius: { value: 210 },
        uFocusAmt: { value: 0 },
      },
      fog: false,
    });

    const count = city.buildings.length;
    const mesh = new THREE.InstancedMesh(geo, this.buildingMat, count);
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const b = city.buildings[i];
      m.makeScale(b.w, b.h, b.d);
      m.setPosition(b.x, 2.6, b.z);
      mesh.setMatrixAt(i, m);
      color.set(b.tint);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    // o material é customizado, mas a geometria não é deformada:
    // o depth material padrão do three dá conta do mapa de sombra
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.buildings = mesh;
    this.scene.add(mesh);
  }

  private buildParticles() {
    const N = 1600;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const size = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * WORLD * 2.4;
      pos[i * 3 + 1] = 20 + Math.random() * 520;
      pos[i * 3 + 2] = (Math.random() - 0.5) * WORLD * 2.4;
      seed[i] = Math.random();
      size[i] = 1.2 + Math.random() * 3.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: this.renderer.getPixelRatio() } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(geo, this.particleMat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
  }

  private buildRadar() {
    this.radarMat = new THREE.ShaderMaterial({
      vertexShader: RADAR_VERT,
      fragmentShader: RADAR_FRAG,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.22 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.radar = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 1.85, WORLD * 1.85), this.radarMat);
    this.radar.rotation.x = -Math.PI / 2;
    this.radar.position.y = 1.4;
    this.radar.frustumCulled = false;
    this.scene.add(this.radar);
  }

  /* ------------------------- câmera ------------------------- */

  private updateCamera() {
    const { tx, tz, dist, polar, azim } = this.rig;
    const sp = Math.sin(polar);
    this.camera.position.set(
      tx + dist * sp * Math.sin(azim),
      Math.max(46, dist * Math.cos(polar)),
      tz + dist * sp * Math.cos(azim),
    );
    this.camera.up.set(Math.sin(this.rig.roll), Math.cos(this.rig.roll), 0);
    this.camera.lookAt(tx, 0, tz);
  }

  private zoomToRig(zoom: number) {
    const z = Math.max(0.06, Math.min(1, zoom));
    // o ângulo fica sempre numa faixa cinematográfica: nada de topo-a-pino
    return { dist: 190 + Math.pow(z, 1.3) * 1450, polar: 0.86 + Math.pow(z, 0.85) * 0.34 };
  }

  /** Sequência cinematográfica: localizar → girar → aproximar. Nunca teleporta. */
  flyTo(pos: Vec2, zoom = 0.5, duration = 2.4) {
    const target = this.zoomToRig(zoom);
    const dx = pos.x - this.rig.tx;
    const dz = pos.z - this.rig.tz;
    const azimAlvo = Math.atan2(dx, dz) + Math.PI * 0.72;
    this.idleDrift = false;

    const tl = gsap.timeline({
      defaults: { ease: 'power3.inOut' },
      onComplete: () => {
        this.idleDrift = true;
      },
    });
    // 1. sobe um pouco e gira em direção ao alvo
    tl.to(
      this.rig,
      {
        dist: Math.max(this.rig.dist, target.dist) * 1.16,
        polar: 0.24,
        duration: duration * 0.34,
        ease: 'power2.out',
      },
      0,
    );
    tl.to(this.rig, { azim: azimAlvo, duration: duration * 0.62, ease: 'power2.inOut' }, 0);
    // 2. desloca o alvo até o ponto
    tl.to(this.rig, { tx: pos.x, tz: pos.z, duration: duration * 0.66, ease: 'power3.inOut' }, duration * 0.1);
    // 3. mergulho final
    tl.to(this.rig, { dist: target.dist, polar: target.polar, duration: duration * 0.5, ease: 'power3.inOut' }, duration * 0.5);
    tl.to(this.rig, { zoom, duration: duration * 0.5 }, duration * 0.5);
    return tl;
  }

  /** Abertura: câmera desce do alto girando. */
  introFly(duration = 4.2) {
    this.idleDrift = false;
    this.rig.dist = 3800;
    this.rig.polar = 0.5;
    this.rig.azim = -1.9;
    this.rig.tx = 0;
    this.rig.tz = 0;
    this.updateCamera();
    const tl = gsap.timeline({ onComplete: () => (this.idleDrift = true) });
    tl.to(this.rig, { dist: 1580, duration, ease: 'power3.inOut' }, 0)
      .to(this.rig, { polar: 1.16, duration, ease: 'power2.inOut' }, 0)
      .to(this.rig, { azim: -0.35, duration: duration * 1.05, ease: 'power2.inOut' }, 0)
      .to(this.rig, { tz: -60, duration, ease: 'power2.inOut' }, 0);
    return tl;
  }

  setZoom(zoom: number, duration = 0.9) {
    const t = this.zoomToRig(zoom);
    this.rig.zoom = zoom;
    gsap.to(this.rig, { dist: t.dist, polar: t.polar, duration, ease: 'power2.out' });
  }

  zoomBy(delta: number) {
    this.setZoom(Math.max(0.06, Math.min(1, this.rig.zoom + delta)), 0.55);
  }

  resetView(duration = 1.8) {
    this.idleDrift = false;
    this.followGetter = null;
    this.rig.zoom = 0.92;
    const t = this.zoomToRig(0.92);
    gsap.to(this.rig, {
      tx: 0,
      tz: -60,
      dist: t.dist,
      polar: t.polar,
      azim: -0.35,
      duration,
      ease: 'power3.inOut',
      onComplete: () => (this.idleDrift = true),
    });
  }

  /** Faz a câmera acompanhar suavemente um alvo móvel (agente em deslocamento). */
  setFollow(getter: (() => Vec2 | null) | null) {
    this.followGetter = getter;
  }

  /** Partículas convergindo para o ponto — usado ao focar uma ocorrência. */
  converge(pos: Vec2, color = '#ff2d3f') {
    const N = 46;
    const geo = new THREE.BufferGeometry();
    const pontos = new Float32Array(N * 3);
    const origem: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2 + Math.random();
      const raio = 170 + Math.random() * 190;
      const p = {
        x: pos.x + Math.cos(ang) * raio,
        y: 30 + Math.random() * 190,
        z: pos.z + Math.sin(ang) * raio,
      };
      origem.push(p);
      pontos[i * 3] = p.x;
      pontos[i * 3 + 1] = p.y;
      pontos[i * 3 + 2] = p.z;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pontos, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(color),
      size: 5.5,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);

    const estado = { t: 0 };
    gsap.to(estado, {
      t: 1,
      duration: 1.5,
      ease: 'power2.in',
      onUpdate: () => {
        const arr = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < N; i++) {
          const o = origem[i];
          arr[i * 3] = o.x + (pos.x - o.x) * estado.t;
          arr[i * 3 + 1] = o.y + (16 - o.y) * estado.t;
          arr[i * 3 + 2] = o.z + (pos.z - o.z) * estado.t;
        }
        geo.attributes.position.needsUpdate = true;
      },
      onComplete: () => {
        gsap.to(mat, {
          opacity: 0,
          duration: 0.3,
          onComplete: () => {
            this.scene.remove(pts);
            geo.dispose();
            mat.dispose();
          },
        });
      },
    });
  }

  /** Anel fino de "scanner" que varre o local da ocorrência. */
  scanner(pos: Vec2, color = '#ff2d3f') {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const disco = new THREE.Mesh(new THREE.RingGeometry(0.5, 60, 48, 1, 0, Math.PI * 0.55), mat);
    disco.rotation.x = -Math.PI / 2;
    disco.position.set(pos.x, 3.6, pos.z);
    this.scene.add(disco);
    gsap.to(disco.rotation, { z: Math.PI * 4, duration: 2.6, ease: 'power2.out' });
    gsap.to(mat, {
      opacity: 0,
      duration: 2.6,
      ease: 'power2.in',
      onComplete: () => {
        this.scene.remove(disco);
        disco.geometry.dispose();
        mat.dispose();
      },
    });
  }

  setFocusHalo(pos: Vec2 | null, amount = 1) {
    const u = this.buildingMat.uniforms;
    if (pos) u.uFocus.value.set(pos.x, 0, pos.z);
    gsap.to(u.uFocusAmt, { value: pos ? amount : 0, duration: 0.9, ease: 'power2.out' });
  }

  setBloom(strength: number, duration = 0.8) {
    gsap.to(this.bloom, { strength, duration, ease: 'power2.out' });
  }

  /** Flash de alerta na cena inteira. */
  flash(color = 0xff2d3f) {
    const o = { v: 0 };
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 4, WORLD * 4), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 3;
    this.scene.add(plane);
    gsap.to(o, {
      v: 1,
      duration: 0.12,
      onUpdate: () => (mat.opacity = 0.18 * (1 - Math.abs(o.v * 2 - 1))),
      yoyo: true,
      repeat: 1,
      onComplete: () => {
        this.scene.remove(plane);
        plane.geometry.dispose();
        mat.dispose();
      },
    });
  }

  /* ------------------------- feixes de ocorrência ------------------------- */

  syncBeams(list: BeamSpec[]) {
    const vistos = new Set(list.map((b) => b.id));
    for (const [id, b] of this.beams) {
      if (!vistos.has(id)) {
        gsap.to(b.mat.uniforms.uOpacity, {
          value: 0,
          duration: 0.5,
          onComplete: () => {
            this.scene.remove(b.group);
            b.group.traverse((o) => {
              const mm = o as THREE.Mesh;
              if (mm.geometry) mm.geometry.dispose();
            });
            b.mat.dispose();
          },
        });
        this.beams.delete(id);
      }
    }
    for (const spec of list) {
      const existente = this.beams.get(spec.id);
      if (existente) {
        existente.group.position.set(spec.pos.x, 0, spec.pos.z);
        (existente.mat.uniforms.uColor.value as THREE.Color).set(spec.color);
        ((existente.ring.material as THREE.MeshBasicMaterial).color as THREE.Color).set(spec.color);
        continue;
      }
      const group = new THREE.Group();
      group.position.set(spec.pos.x, 0, spec.pos.z);

      const mat = new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        uniforms: {
          uColor: { value: new THREE.Color(spec.color) },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(9, 14, 420, 14, 1, true), mat);
      cyl.position.y = 210;
      group.add(cyl);

      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(spec.color),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(26, 32, 48), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.4;

      // a luz do feixe "encosta" no asfalto
      const chao = new THREE.Mesh(
        new THREE.PlaneGeometry(150, 150),
        new THREE.MeshBasicMaterial({
          map: NexusCity.texGlow(),
          color: new THREE.Color(spec.color),
          transparent: true,
          opacity: 0.3 * spec.intensidade,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      chao.rotation.x = -Math.PI / 2;
      chao.position.y = 1.6;

      group.add(ring, chao);

      this.scene.add(group);
      this.beams.set(spec.id, { group, mat, ring });
      gsap.fromTo(mat.uniforms.uOpacity, { value: 0 }, { value: spec.intensidade, duration: 1.1, ease: 'power2.out' });
      gsap.from(cyl.scale, { y: 0.02, duration: 1.2, ease: 'power3.out' });
      this.pulse(spec.pos, spec.color);
    }
  }

  /** Anel de pulso que se expande no chão. */
  pulse(pos: Vec2, color = '#ff2d3f', escala = 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(10, 13, 64), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 2.8, pos.z);
    this.scene.add(ring);
    gsap.to(ring.scale, { x: 14 * escala, y: 14 * escala, duration: 2.2, ease: 'power2.out' });
    gsap.to(mat, {
      opacity: 0,
      duration: 2.2,
      ease: 'power2.out',
      onComplete: () => {
        this.scene.remove(ring);
        ring.geometry.dispose();
        mat.dispose();
      },
    });
  }

  /* ------------------------- marcadores 3D (agentes) ------------------------- */

  syncDots(list: DotSpec[]) {
    const vistos = new Set(list.map((d) => d.id));
    for (const [id, d] of this.dots) {
      if (!vistos.has(id)) {
        this.scene.remove(d.mesh);
        d.mesh.traverse((o) => {
          const mm = o as THREE.Mesh;
          if (mm.geometry) mm.geometry.dispose();
          if (mm.material) (mm.material as THREE.Material).dispose();
        });
        this.dots.delete(id);
      }
    }
    for (const spec of list) {
      let d = this.dots.get(spec.id);
      if (!d) {
        const group = new THREE.Group();
        const cor = new THREE.Color(spec.color);

        // haste fina até o chão: ancora o marcador na cidade
        const haste = new THREE.Mesh(
          new THREE.CylinderGeometry(0.9, 0.9, 16, 6),
          new THREE.MeshStandardMaterial({
            color: cor.clone().multiplyScalar(0.5),
            emissive: cor,
            emissiveIntensity: 0.5,
            roughness: 0.4,
            metalness: 0.3,
          }),
        );
        haste.position.y = 8;

        // núcleo octaédrico: lê melhor que uma esfera nesta escala
        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(6.5, 0),
          new THREE.MeshStandardMaterial({
            color: cor,
            emissive: cor,
            emissiveIntensity: 1.6,
            roughness: 0.25,
            metalness: 0.6,
            flatShading: true,
          }),
        );
        core.position.y = 18;
        core.castShadow = true;

        const haloMat = new THREE.MeshBasicMaterial({
          color: cor,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        });
        const halo = new THREE.Mesh(new THREE.RingGeometry(14, 18, 32), haloMat);
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 2;

        // poça de luz no asfalto
        const brilho = new THREE.Mesh(
          new THREE.PlaneGeometry(52, 52),
          new THREE.MeshBasicMaterial({
            map: NexusCity.texGlow(),
            color: cor,
            transparent: true,
            opacity: 0.34,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        brilho.rotation.x = -Math.PI / 2;
        brilho.position.y = 1.2;

        group.add(haste, core, halo, brilho);
        group.position.set(spec.pos.x, 0, spec.pos.z);
        this.scene.add(group);
        d = { mesh: group, target: new THREE.Vector3(spec.pos.x, 0, spec.pos.z), halo };
        this.dots.set(spec.id, d);
        gsap.from(group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.7, ease: 'back.out(2)' });
      }
      d.target.set(spec.pos.x, 0, spec.pos.z);
      d.mesh.traverse((o) => {
        const mm = o as THREE.Mesh;
        if (mm.material && (mm.material as THREE.MeshBasicMaterial).color) {
          (mm.material as THREE.MeshBasicMaterial).color.set(spec.color);
        }
      });
    }
  }

  /* ------------------------- rotas simuladas ------------------------- */

  setRoute(id: string, pts: Vec2[] | null, color = '#2ea6ff') {
    const antiga = this.routes.get(id);
    if (antiga) {
      this.scene.remove(antiga.line);
      antiga.pulses.forEach((p) => {
        this.scene.remove(p);
        p.geometry.dispose();
        (p.material as THREE.Material).dispose();
      });
      antiga.line.geometry.dispose();
      antiga.mat.dispose();
      this.routes.delete(id);
    }
    if (!pts || pts.length < 2) return;

    // densifica a polilinha para o shader de energia
    const dense: THREE.Vector3[] = [];
    const dists: number[] = [];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const seg = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(2, Math.ceil(seg / 12));
      for (let s = 0; s < steps; s++) {
        const k = s / steps;
        dense.push(new THREE.Vector3(a.x + (b.x - a.x) * k, 5, a.z + (b.z - a.z) * k));
        dists.push(acc + seg * k);
      }
      acc += seg;
    }
    dense.push(new THREE.Vector3(pts[pts.length - 1].x, 5, pts[pts.length - 1].z));
    dists.push(acc);

    const geo = new THREE.BufferGeometry().setFromPoints(dense);
    geo.setAttribute('aDist', new THREE.Float32BufferAttribute(dists, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: ROUTE_VERT,
      fragmentShader: ROUTE_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uTotal: { value: acc },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    this.scene.add(line);

    const pulses: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(5.5, 10, 10),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      this.scene.add(m);
      pulses.push(m);
    }

    this.routes.set(id, { line, mat, pulses, pts, total: acc });
    gsap.fromTo(mat.uniforms.uProgress, { value: 0 }, { value: 0.02, duration: 0.6 });
  }

  setRouteProgress(id: string, p: number) {
    const r = this.routes.get(id);
    if (r) r.mat.uniforms.uProgress.value = p;
  }

  /** Liga dois pontos com um arco luminoso (agente ↔ ocorrência). */
  connect(id: string, a: Vec2, b: Vec2, color = '#26e08a') {
    const antiga = this.links.get(id);
    if (antiga) {
      this.scene.remove(antiga);
      antiga.geometry.dispose();
      (antiga.material as THREE.Material).dispose();
    }
    const mid = new THREE.Vector3((a.x + b.x) / 2, 120, (a.z + b.z) / 2);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a.x, 14, a.z), mid, new THREE.Vector3(b.x, 14, b.z));
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(color),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.links.set(id, line);
    gsap.to(mat, { opacity: 0.85, duration: 0.9, ease: 'power2.out' });
    gsap.to(mat, { opacity: 0.35, duration: 1.6, delay: 1, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  }

  clearConnection(id: string) {
    const l = this.links.get(id);
    if (!l) return;
    this.scene.remove(l);
    l.geometry.dispose();
    (l.material as THREE.Material).dispose();
    this.links.delete(id);
  }

  /* ------------------------- interação ------------------------- */

  private bindPointer() {
    const el = this.renderer.domElement;
    let arrastando = false;
    let px = 0;
    let py = 0;

    const down = (e: PointerEvent) => {
      arrastando = true;
      px = e.clientX;
      py = e.clientY;
      el.setPointerCapture(e.pointerId);
      this.idleDrift = false;
      this.followGetter = null; // o usuário assume o controle da câmera
    };
    const move = (e: PointerEvent) => {
      if (!arrastando) return;
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      px = e.clientX;
      py = e.clientY;
      if (e.shiftKey || e.buttons === 2) {
        this.rig.azim -= dx * 0.005;
        this.rig.polar = Math.max(0.55, Math.min(1.32, this.rig.polar + dy * 0.004));
      } else {
        const escala = this.rig.dist * 0.0016;
        const ca = Math.cos(this.rig.azim);
        const sa = Math.sin(this.rig.azim);
        this.rig.tx -= (dx * ca - dy * sa) * escala;
        this.rig.tz += (dx * sa + dy * ca) * escala;
        this.rig.tx = Math.max(-WORLD * 1.2, Math.min(WORLD * 1.2, this.rig.tx));
        this.rig.tz = Math.max(-WORLD * 1.2, Math.min(WORLD * 1.2, this.rig.tz));
      }
    };
    const up = (e: PointerEvent) => {
      arrastando = false;
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      window.setTimeout(() => (this.idleDrift = true), 2600);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      this.zoomBy(e.deltaY > 0 ? 0.09 : -0.09);
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  onFrame(cb: FrameCb) {
    this.frameCbs.push(cb);
    return () => {
      this.frameCbs = this.frameCbs.filter((f) => f !== cb);
    };
  }

  project = (p: Vec2, altura = 0): ProjectedPoint => {
    this.tmpV.set(p.x, altura, p.z);
    this.tmpV.project(this.camera);
    const w = this.container?.clientWidth ?? 0;
    const h = this.container?.clientHeight ?? 0;
    return {
      x: (this.tmpV.x * 0.5 + 0.5) * w,
      y: (-this.tmpV.y * 0.5 + 0.5) * h,
      visible: this.tmpV.z < 1 && this.tmpV.x > -1.35 && this.tmpV.x < 1.35 && this.tmpV.y > -1.4 && this.tmpV.y < 1.4,
      depth: this.tmpV.z,
    };
  };

  private resize() {
    if (!this.container || this.disposed) return;
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  /* ------------------------- loop ------------------------- */

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    if (this.idleDrift) this.rig.azim += dt * 0.012;

    // acompanha suavemente o recurso em deslocamento
    if (this.followGetter) {
      const alvo = this.followGetter();
      if (alvo) {
        const k = Math.min(1, dt * 1.6);
        this.rig.tx += (alvo.x - this.rig.tx) * k;
        this.rig.tz += (alvo.z - this.rig.tz) * k;
      }
    }

    this.updateCamera();

    if (this.sol) {
      this.sol.target.position.set(this.rig.tx, 0, this.rig.tz);
      this.sol.position.set(this.rig.tx + 620, 700, this.rig.tz + 420);
      this.sol.target.updateMatrixWorld();
    }

    this.buildingMat.uniforms.uTime.value = t;
    if (this.particleMat) this.particleMat.uniforms.uTime.value = t;
    if (this.matGotas && this.gotas?.visible) {
      this.matGotas.uniforms.uTempo.value = t;
      this.gotas.position.set(this.rig.tx, 0, this.rig.tz);
    }
    if (this.radarMat) this.radarMat.uniforms.uTime.value = t;

    for (const b of this.beams.values()) {
      b.mat.uniforms.uTime.value = t;
      const s = 1 + Math.sin(t * 2.2) * 0.09;
      b.ring.scale.setScalar(s);
    }

    for (const d of this.dots.values()) {
      d.mesh.position.lerp(d.target, Math.min(1, dt * 6));
      d.halo.scale.setScalar(1 + Math.sin(t * 3 + d.mesh.position.x * 0.01) * 0.14);
      const nucleo = d.mesh.children[1];
      if (nucleo) {
        nucleo.rotation.y = t * 0.9;
        nucleo.position.y = 18 + Math.sin(t * 2.2 + d.mesh.position.z * 0.01) * 1.6;
      }
    }

    for (const r of this.routes.values()) {
      r.mat.uniforms.uTime.value = t;
      const total = r.total;
      for (let i = 0; i < r.pulses.length; i++) {
        const k = ((t * 0.16 + i / r.pulses.length) % 1) * total;
        let acc = 0;
        let px = r.pts[0].x;
        let pz = r.pts[0].z;
        for (let j = 1; j < r.pts.length; j++) {
          const seg = Math.hypot(r.pts[j].x - r.pts[j - 1].x, r.pts[j].z - r.pts[j - 1].z);
          if (k <= acc + seg) {
            const u = seg === 0 ? 0 : (k - acc) / seg;
            px = r.pts[j - 1].x + (r.pts[j].x - r.pts[j - 1].x) * u;
            pz = r.pts[j - 1].z + (r.pts[j].z - r.pts[j - 1].z) * u;
            break;
          }
          acc += seg;
        }
        r.pulses[i].position.set(px, 7, pz);
      }
    }

    for (const cb of this.frameCbs) cb(this.project, dt);

    this.composer.render();

    /* qualidade adaptativa (usa tempo real, sem o clamp do delta) */
    const agora = performance.now();
    if (this.ultimoFrame) this.frameAcc += (agora - this.ultimoFrame) / 1000;
    this.ultimoFrame = agora;
    this.frameCount++;
    if (this.frameAcc > 4) {
      const fps = this.frameCount / this.frameAcc;
      if (fps < 26 && this.quality === 'alta') {
        this.quality = 'media';
        this.bloom.enabled = false;
        this.renderer.setPixelRatio(1);
        if (this.particles) this.particles.visible = false;
      } else if (fps < 18 && this.quality === 'media') {
        this.quality = 'baixa';
        this.renderer.shadowMap.enabled = false;
        if (this.gotas) this.gotas.visible = false;
      }
      this.frameAcc = 0;
      this.frameCount = 0;
    }
  };

  /** Chuva sobre o mapa: cortina leve de gotas seguindo a câmera. */
  setChuva(ativo: boolean) {
    if (ativo && !this.gotas) {
      const N = 1800;
      const pos = new Float32Array(N * 3);
      const vel = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 900;
        pos[i * 3 + 1] = Math.random() * 420;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 900;
        vel[i] = 160 + Math.random() * 120;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 1));
      this.matGotas = new THREE.ShaderMaterial({
        uniforms: { uTempo: { value: 0 }, uPix: { value: this.renderer.getPixelRatio() } },
        vertexShader: `
          attribute float aVel;
          uniform float uTempo;
          uniform float uPix;
          varying float vA;
          void main() {
            vec3 p = position;
            p.y = mod(p.y - uTempo * aVel, 420.0);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float d = -mv.z;
            vA = smoothstep(2200.0, 200.0, d) * 0.4;
            gl_PointSize = max(1.0, 2.6 * uPix * (300.0 / max(d, 1.0)));
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(0.66,0.78,0.95), vA); }',
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.gotas = new THREE.Points(geo, this.matGotas);
      this.gotas.frustumCulled = false;
      this.scene.add(this.gotas);
    }
    if (this.gotas) this.gotas.visible = ativo;
  }

  /** Alterna a atmosfera entre noite e manhã. */
  setTurno(turno: 'noite' | 'manha') {
    const manha = turno === 'manha';
    const u = this.buildingMat.uniforms;
    const dur = 1.4;
    gsap.to(u.uWindows, { value: manha ? 0.1 : 1, duration: dur, ease: 'power2.inOut' });
    gsap.to(u.uLightDir.value, { x: manha ? -0.5 : 0.42, y: manha ? 0.55 : 0.68, z: manha ? -0.36 : 0.3, duration: dur });

    const paleta = manha
      ? { sol: 0xffd9a8, ceu: 0x3f5a80, chao: 0x2a3038, alto: 0x1b3358, meio: 0x4a6c96, baixo: 0x9fb6ce, dir: 3.2, hemi: 2.6 }
      : { sol: 0x6f8fc4, ceu: 0x131d30, chao: 0x070a10, alto: 0x040610, meio: 0x0b1220, baixo: 0x16233a, dir: 2.4, hemi: 1.9 };

    const anima = (alvo: THREE.Color, hex: number) => {
      const c = new THREE.Color(hex);
      gsap.to(alvo, { r: c.r, g: c.g, b: c.b, duration: dur, ease: 'power2.inOut' });
    };
    anima(u.uCorSol.value as THREE.Color, paleta.sol);
    anima(u.uCorCeu.value as THREE.Color, paleta.ceu);
    anima(u.uCorChao.value as THREE.Color, paleta.chao);
    if (this.sol) {
      anima(this.sol.color, paleta.sol);
      gsap.to(this.sol, { intensity: paleta.dir, duration: dur });
    }
    const ceuMat = this.ceu?.material as THREE.ShaderMaterial | undefined;
    if (ceuMat) {
      anima(ceuMat.uniforms.uAlto.value as THREE.Color, paleta.alto);
      anima(ceuMat.uniforms.uMeio.value as THREE.Color, paleta.meio);
      anima(ceuMat.uniforms.uBaixo.value as THREE.Color, paleta.baixo);
    }
    const fog = this.scene.fog as THREE.Fog;
    const alvo = new THREE.Color(manha ? 0x24303f : FOG_COLOR);
    gsap.to(fog.color, { r: alvo.r, g: alvo.g, b: alvo.b, duration: 1.4 });
    gsap.to(u.uFog.value, { r: alvo.r, g: alvo.g, b: alvo.b, duration: 1.4 });
    const ground = this.ground.material as THREE.MeshBasicMaterial;
    gsap.to(ground.color, { r: manha ? 1.5 : 1, g: manha ? 1.5 : 1, b: manha ? 1.55 : 1, duration: 1.4 });
    this.renderer.setClearColor(alvo, 1);
  }

  setBuildingsVisible(v: boolean) {
    if (this.buildings) this.buildings.visible = v;
  }
  setGridVisible(v: boolean) {
    if (this.gridHelper) this.gridHelper.visible = v;
  }
  setRadarVisible(v: boolean) {
    if (this.radar) this.radar.visible = v;
  }
  setGroundOpacity(v: number) {
    const m = this.ground.material as THREE.MeshBasicMaterial;
    m.transparent = v < 1;
    m.opacity = v;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    gsap.killTweensOf(this.rig);
    this.frameCbs = [];
    this.scene?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.groundTex?.dispose();
    this.composer?.dispose?.();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
    this.beams.clear();
    this.dots.clear();
    this.routes.clear();
    this.links.clear();
  }
}
