/**
 * Geração procedural da cidade FICTÍCIA de NOVA AURORA.
 * Nenhum dado cartográfico real é utilizado — a malha viária, os quarteirões,
 * os prédios e o rio são inteiramente inventados a partir de uma semente numérica.
 */

import { DISTRICTS, districtAt, LOGRADOUROS } from '../data/locations';
import type { Vec2 } from '../types';

export const WORLD = 1000; // plano vai de -WORLD a +WORLD
export const TEX = 2048;

export type RoadKind = 'avenida' | 'rua' | 'diagonal';

export interface Road {
  a: Vec2;
  b: Vec2;
  kind: RoadKind;
  w: number;
  nome?: string;
  horizontal: boolean;
}

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  districtId: string;
  tint: string;
  rot: number;
}

export interface ParkArea {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  nome?: string;
}

export interface CityData {
  gridX: { p: number; major: boolean; nome: string }[];
  gridZ: { p: number; major: boolean; nome: string }[];
  roads: Road[];
  buildings: Building[];
  parks: ParkArea[];
  river: Vec2[];
  diagonal: [Vec2, Vec2];
}

/* ------------------------------------------------------------------ */
/* RNG determinístico                                                  */
/* ------------------------------------------------------------------ */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOMES_AVENIDA = [
  'Av. das Bandeiras',
  'Av. Central',
  'Av. Aurora Boreal',
  'Av. Norte',
  'Av. Horizonte',
  'Av. do Saber',
  'Av. Nova União',
  'Av. Beira-Rio',
  'Av. Industrial 02',
  'Av. do Poente',
];

const NOMES_RUA = [
  'Rua das Acácias',
  'Rua Solaris',
  'Rua Boreal',
  'Rua do Mirante',
  'Rua Esperança',
  'Rua dos Galpões',
  'Rua Marechal Aurora',
  'Rua Sete Estrelas',
  'Rua dos Girassóis',
  'Rua Campus Leste',
  'Rua do Cais',
  'Rua Projetada 14',
  'Rua Nova Linha',
  'Rua das Dunas',
  'Rua do Comércio',
];

function ptSegDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = vx * wx + vz * wz;
  const c2 = vx * vx + vz * vz;
  const t = c2 === 0 ? 0 : Math.max(0, Math.min(1, c1 / c2));
  const dx = px - (ax + t * vx);
  const dz = pz - (az + t * vz);
  return Math.hypot(dx, dz);
}

function polylineDist(px: number, pz: number, pts: Vec2[]) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, ptSegDist(px, pz, pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z));
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Geração                                                             */
/* ------------------------------------------------------------------ */
export function generateCity(seed = 20260808): CityData {
  const rng = mulberry32(seed);

  const makeAxis = (nomes: string[]) => {
    const out: { p: number; major: boolean; nome: string }[] = [];
    let p = -WORLD - 20;
    let i = 0;
    let av = 0;
    let ru = 0;
    while (p < WORLD + 20) {
      const major = i % 4 === 1;
      out.push({
        p: Math.round(p),
        major,
        nome: major ? NOMES_AVENIDA[av++ % NOMES_AVENIDA.length] : NOMES_RUA[ru++ % NOMES_RUA.length],
      });
      p += major ? 118 + rng() * 34 : 74 + rng() * 46;
      i++;
    }
    return out;
  };

  const gridX = makeAxis(NOMES_AVENIDA);
  const gridZ = makeAxis(NOMES_RUA);

  const roads: Road[] = [];
  for (const gx of gridX) {
    roads.push({
      a: { x: gx.p, z: -WORLD },
      b: { x: gx.p, z: WORLD },
      kind: gx.major ? 'avenida' : 'rua',
      w: gx.major ? 20 : 11,
      nome: gx.nome,
      horizontal: false,
    });
  }
  for (const gz of gridZ) {
    roads.push({
      a: { x: -WORLD, z: gz.p },
      b: { x: WORLD, z: gz.p },
      kind: gz.major ? 'avenida' : 'rua',
      w: gz.major ? 20 : 11,
      nome: gz.nome,
      horizontal: true,
    });
  }

  const diagonal: [Vec2, Vec2] = [
    { x: -WORLD, z: -560 },
    { x: WORLD, z: 340 },
  ];
  roads.push({ a: diagonal[0], b: diagonal[1], kind: 'diagonal', w: 26, nome: 'Av. Radial Aurora', horizontal: false });

  const river: Vec2[] = [
    { x: -WORLD, z: 660 },
    { x: -700, z: 706 },
    { x: -400, z: 690 },
    { x: -120, z: 742 },
    { x: 180, z: 806 },
    { x: 470, z: 880 },
    { x: 760, z: 906 },
    { x: WORLD, z: 946 },
  ];

  const parks: ParkArea[] = [
    { x0: -290, z0: 312, x1: 292, z1: 682, nome: 'Parque Central' },
    { x0: -880, z0: -300, x1: -720, z1: -180, nome: 'Praça Aurora' },
    { x0: 430, z0: -180, x1: 590, z1: -40, nome: 'Bosque Universitário' },
    { x0: -820, z0: 300, x1: -680, z1: 420, nome: 'Praça da Esperança' },
    { x0: 380, z0: -880, x1: 540, z1: -740, nome: 'Campo Horizonte' },
  ];

  const inPark = (x: number, z: number, pad = 0) =>
    parks.some((p) => x > p.x0 - pad && x < p.x1 + pad && z > p.z0 - pad && z < p.z1 + pad);

  /* ---- quarteirões e prédios ---- */
  const buildings: Building[] = [];
  for (let i = 0; i < gridX.length - 1; i++) {
    for (let j = 0; j < gridZ.length - 1; j++) {
      const x0 = gridX[i].p + (gridX[i].major ? 12 : 7);
      const x1 = gridX[i + 1].p - (gridX[i + 1].major ? 12 : 7);
      const z0 = gridZ[j].p + (gridZ[j].major ? 12 : 7);
      const z1 = gridZ[j + 1].p - (gridZ[j + 1].major ? 12 : 7);
      const bw = x1 - x0;
      const bd = z1 - z0;
      if (bw < 24 || bd < 24) continue;

      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      if (Math.abs(cx) > WORLD || Math.abs(cz) > WORLD) continue;

      const dist = districtAt(cx, cz);
      if (dist.kind === 'parque' || inPark(cx, cz, -10)) continue;
      if (rng() > dist.densidade) continue;

      // subdivide o quarteirão em lotes
      const cols = bw > 130 ? 3 : bw > 80 ? 2 : 1;
      const rows = bd > 130 ? 3 : bd > 80 ? 2 : 1;
      const lw = bw / cols;
      const ld = bd / rows;

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if (rng() > 0.86) continue; // lotes vazios
          const inset = 3 + rng() * 5;
          const w = Math.max(10, lw - inset * 2);
          const d = Math.max(10, ld - inset * 2);
          const px = x0 + c * lw + lw / 2;
          const pz = z0 + r * ld + ld / 2;

          if (ptSegDist(px, pz, diagonal[0].x, diagonal[0].z, diagonal[1].x, diagonal[1].z) < 24) continue;
          if (polylineDist(px, pz, river) < 52) continue;
          if (inPark(px, pz, 8)) continue;

          const t = rng();
          let h = dist.alturaBase + t * t * dist.alturaVar;
          // núcleo urbano mais alto no centro geométrico
          const dc = Math.hypot(px, pz) / WORLD;
          h *= 1 + (1 - Math.min(1, dc)) * 0.55;
          if (dist.kind === 'industrial') h = dist.alturaBase * (0.7 + rng() * 0.8);

          buildings.push({
            x: px,
            z: pz,
            w,
            d,
            h: Math.max(8, h),
            districtId: dist.id,
            tint: dist.tint,
            rot: 0,
          });
        }
      }
    }
  }

  return { gridX, gridZ, roads, buildings, parks, river, diagonal };
}

/* ------------------------------------------------------------------ */
/* Textura do mapa (estilo "maps" escuro)                              */
/* ------------------------------------------------------------------ */
const w2t = (v: number) => ((v + WORLD) / (WORLD * 2)) * TEX;
const s2t = (v: number) => (v / (WORLD * 2)) * TEX;

export interface OpcoesTextura {
  /** rótulos grandes dos bairros — desligados na visão de dentro do veículo */
  rotulosBairro?: boolean;
  /** intensidade da marca d'água acadêmica */
  marcaDagua?: number;
}

export function buildGroundTexture(city: CityData, opts: OpcoesTextura = {}): HTMLCanvasElement {
  const { rotulosBairro = true, marcaDagua = 0.16 } = opts;
  const cv = document.createElement('canvas');
  cv.width = TEX;
  cv.height = TEX;
  const g = cv.getContext('2d')!;

  // base
  g.fillStyle = '#080b10';
  g.fillRect(0, 0, TEX, TEX);

  // manchas de bairro
  for (const d of DISTRICTS) {
    const [x0, z0, x1, z1] = d.rect;
    const grad = g.createLinearGradient(w2t(x0), w2t(z0), w2t(x1), w2t(z1));
    grad.addColorStop(0, hexA(d.tint, d.kind === 'parque' ? 0.075 : 0.03));
    grad.addColorStop(1, hexA(d.tint, 0.008));
    g.fillStyle = grad;
    g.fillRect(w2t(x0), w2t(z0), s2t(x1 - x0), s2t(z1 - z0));
  }

  // quarteirões (blocos)
  g.fillStyle = '#0b1017';
  for (let i = 0; i < city.gridX.length - 1; i++) {
    for (let j = 0; j < city.gridZ.length - 1; j++) {
      const x0 = city.gridX[i].p + 6;
      const x1 = city.gridX[i + 1].p - 6;
      const z0 = city.gridZ[j].p + 6;
      const z1 = city.gridZ[j + 1].p - 6;
      if (x1 - x0 < 16 || z1 - z0 < 16) continue;
      g.fillRect(w2t(x0), w2t(z0), s2t(x1 - x0), s2t(z1 - z0));
    }
  }

  // parques
  for (const p of city.parks) {
    const grad = g.createLinearGradient(w2t(p.x0), w2t(p.z0), w2t(p.x1), w2t(p.z1));
    grad.addColorStop(0, '#0e1f15');
    grad.addColorStop(1, '#0a1810');
    g.fillStyle = grad;
    roundRect(g, w2t(p.x0), w2t(p.z0), s2t(p.x1 - p.x0), s2t(p.z1 - p.z0), 18);
    g.fill();
    g.strokeStyle = 'rgba(38,224,138,0.14)';
    g.lineWidth = 2;
    g.stroke();
  }

  // rio
  g.save();
  g.beginPath();
  g.moveTo(w2t(city.river[0].x), w2t(city.river[0].z));
  for (let i = 1; i < city.river.length; i++) {
    const p0 = city.river[i - 1];
    const p1 = city.river[i];
    g.quadraticCurveTo(w2t(p0.x), w2t(p0.z), w2t((p0.x + p1.x) / 2), w2t((p0.z + p1.z) / 2));
  }
  g.lineTo(w2t(city.river[city.river.length - 1].x), w2t(city.river[city.river.length - 1].z));
  g.strokeStyle = '#0c2334';
  g.lineWidth = s2t(96);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.stroke();
  g.strokeStyle = 'rgba(46,166,255,0.16)';
  g.lineWidth = s2t(96);
  g.stroke();
  g.restore();

  // vias — casing
  const drawRoads = (pass: 'casing' | 'fill' | 'center') => {
    for (const r of city.roads) {
      let color = '#1b2531';
      let width = r.w;
      if (pass === 'casing') {
        color = r.kind === 'avenida' ? '#151d27' : r.kind === 'diagonal' ? '#1a2330' : '#0e141b';
        width = r.w + 5;
      } else if (pass === 'fill') {
        color = r.kind === 'avenida' ? '#26313f' : r.kind === 'diagonal' ? '#2b3746' : '#19212b';
      } else {
        if (r.kind === 'rua') continue;
        color = 'rgba(255,171,46,0.20)';
        width = 2;
      }
      g.strokeStyle = color;
      g.lineWidth = s2t(width);
      if (pass === 'center') {
        g.setLineDash([s2t(16), s2t(14)]);
      } else {
        g.setLineDash([]);
      }
      g.beginPath();
      g.moveTo(w2t(r.a.x), w2t(r.a.z));
      g.lineTo(w2t(r.b.x), w2t(r.b.z));
      g.stroke();
    }
    g.setLineDash([]);
  };
  drawRoads('casing');
  drawRoads('fill');
  drawRoads('center');

  // pegadas dos prédios (sombra no chão)
  g.fillStyle = 'rgba(0,0,0,0.4)';
  for (const b of city.buildings) {
    g.fillRect(w2t(b.x - b.w / 2), w2t(b.z - b.d / 2), s2t(b.w), s2t(b.d));
  }

  // rótulos de bairro
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const d of rotulosBairro ? DISTRICTS : []) {
    const [x0, z0, x1, z1] = d.rect;
    const cx = w2t((x0 + x1) / 2);
    const cz = w2t((z0 + z1) / 2);
    g.font = '600 30px "Barlow Condensed", sans-serif';
    g.fillStyle = 'rgba(190,210,232,0.5)';
    g.letterSpacing = '8px';
    g.fillText(d.nome.toUpperCase(), cx, cz);
    g.font = '400 15px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(140,165,195,0.28)';
    g.letterSpacing = '3px';
    g.fillText('SETOR FICTÍCIO', cx, cz + 26);
    g.letterSpacing = '0px';
  }

  // nomes de vias principais
  g.font = '500 16px "JetBrains Mono", monospace';
  g.fillStyle = 'rgba(150,175,205,0.34)';
  for (const r of city.roads) {
    if (r.kind !== 'avenida' || !r.nome) continue;
    g.save();
    if (r.horizontal) {
      g.translate(w2t(-520), w2t(r.a.z) - 1);
      g.fillText(r.nome, 0, 0);
    } else {
      g.translate(w2t(r.a.x) + 1, w2t(-520));
      g.rotate(-Math.PI / 2);
      g.fillText(r.nome, 0, 0);
    }
    g.restore();
  }

  // marca d'água acadêmica
  g.save();
  g.globalAlpha = marcaDagua;
  g.font = '700 64px "Barlow Condensed", sans-serif';
  g.fillStyle = '#ff2d3f';
  g.letterSpacing = '20px';
  g.translate(TEX / 2, TEX / 2);
  g.rotate(-Math.PI / 9);
  g.fillText('CIDADE FICTÍCIA — SIMULAÇÃO ACADÊMICA', 0, 0);
  g.restore();

  return cv;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function hexA(hex: string, a: number) {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/* ------------------------------------------------------------------ */
/* Rotas FICTÍCIAS (apenas visuais — não usam navegação real)          */
/* ------------------------------------------------------------------ */
function nearest(axis: { p: number }[], v: number) {
  let best = axis[0].p;
  let bd = Infinity;
  for (const a of axis) {
    const d = Math.abs(a.p - v);
    if (d < bd) {
      bd = d;
      best = a.p;
    }
  }
  return best;
}

/**
 * Gera um trajeto puramente decorativo entre dois pontos do mapa fictício,
 * acompanhando a malha inventada. Não há cálculo de rota real nem GPS.
 */
export function routeBetween(city: CityData, a: Vec2, b: Vec2): Vec2[] {
  const x1 = nearest(city.gridX, a.x);
  const x2 = nearest(city.gridX, a.x + (b.x - a.x) * 0.62);
  const x3 = nearest(city.gridX, b.x);
  const z1 = nearest(city.gridZ, a.z + (b.z - a.z) * 0.28);
  const z2 = nearest(city.gridZ, a.z + (b.z - a.z) * 0.78);
  const z3 = nearest(city.gridZ, b.z);

  const raw: Vec2[] = [
    { x: a.x, z: a.z },
    { x: x1, z: a.z },
    { x: x1, z: z1 },
    { x: x2, z: z1 },
    { x: x2, z: z2 },
    { x: x3, z: z2 },
    { x: x3, z: z3 },
    { x: b.x, z: z3 },
    { x: b.x, z: b.z },
  ];

  const out: Vec2[] = [];
  for (const p of raw) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 4) out.push(p);
  }
  return out;
}

export function routeLength(pts: Vec2[]) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return L;
}

export function pointOnRoute(pts: Vec2[], t: number): Vec2 {
  const total = routeLength(pts);
  if (total === 0) return pts[0];
  let target = Math.max(0, Math.min(1, t)) * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (target <= seg) {
      const k = seg === 0 ? 0 : target / seg;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k,
        z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * k,
      };
    }
    target -= seg;
  }
  return pts[pts.length - 1];
}

/** Endereço FICTÍCIO derivado da posição no mapa inventado. */
export function enderecoFicticio(x: number, z: number, rng: () => number): string {
  const d = districtAt(x, z);
  const ruas = LOGRADOUROS[d.id] ?? LOGRADOUROS.centro;
  const rua = ruas[Math.floor(rng() * ruas.length)];
  const num = 50 + Math.floor(rng() * 1800);
  return `${rua}, altura do nº ${num} (fictício)`;
}
