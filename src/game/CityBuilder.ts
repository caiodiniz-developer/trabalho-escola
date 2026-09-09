/**
 * Construção da cidade FICTÍCIA de Nova Aurora para a Missão 01.
 *
 * Tudo é geometria instanciada: calçadas com meio-fio, asfalto, faixas,
 * prédios com fachadas variadas, postes, árvores e semáforos.
 * Poucos draw calls, muita variação — nenhum dado real é utilizado.
 */

import * as THREE from 'three';
import { instanciar } from './modelos';
import { WORLD } from '../sim/city';
import type { CityData } from '../sim/city';
import { districtAt } from '../data/locations';

/* ------------------------------------------------------------------ */
/* Shader das fachadas                                                  */
/* ------------------------------------------------------------------ */

const FACHADA_VERT = /* glsl */ `
attribute float aSeed;
varying vec3 vWorld;
varying vec3 vN;
varying float vLocalY;
varying vec3 vTint;
varying float vSeed;
varying float vAltura;

void main() {
  vLocalY = position.y;
  vTint = instanceColor;
  vSeed = aSeed;
  vAltura = instanceMatrix[1][1];
  vec4 inst = instanceMatrix * vec4(position, 1.0);
  vec4 world = modelMatrix * inst;
  vWorld = world.xyz;
  vN = normalize(mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FACHADA_FRAG = /* glsl */ `
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 uLuar;
uniform vec3 uCorLuar;
uniform vec3 uCorCeu;
uniform vec3 uCorChao;
uniform float uTime;
uniform float uNoite;

varying vec3 vWorld;
varying vec3 vN;
varying float vLocalY;
varying vec3 vTint;
varying float vSeed;
varying float vAltura;

/**
 * Hash sem seno: o clássico sin(dot(...)) * 43758.0 perde precisão com
 * coordenadas grandes e vira ruído por pixel — exatamente o que não queremos
 * numa fachada. Este mantém um valor constante por célula.
 */
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec3 N = normalize(vN);
  float topo = step(0.7, N.y);
  float lado = 1.0 - topo;

  // luz do luar + hemisférica (céu em cima, reflexo do asfalto embaixo)
  float lambert = max(dot(N, normalize(uLuar)), 0.0);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambiente = mix(uCorChao, uCorCeu, hemi);
  vec3 base = vTint * (ambiente + uCorLuar * lambert * 0.85);

  float distCam = length(vWorld - cameraPosition);
  // longe, o padrão de janelas vira um brilho médio: evita cintilação e serrilhado
  float detalhe = 1.0 - smoothstep(70.0, 300.0, distCam);

  // coordenada horizontal da fachada (segue a face voltada para a rua)
  float u = mix(vWorld.x, vWorld.z, step(0.5, abs(N.x)));
  float v = vWorld.y;

  // --- janelas ---
  vec2 grade = vec2(u / 7.4, (v - 1.2) / 5.6);
  vec2 cel = floor(grade);
  vec2 f = fract(grade);
  // bordas suaves (antialiasing analítico) em vez de step duro
  vec2 larg = fwidth(grade) * 1.4 + 0.008;
  float mx = smoothstep(0.20 - larg.x, 0.20 + larg.x, f.x) * (1.0 - smoothstep(0.80 - larg.x, 0.80 + larg.x, f.x));
  float my = smoothstep(0.24 - larg.y, 0.24 + larg.y, f.y) * (1.0 - smoothstep(0.76 - larg.y, 0.76 + larg.y, f.y));
  float moldura = mx * my;
  float janela = moldura * lado * smoothstep(2.6, 4.2, v);

  vec2 celW = mod(cel, 96.0);
  float r = hash(celW + vSeed * 7.0);
  float acesa = step(0.60, r);
  // cintilação lenta e discreta, nunca piscando
  float variacao = 0.86 + 0.14 * sin(uTime * 0.3 + r * 30.0);
  vec3 corQuente = vec3(1.00, 0.76, 0.46);
  vec3 corFria = vec3(0.66, 0.80, 1.00);
  vec3 luzInterna = mix(corQuente, corFria, step(0.84, hash(celW + vSeed * 13.0 + 5.0)));

  // mistura entre o padrão nítido (perto) e um brilho médio (longe)
  float janelaMix = mix(0.55 * lado * smoothstep(2.6, 4.2, v), janela, detalhe);
  float acesaMix = mix(0.40, acesa, detalhe);

  // vidro apagado reflete o céu; vidro aceso emite
  vec3 vidroApagado = mix(base, uCorCeu * 1.15, 0.34);
  base = mix(base, vidroApagado, janelaMix);
  base += luzInterna * janelaMix * acesaMix * variacao * 0.55 * uNoite;

  // --- térreo: portas e vitrines ---
  float terreo = lado * (1.0 - smoothstep(4.2, 5.0, v)) * smoothstep(0.8, 1.4, v) * detalhe;
  float vao = step(0.22, fract(u / 7.2)) * step(fract(u / 7.2), 0.78);
  float vitrineAcesa = step(0.45, hash(vec2(mod(floor(u / 7.2), 96.0), vSeed * 3.0)));
  base = mix(base, base * 0.4, terreo * vao);
  base += vec3(1.0, 0.80, 0.52) * terreo * vao * vitrineAcesa * 0.34 * uNoite;

  // --- faixa/cornija no topo e base ---
  float cornija = lado * smoothstep(0.985, 1.0, vLocalY);
  base = mix(base, base * 1.5 + uCorCeu * 0.08, cornija);
  float rodape = lado * (1.0 - smoothstep(0.0, 1.2, v));
  base = mix(base, base * 0.5, rodape);

  // topo levemente mais claro (poeira/cascalho)
  base = mix(base, base * 1.18 + uCorCeu * 0.05, topo);

  float d = length(vWorld - cameraPosition);
  float nevoa = smoothstep(uFogNear, uFogFar, d);
  gl_FragColor = vec4(mix(base, uFog, nevoa), 1.0);
}
`;

export interface CidadeConstruida {
  grupo: THREE.Group;
  /** caixas de colisão dos prédios, agrupadas em células */
  colisores: Map<string, { x: number; z: number; hx: number; hz: number }[]>;
  materiais: THREE.Material[];
  atualizar: (t: number, alvo: THREE.Vector3) => void;
}

const CELULA = 130;

/**
 * Fração das quadras aptas que recebe o prédio do .glb. O resto continua sendo
 * a caixa com shader de fachada, muito mais barata — a mistura é de propósito,
 * porque uma cidade só com o mesmo modelo fica repetitiva.
 */
const PROPORCAO_MARCOS = 0.5;

/**
 * Teto de cópias, ajustado ao aparelho. Cada prédio são ~53 mil triângulos:
 * espalhar noventa deles pela cidade derruba um notebook simples, mesmo com as
 * cópias instanciadas e recortadas por região.
 */
function tetoMarcos() {
  const nucleos = navigator.hardwareConcurrency ?? 4;
  const memoria = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (window.innerWidth < 900 || nucleos <= 4 || memoria <= 4) return 22;
  return nucleos >= 8 && memoria >= 8 ? 48 : 34;
}

/* ------------------------------------------------------------------ */

export function construirCidade(
  city: CityData,
  cfg: {
    fog: number;
    fogNear: number;
    fogFar: number;
    turno?: 'noite' | 'manha';
    chuva?: boolean;
    /** modelo .glb usado como prédio de destaque em algumas quadras */
    modeloPredio?: THREE.Object3D;
  },
): CidadeConstruida {
  const manha = cfg.turno === 'manha';
  const molhado = !!cfg.chuva;
  const grupo = new THREE.Group();
  const materiais: THREE.Material[] = [];
  const colisores = new Map<string, { x: number; z: number; hx: number; hz: number }[]>();
  const rng = mulberry(4242);

  const registrar = (x: number, z: number, hx: number, hz: number) => {
    const chave = `${Math.floor(x / CELULA)},${Math.floor(z / CELULA)}`;
    if (!colisores.has(chave)) colisores.set(chave, []);
    colisores.get(chave)!.push({ x, z, hx, hz });
  };

  const corCeu = new THREE.Color(manha ? 0x9dbbdd : 0x1c2a44);
  const corChao = new THREE.Color(manha ? 0x4e535a : 0x0a0e15);
  const corLuar = new THREE.Color(manha ? 0xffe6c2 : 0x8fb0e0);

  /* ---------------- asfalto ---------------- */
  const texAsfalto = texturaAsfalto();
  texAsfalto.wrapS = texAsfalto.wrapT = THREE.RepeatWrapping;
  texAsfalto.repeat.set(160, 160);
  texAsfalto.anisotropy = 8;

  const matAsfalto = new THREE.MeshStandardMaterial({
    color: molhado ? (manha ? 0x3d434b : 0x1e2229) : manha ? 0x555b63 : 0x31363e,
    // molhado: mais liso e mais reflexivo — os faróis riscam o chão
    roughness: molhado ? 0.34 : 0.93,
    metalness: molhado ? 0.16 : 0.02,
    map: texAsfalto,
  });
  materiais.push(matAsfalto, texAsfalto as unknown as THREE.Material);

  const asfalto = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 2.2, WORLD * 2.2), matAsfalto);
  asfalto.rotation.x = -Math.PI / 2;
  asfalto.receiveShadow = true;
  grupo.add(asfalto);

  /* entorno escuro para o horizonte não cortar */
  const entorno = new THREE.Mesh(
    new THREE.RingGeometry(WORLD * 1.55, WORLD * 6, 48),
    new THREE.MeshBasicMaterial({ color: cfg.fog, side: THREE.DoubleSide, fog: false }),
  );
  entorno.rotation.x = -Math.PI / 2;
  entorno.position.y = -0.4;
  grupo.add(entorno);

  /* ---------------- quadras: calçada com meio-fio ---------------- */
  const quadras: { x: number; z: number; w: number; d: number; parque: boolean }[] = [];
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
      if (w < 22 || d < 22) continue;
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      if (Math.abs(cx) > WORLD || Math.abs(cz) > WORLD) continue;
      const dist = districtAt(cx, cz);
      quadras.push({ x: cx, z: cz, w, d, parque: dist.kind === 'parque' });
    }
  }

  const geoCalcada = new THREE.BoxGeometry(1, 1, 1);
  geoCalcada.translate(0, 0.5, 0);
  const matCalcada = new THREE.MeshStandardMaterial({ color: manha ? 0x8b93a1 : 0x5c6472, roughness: molhado ? 0.5 : 0.88, metalness: 0.02 });
  const matGrama = new THREE.MeshStandardMaterial({ color: manha ? 0x406b45 : 0x25402c, roughness: 1, metalness: 0 });
  materiais.push(matCalcada, matGrama);

  // a calçada é a faixa clara da quadra; o lote é o miolo, um degrau acima
  const matLote = new THREE.MeshStandardMaterial({ color: manha ? 0x5e6470 : 0x383e48, roughness: 0.95, metalness: 0.02 });
  materiais.push(matLote);

  const calcadas = new THREE.InstancedMesh(geoCalcada, matCalcada, quadras.length);
  const lotes = new THREE.InstancedMesh(geoCalcada, matLote, quadras.length);
  const gramados = new THREE.InstancedMesh(geoCalcada, matGrama, quadras.length);
  calcadas.receiveShadow = true;
  lotes.receiveShadow = true;
  gramados.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  let nc = 0;
  let nl = 0;
  let ng = 0;
  const LARGURA_CALCADA = 6.5;
  for (const q of quadras) {
    if (q.parque) {
      m4.makeScale(q.w, 0.5, q.d);
      m4.setPosition(q.x, 0, q.z);
      gramados.setMatrixAt(ng++, m4);
      continue;
    }
    m4.makeScale(q.w, 0.72, q.d);
    m4.setPosition(q.x, 0, q.z);
    calcadas.setMatrixAt(nc++, m4);

    const lw = q.w - LARGURA_CALCADA * 2;
    const ld = q.d - LARGURA_CALCADA * 2;
    if (lw > 12 && ld > 12) {
      m4.makeScale(lw, 0.82, ld);
      m4.setPosition(q.x, 0, q.z);
      lotes.setMatrixAt(nl++, m4);
    }
  }
  calcadas.count = nc;
  lotes.count = nl;
  gramados.count = ng;
  calcadas.instanceMatrix.needsUpdate = true;
  lotes.instanceMatrix.needsUpdate = true;
  gramados.instanceMatrix.needsUpdate = true;
  calcadas.frustumCulled = false;
  lotes.frustumCulled = false;
  gramados.frustumCulled = false;
  grupo.add(calcadas, lotes, gramados);

  const ALTURA_CALCADA = 0.82;

  /* ---------------- faixas de trânsito ---------------- */
  const geoFaixa = new THREE.PlaneGeometry(1, 1);
  geoFaixa.rotateX(-Math.PI / 2);
  const matFaixa = new THREE.MeshStandardMaterial({
    color: 0xd4d8de,
    roughness: 0.7,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const matFaixaAmarela = new THREE.MeshStandardMaterial({
    color: 0xdcb75e,
    roughness: 0.7,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  materiais.push(matFaixa, matFaixaAmarela);

  const tracos: THREE.Matrix4[] = [];
  const tracosAmarelos: THREE.Matrix4[] = [];
  for (const r of city.roads) {
    if (r.kind === 'rua') continue;
    const horizontal = r.horizontal;
    const comprimento = horizontal ? r.b.x - r.a.x : r.b.z - r.a.z;
    const passo = 26;
    const n = Math.floor(Math.abs(comprimento) / passo);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) * passo - Math.abs(comprimento) / 2;
      const m = new THREE.Matrix4();
      if (horizontal) {
        m.makeScale(11, 1, 0.9);
        m.setPosition(t, 0.06, r.a.z);
      } else {
        m.makeScale(0.9, 1, 11);
        m.setPosition(r.a.x, 0.06, t);
      }
      (r.kind === 'avenida' ? tracosAmarelos : tracos).push(m);
    }
  }
  adicionarInstancias(grupo, geoFaixa, matFaixaAmarela, tracosAmarelos);
  adicionarInstancias(grupo, geoFaixa, matFaixa, tracos);

  /* faixas de pedestre nos cruzamentos de avenidas */
  const zebra: THREE.Matrix4[] = [];
  for (const gx of city.gridX) {
    if (!gx.major) continue;
    for (const gz of city.gridZ) {
      if (!gz.major) continue;
      if (Math.abs(gx.p) > WORLD - 40 || Math.abs(gz.p) > WORLD - 40) continue;
      for (const [dx, dz] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        for (let s = -2; s <= 2; s++) {
          const m = new THREE.Matrix4();
          if (dz !== 0) {
            m.makeScale(2.0, 1, 7);
            m.setPosition(gx.p + s * 4.2, 0.07, gz.p + dz * 17);
          } else {
            m.makeScale(7, 1, 2.0);
            m.setPosition(gx.p + dx * 17, 0.07, gz.p + s * 4.2);
          }
          zebra.push(m);
        }
      }
    }
  }
  adicionarInstancias(grupo, geoFaixa, matFaixa, zebra);

  /* ---------------- prédios ---------------- */
  const geoPredio = new THREE.BoxGeometry(1, 1, 1);
  geoPredio.translate(0, 0.5, 0);

  const matFachada = new THREE.ShaderMaterial({
    vertexShader: FACHADA_VERT,
    fragmentShader: FACHADA_FRAG,
    uniforms: {
      uFog: { value: new THREE.Color(cfg.fog) },
      uFogNear: { value: cfg.fogNear },
      uFogFar: { value: cfg.fogFar },
      uLuar: { value: new THREE.Vector3(0.42, 0.82, 0.38).normalize() },
      uCorLuar: { value: corLuar.clone().multiplyScalar(0.5) },
      uCorCeu: { value: corCeu.clone().multiplyScalar(0.42) },
      uCorChao: { value: corChao.clone() },
      uTime: { value: 0 },
    },
    fog: false,
  });
  materiais.push(matFachada);

  const predios = city.buildings;
  const malha = new THREE.InstancedMesh(geoPredio, matFachada, predios.length);
  const sementes = new Float32Array(predios.length);
  const cor = new THREE.Color();

  const coroas: THREE.Matrix4[] = [];
  const telhados: THREE.Matrix4[] = [];
  const caixasTopo: THREE.Matrix4[] = [];

  /**
   * Alguns prédios viram o modelo .glb. São escolhidos entre os mais altos e
   * espalhados pelo mapa; o resto continua sendo a caixa com shader de fachada,
   * que é muito mais barata. Todos entram como uma única leva instanciada.
   */
  const marcos = new Set<number>();
  // tamanho natural do modelo, medido uma vez
  const tamModelo = cfg.modeloPredio
    ? new THREE.Box3().setFromObject(cfg.modeloPredio).getSize(new THREE.Vector3())
    : null;

  if (cfg.modeloPredio) {
    // fora os arranha-céus: o modelo é quase cúbico e, esticado até 195 de
    // altura, viraria uma agulha
    const candidatos = predios
      .map((b, i) => ({ i, b }))
      .filter(({ b }) => b.h > 18 && b.h < 110 && b.w > 16 && b.d > 16);
    const alvo = Math.min(tetoMarcos(), Math.round(candidatos.length * PROPORCAO_MARCOS));
    const passo = candidatos.length / Math.max(1, alvo);
    for (let k = 0; marcos.size < alvo && Math.floor(k) < candidatos.length; k += passo) {
      marcos.add(candidatos[Math.floor(k)].i);
    }
  }
  const matrizesMarco: THREE.Matrix4[] = [];
  const coresMarco: THREE.Color[] = [];

  for (let i = 0; i < predios.length; i++) {
    const b = predios[i];
    const alto = b.h > 44;
    const baixo = b.h < 22;
    // recuo do último pavimento nos prédios altos
    const h = alto ? b.h * 0.86 : b.h;

    if (marcos.has(i) && tamModelo) {
      // a planta acompanha a quadra; a altura acompanha o prédio, mas nunca
      // estica mais que o dobro da proporção natural do modelo
      const kx = b.w / tamModelo.x;
      const kz = b.d / tamModelo.z;
      const natural = tamModelo.y * Math.min(kx, kz);
      const alturaAlvo = Math.max(natural * 0.9, Math.min(b.h, natural * 2));
      const mm = new THREE.Matrix4();
      mm.makeRotationY(Math.floor(rng() * 4) * (Math.PI / 2));
      mm.scale(new THREE.Vector3(kx, alturaAlvo / tamModelo.y, kz));
      mm.setPosition(b.x, ALTURA_CALCADA, b.z);
      matrizesMarco.push(mm);
      // variação de tom e de brilho por cópia, dentro da paleta da cidade
      coresMarco.push(
        new THREE.Color().setHSL(
          0.56 + (rng() - 0.5) * 0.09,
          0.05 + rng() * 0.13,
          manha ? 0.58 + rng() * 0.18 : 0.28 + rng() * 0.16,
        ),
      );
      // a caixa correspondente sai de cena, mas o colisor continua valendo
      m4.makeScale(0.001, 0.001, 0.001);
      m4.setPosition(b.x, -900, b.z);
      malha.setMatrixAt(i, m4);
      sementes[i] = 0;
      malha.setColorAt(i, cor.set(0x000000));
      registrar(b.x, b.z, b.w / 2 + 2.2, b.d / 2 + 2.2);
      continue;
    }

    m4.makeScale(b.w, h, b.d);
    m4.setPosition(b.x, ALTURA_CALCADA, b.z);
    malha.setMatrixAt(i, m4);
    sementes[i] = rng() * 4.0;

    cor.set(b.tint).multiplyScalar(manha ? 0.92 : 0.42).offsetHSL(0, manha ? -0.05 : -0.14, (rng() - 0.5) * 0.05);
    malha.setColorAt(i, cor);
    registrar(b.x, b.z, b.w / 2 + 2.2, b.d / 2 + 2.2);

    if (alto) {
      const mc = new THREE.Matrix4();
      mc.makeScale(b.w * 0.72, b.h * 0.16, b.d * 0.72);
      mc.setPosition(b.x, ALTURA_CALCADA + h, b.z);
      coroas.push(mc);
    } else if (baixo && rng() < 0.55) {
      const mt = new THREE.Matrix4();
      mt.makeScale(b.w * 1.06, Math.min(6, b.w * 0.22), b.d * 1.06);
      mt.setPosition(b.x, ALTURA_CALCADA + h, b.z);
      telhados.push(mt);
    }
    if (!baixo && rng() < 0.5) {
      const mq = new THREE.Matrix4();
      const s = 2.2 + rng() * 3.4;
      mq.makeScale(s, s * (0.7 + rng()), s);
      mq.setPosition(b.x + (rng() - 0.5) * b.w * 0.4, ALTURA_CALCADA + (alto ? h + b.h * 0.16 : h), b.z + (rng() - 0.5) * b.d * 0.4);
      caixasTopo.push(mq);
    }
  }
  malha.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sementes, 1));
  malha.instanceMatrix.needsUpdate = true;
  if (malha.instanceColor) malha.instanceColor.needsUpdate = true;
  malha.frustumCulled = false;
  grupo.add(malha);

  // os prédios de destaque entram todos de uma vez, instanciados por peça
  if (cfg.modeloPredio && matrizesMarco.length) {
    const marcosGrupo = instanciar(cfg.modeloPredio, matrizesMarco, { cores: coresMarco, ladoRegiao: 600 });
    // são 14 cópias de ~53 mil triângulos: passar tudo isso pelo mapa de
    // sombra dobraria o custo por um ganho visual pequeno num prédio parado
    marcosGrupo.traverse((o) => {
      (o as THREE.Mesh).castShadow = false;
    });
    // o modelo não tem janela acesa: à noite ele sumiria no escuro, então as
    // superfícies ganham um brilho próprio fraco, no tom do resto da cidade
    const vistos = new Set<THREE.Material>();
    marcosGrupo.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const original = m.material as THREE.MeshStandardMaterial;
      if (vistos.has(original)) return;
      const copia = original.clone();
      copia.emissive = new THREE.Color(manha ? 0x101418 : 0x2a3548);
      copia.emissiveIntensity = manha ? 0.08 : 0.22;
      copia.roughness = Math.min(1, (copia.roughness ?? 0.8) * (molhado ? 0.6 : 1));
      materiais.push(copia);
      vistos.add(original);
      marcosGrupo.traverse((o2) => {
        const m2 = o2 as THREE.Mesh;
        if (m2.isMesh && m2.material === original) m2.material = copia;
      });
    });
    grupo.add(marcosGrupo);
  }

  const matConcreto = new THREE.MeshStandardMaterial({ color: 0x3b4453, roughness: 0.9, metalness: 0.04 });
  const matTelha = new THREE.MeshStandardMaterial({ color: 0x55403c, roughness: 0.95, metalness: 0 });
  materiais.push(matConcreto, matTelha);
  adicionarInstancias(grupo, geoPredio, matConcreto, coroas);
  adicionarInstancias(grupo, geoTelhado(), matTelha, telhados);
  adicionarInstancias(grupo, geoPredio, matConcreto, caixasTopo);

  /* ---------------- postes de iluminação ---------------- */
  const posteGeo = new THREE.CylinderGeometry(0.32, 0.42, 12, 6);
  posteGeo.translate(0, 6, 0);
  const bracoGeo = new THREE.BoxGeometry(3.2, 0.34, 0.34);
  const lampadaGeo = new THREE.BoxGeometry(2.0, 0.5, 0.9);
  const matPoste = new THREE.MeshStandardMaterial({ color: 0x40474f, roughness: 0.7, metalness: 0.45 });
  const matLampada = new THREE.MeshBasicMaterial({ color: manha ? 0x4a4f57 : 0xffd9a0 });
  materiais.push(matPoste, matLampada);

  const postes: THREE.Matrix4[] = [];
  const bracos: THREE.Matrix4[] = [];
  const lampadas: THREE.Matrix4[] = [];
  const pocas: THREE.Matrix4[] = [];
  for (const r of city.roads) {
    if (r.kind !== 'avenida') continue;
    const comprimento = r.horizontal ? Math.abs(r.b.x - r.a.x) : Math.abs(r.b.z - r.a.z);
    const passo = 78;
    const n = Math.floor(comprimento / passo);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) * passo - comprimento / 2;
      const lado = k % 2 === 0 ? 1 : -1;
      const px = r.horizontal ? t : r.a.x + lado * 13.5;
      const pz = r.horizontal ? r.a.z + lado * 13.5 : t;
      if (Math.abs(px) > WORLD - 20 || Math.abs(pz) > WORLD - 20) continue;

      const mp = new THREE.Matrix4().setPosition(px, ALTURA_CALCADA, pz);
      postes.push(mp);

      const ang = r.horizontal ? (lado > 0 ? Math.PI : 0) : lado > 0 ? -Math.PI / 2 : Math.PI / 2;
      const rot = new THREE.Matrix4().makeRotationY(ang);
      const braco = rot.clone();
      braco.setPosition(px + Math.sin(ang) * 1.6, ALTURA_CALCADA + 11.6, pz + Math.cos(ang) * 1.6);
      bracos.push(braco);

      const lx = px + Math.sin(ang) * 3.0;
      const lz = pz + Math.cos(ang) * 3.0;
      const ml = rot.clone();
      ml.setPosition(lx, ALTURA_CALCADA + 11.4, lz);
      lampadas.push(ml);

      const mpoca = new THREE.Matrix4().makeScale(22, 1, 22);
      mpoca.setPosition(lx, 0.09, lz);
      pocas.push(mpoca);
    }
  }
  adicionarInstancias(grupo, posteGeo, matPoste, postes);
  adicionarInstancias(grupo, bracoGeo, matPoste, bracos);
  adicionarInstancias(grupo, lampadaGeo, matLampada, lampadas);

  const matPoca = new THREE.MeshBasicMaterial({
    map: texturaPoca(),
    transparent: true,
    opacity: manha ? 0 : 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffc98a,
    fog: true,
  });
  materiais.push(matPoca);
  adicionarInstancias(grupo, geoFaixa, matPoca, pocas);

  /* ---------------- árvores ---------------- */
  const troncoGeo = new THREE.CylinderGeometry(0.5, 0.75, 6, 5);
  troncoGeo.translate(0, 3, 0);
  const copaGeo = new THREE.IcosahedronGeometry(4.2, 0);
  const matTronco = new THREE.MeshStandardMaterial({ color: 0x453629, roughness: 1 });
  const matCopa = new THREE.MeshStandardMaterial({ color: 0x2e5138, roughness: 1, flatShading: true });
  materiais.push(matTronco, matCopa);

  const troncos: THREE.Matrix4[] = [];
  const copas: THREE.Matrix4[] = [];
  for (const q of quadras) {
    const quantidade = q.parque ? 14 : rng() < 0.5 ? 2 : 0;
    for (let k = 0; k < quantidade; k++) {
      const px = q.x + (rng() - 0.5) * (q.w - 8);
      const pz = q.z + (rng() - 0.5) * (q.d - 8);
      const alturaBase = q.parque ? 0.5 : ALTURA_CALCADA;
      troncos.push(new THREE.Matrix4().setPosition(px, alturaBase, pz));
      const e = 0.75 + rng() * 0.6;
      const mc = new THREE.Matrix4().makeScale(e, e * 1.15, e);
      mc.setPosition(px, alturaBase + 7.4 * e, pz);
      copas.push(mc);
      if (!q.parque) registrar(px, pz, 3, 3);
    }
  }
  adicionarInstancias(grupo, troncoGeo, matTronco, troncos);
  adicionarInstancias(grupo, copaGeo, matCopa, copas);

  /* ---------------- pedestres ---------------- */
  // Figuras genéricas, sem rosto e sem identidade: apenas vida urbana de fundo.
  const corpoGeo = new THREE.CapsuleGeometry(0.9, 2.4, 3, 6);
  corpoGeo.translate(0, 2.4, 0);
  const cabecaGeo = new THREE.SphereGeometry(0.72, 6, 5);
  cabecaGeo.translate(0, 4.6, 0);
  const matCorpo = new THREE.MeshStandardMaterial({ color: 0x6a7285, roughness: 0.85, metalness: 0.05 });
  const matCabeca = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.9, metalness: 0 });
  materiais.push(matCorpo, matCabeca);

  interface Pedestre {
    x: number;
    z: number;
    /** perímetro da quadra que ele percorre */
    quadra: { x: number; z: number; w: number; d: number };
    t: number;
    /** fração do perímetro por segundo — passo de gente andando */
    vel: number;
    fase: number;
    rot: number;
  }
  const pedestres: Pedestre[] = [];
  for (const q of quadras) {
    const quantidade = q.parque ? 5 : rng() < 0.72 ? 2 + Math.floor(rng() * 3) : 0;
    for (let k = 0; k < quantidade; k++) {
      pedestres.push({
        x: q.x,
        z: q.z,
        quadra: { x: q.x, z: q.z, w: q.w - LARGURA_CALCADA, d: q.d - LARGURA_CALCADA },
        t: rng(),
        vel: 0.0035 + rng() * 0.0035,
        fase: rng() * 10,
        rot: 0,
      });
    }
  }

  const corpos = new THREE.InstancedMesh(corpoGeo, matCorpo, Math.max(1, pedestres.length));
  const cabecas = new THREE.InstancedMesh(cabecaGeo, matCabeca, Math.max(1, pedestres.length));
  corpos.count = pedestres.length;
  cabecas.count = pedestres.length;
  corpos.castShadow = true;
  corpos.frustumCulled = false;
  cabecas.frustumCulled = false;
  const corPed = new THREE.Color();
  for (let i = 0; i < pedestres.length; i++) {
    corPed.setHSL(rng(), 0.18 + rng() * 0.2, 0.32 + rng() * 0.22);
    corpos.setColorAt(i, corPed);
  }
  if (corpos.instanceColor) corpos.instanceColor.needsUpdate = true;
  if (pedestres.length) grupo.add(corpos, cabecas);

  /** Caminha pelo perímetro da quadra, no ritmo de quem anda a pé. */
  const passoPedestre = (p: Pedestre, dt: number, t: number) => {
    p.t = (p.t + p.vel * dt) % 1;
    const { x, z, w, d } = p.quadra;
    const per = 2 * (w + d);
    let s2 = p.t * per;
    let px = x - w / 2;
    let pz = z - d / 2;
    let rot = 0;
    if (s2 < w) {
      px += s2;
      rot = Math.PI / 2;
    } else if ((s2 -= w) < d) {
      px += w;
      pz += s2;
      rot = 0;
    } else if ((s2 -= d) < w) {
      px += w - s2;
      pz += d;
      rot = -Math.PI / 2;
    } else {
      s2 -= w;
      pz += d - s2;
      rot = Math.PI;
    }
    p.x = px;
    p.z = pz;
    // a virada de esquina é suave, não instantânea
    let delta = rot - p.rot;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    p.rot += delta * Math.min(1, dt * 6);
    return Math.sin(t * 3.2 + p.fase);
  };

  /* ---------------- semáforos ---------------- */
  const semaforoPoste = new THREE.CylinderGeometry(0.26, 0.3, 8, 5);
  semaforoPoste.translate(0, 4, 0);
  const caixaGeo = new THREE.BoxGeometry(1.3, 3.4, 1.0);
  const luzGeo = new THREE.SphereGeometry(0.42, 8, 6);
  const matSemaforo = new THREE.MeshStandardMaterial({ color: 0x333a44, roughness: 0.8, metalness: 0.3 });
  const matLuzSem = new THREE.MeshBasicMaterial({ vertexColors: true });
  materiais.push(matSemaforo, matLuzSem);

  const semPostes: THREE.Matrix4[] = [];
  const semCaixas: THREE.Matrix4[] = [];
  const semLuzes: THREE.Matrix4[] = [];
  for (const gx of city.gridX) {
    if (!gx.major) continue;
    for (const gz of city.gridZ) {
      if (!gz.major) continue;
      if (Math.abs(gx.p) > WORLD - 60 || Math.abs(gz.p) > WORLD - 60) continue;
      for (const [dx, dz] of [
        [1, 1],
        [-1, -1],
      ]) {
        const px = gx.p + dx * 16;
        const pz = gz.p + dz * 16;
        semPostes.push(new THREE.Matrix4().setPosition(px, ALTURA_CALCADA, pz));
        semCaixas.push(new THREE.Matrix4().setPosition(px, ALTURA_CALCADA + 9.4, pz));
        semLuzes.push(new THREE.Matrix4().setPosition(px, ALTURA_CALCADA + 9.4, pz - 0.6));
      }
    }
  }
  adicionarInstancias(grupo, semaforoPoste, matSemaforo, semPostes);
  adicionarInstancias(grupo, caixaGeo, matSemaforo, semCaixas);

  const luzesSemaforo = new THREE.InstancedMesh(luzGeo, matLuzSem, Math.max(1, semLuzes.length));
  semLuzes.forEach((m, i) => luzesSemaforo.setMatrixAt(i, m));
  luzesSemaforo.count = semLuzes.length;
  luzesSemaforo.instanceMatrix.needsUpdate = true;
  luzesSemaforo.frustumCulled = false;
  const corVerde = new THREE.Color(0x2ade7f);
  const corVermelha = new THREE.Color(0xff3a44);
  const corAmbar = new THREE.Color(0xffb03a);
  const fases = new Float32Array(semLuzes.length);
  for (let i = 0; i < semLuzes.length; i++) {
    fases[i] = rng();
    luzesSemaforo.setColorAt(i, corVerde);
  }
  if (luzesSemaforo.instanceColor) luzesSemaforo.instanceColor.needsUpdate = true;
  if (semLuzes.length) grupo.add(luzesSemaforo);

  /* ---------------- atualização por quadro ---------------- */
  let proximoSemaforo = 0;
  let tAnterior = 0;
  const mPed = new THREE.Matrix4();
  const atualizar = (t: number) => {
    matFachada.uniforms.uTime.value = t;

    // pedestres: caminham pelo perímetro das quadras
    const dt = Math.min(0.05, t - tAnterior);
    tAnterior = t;
    if (pedestres.length) {
      for (let i = 0; i < pedestres.length; i++) {
        const p = pedestres[i];
        const balanco = passoPedestre(p, dt, t);
        mPed.makeRotationY(p.rot);
        mPed.setPosition(p.x, ALTURA_CALCADA + Math.abs(balanco) * 0.16, p.z);
        corpos.setMatrixAt(i, mPed);
        cabecas.setMatrixAt(i, mPed);
      }
      corpos.instanceMatrix.needsUpdate = true;
      cabecas.instanceMatrix.needsUpdate = true;
    }
    // troca de fase dos semáforos: barata, só a cada 1,2 s
    if (t > proximoSemaforo && semLuzes.length) {
      proximoSemaforo = t + 1.2;
      for (let i = 0; i < semLuzes.length; i++) {
        const ciclo = (t * 0.11 + fases[i]) % 1;
        luzesSemaforo.setColorAt(i, ciclo < 0.45 ? corVerde : ciclo < 0.55 ? corAmbar : corVermelha);
      }
      if (luzesSemaforo.instanceColor) luzesSemaforo.instanceColor.needsUpdate = true;
    }
  };

  return { grupo, colisores, materiais, atualizar };
}

/* ------------------------------------------------------------------ */
/* utilidades                                                          */
/* ------------------------------------------------------------------ */

function adicionarInstancias(
  grupo: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  matrizes: THREE.Matrix4[],
) {
  if (!matrizes.length) return null;
  const malha = new THREE.InstancedMesh(geo, mat, matrizes.length);
  matrizes.forEach((m, i) => malha.setMatrixAt(i, m));
  malha.instanceMatrix.needsUpdate = true;
  malha.frustumCulled = false;
  malha.receiveShadow = true;
  grupo.add(malha);
  return malha;
}

/** Prisma triangular usado como telhado das construções baixas. */
function geoTelhado() {
  const forma = new THREE.Shape();
  forma.moveTo(-0.5, 0);
  forma.lineTo(0.5, 0);
  forma.lineTo(0, 1);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 1, bevelEnabled: false });
  geo.translate(0, 0, -0.5);
  return geo;
}

function texturaAsfalto() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#8a8a8a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 110 + Math.random() * 96;
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function texturaPoca() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.25)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
