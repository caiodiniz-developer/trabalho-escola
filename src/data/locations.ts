/**
 * /data/locations.ts
 * Geografia FICTÍCIA da cidade de NOVA AURORA.
 * Nenhum bairro, rua, endereço ou ponto de interesse aqui existe no mundo real.
 * O plano de coordenadas vai de -1000 a +1000 em X e Z (unidades arbitrárias da simulação).
 */

import type { District, PointOfInterest } from '../types';

export const CIDADE = 'NOVA AURORA';
export const CIDADE_SUBTITULO = 'MUNICÍPIO FICTÍCIO — SETOR METROPOLITANO 04';

/** Escala fictícia: 1 unidade do mapa ≈ 4 metros simulados. */
export const ESCALA_METROS_POR_UNIDADE = 4;

export const DISTRICTS: District[] = [
  {
    id: 'centro',
    nome: 'Centro',
    kind: 'downtown',
    rect: [-260, -270, 270, 260],
    densidade: 0.95,
    alturaBase: 74,
    alturaVar: 96,
    tint: '#8ea6bd',
  },
  {
    id: 'jardim-aurora',
    nome: 'Jardim Aurora',
    kind: 'residencial',
    rect: [-980, -640, -330, -120],
    densidade: 0.78,
    alturaBase: 22,
    alturaVar: 26,
    tint: '#c08a5a',
  },
  {
    id: 'jardim-solaris',
    nome: 'Jardim Solaris',
    kind: 'residencial',
    rect: [-980, -980, -330, -690],
    densidade: 0.7,
    alturaBase: 18,
    alturaVar: 20,
    tint: '#c2a35c',
  },
  {
    id: 'vila-norte',
    nome: 'Vila Norte',
    kind: 'residencial',
    rect: [-290, -980, 290, -320],
    densidade: 0.8,
    alturaBase: 30,
    alturaVar: 38,
    tint: '#7f9bb5',
  },
  {
    id: 'vila-horizonte',
    nome: 'Vila Horizonte',
    kind: 'residencial',
    rect: [330, -980, 980, -300],
    densidade: 0.74,
    alturaBase: 26,
    alturaVar: 30,
    tint: '#9a86bd',
  },
  {
    id: 'distrito-universitario',
    nome: 'Distrito Universitário',
    kind: 'institucional',
    rect: [330, -260, 980, 250],
    densidade: 0.55,
    alturaBase: 34,
    alturaVar: 30,
    tint: '#6fa9a2',
  },
  {
    id: 'parque-central',
    nome: 'Parque Central',
    kind: 'parque',
    rect: [-300, 300, 300, 690],
    densidade: 0.08,
    alturaBase: 10,
    alturaVar: 8,
    tint: '#3f7a52',
  },
  {
    id: 'nova-esperanca',
    nome: 'Nova Esperança',
    kind: 'residencial',
    rect: [-980, -90, -330, 660],
    densidade: 0.86,
    alturaBase: 20,
    alturaVar: 22,
    tint: '#b97b7b',
  },
  {
    id: 'setor-industrial',
    nome: 'Setor Industrial',
    kind: 'industrial',
    rect: [330, 300, 980, 980],
    densidade: 0.62,
    alturaBase: 16,
    alturaVar: 14,
    tint: '#8d8a76',
  },
  {
    id: 'margem-sul',
    nome: 'Margem Sul',
    kind: 'ribeirinho',
    rect: [-980, 700, 300, 980],
    densidade: 0.5,
    alturaBase: 14,
    alturaVar: 16,
    tint: '#5d8fa8',
  },
];

export const DISTRICT_BY_ID = Object.fromEntries(DISTRICTS.map((d) => [d.id, d])) as Record<string, District>;

/** Logradouros FICTÍCIOS usados para compor endereços de simulação. */
export const LOGRADOUROS: Record<string, string[]> = {
  centro: ['Av. das Bandeiras', 'Rua Marechal Aurora', 'Av. Central', 'Rua do Comércio', 'Travessa Bandeirante'],
  'jardim-aurora': ['Rua das Acácias', 'Av. Aurora Boreal', 'Rua Projetada 14', 'Alameda dos Ipês', 'Rua Sete Estrelas'],
  'jardim-solaris': ['Rua Solaris', 'Av. do Poente', 'Rua das Dunas', 'Alameda Vega'],
  'vila-norte': ['Av. Norte', 'Rua Boreal', 'Rua das Oficinas', 'Travessa São Lucas'],
  'vila-horizonte': ['Av. Horizonte', 'Rua do Mirante', 'Rua Nova Linha', 'Alameda Cassiopeia'],
  'distrito-universitario': ['Av. do Saber', 'Rua Campus Leste', 'Rua dos Estudantes', 'Alameda Biblioteca'],
  'parque-central': ['Alameda do Lago', 'Trilha Norte do Parque', 'Portal Sul do Parque'],
  'nova-esperanca': ['Rua Esperança', 'Av. Nova União', 'Rua dos Girassóis', 'Travessa da Fonte'],
  'setor-industrial': ['Av. Industrial 02', 'Rua dos Galpões', 'Rua Logística Sul', 'Pátio Leste'],
  'margem-sul': ['Av. Beira-Rio', 'Rua do Cais', 'Rua Barranco Sul', 'Alameda das Garças'],
};

export const POIS: PointOfInterest[] = [
  { id: 'poi-01', nome: 'Terminal Aurora', tipo: 'terminal', pos: { x: -600, z: -380 }, bairro: 'Jardim Aurora' },
  { id: 'poi-02', nome: 'Praça das Bandeiras', tipo: 'praca', pos: { x: 20, z: -40 }, bairro: 'Centro' },
  { id: 'poi-03', nome: 'Hospital Municipal Nova Aurora', tipo: 'hospital', pos: { x: 210, z: 150 }, bairro: 'Centro' },
  { id: 'poi-04', nome: 'Estação Norte', tipo: 'estacao', pos: { x: -80, z: -640 }, bairro: 'Vila Norte' },
  { id: 'poi-05', nome: 'Mercado Central', tipo: 'mercado', pos: { x: -150, z: 120 }, bairro: 'Centro' },
  { id: 'poi-06', nome: 'Centro Administrativo Municipal', tipo: 'administrativo', pos: { x: 150, z: -180 }, bairro: 'Centro' },
  { id: 'poi-07', nome: 'Complexo Esportivo Horizonte', tipo: 'esporte', pos: { x: 690, z: -560 }, bairro: 'Vila Horizonte' },
  { id: 'poi-08', nome: 'Campus Leste — Universidade Fictícia', tipo: 'educacao', pos: { x: 660, z: -20 }, bairro: 'Distrito Universitário' },
  { id: 'poi-09', nome: 'Viaduto Solaris', tipo: 'viaduto', pos: { x: -690, z: -720 }, bairro: 'Jardim Solaris' },
  { id: 'poi-10', nome: 'Terminal de Cargas Sul', tipo: 'terminal', pos: { x: 690, z: 700 }, bairro: 'Setor Industrial' },
  { id: 'poi-11', nome: 'Praça da Esperança', tipo: 'praca', pos: { x: -640, z: 280 }, bairro: 'Nova Esperança' },
  { id: 'poi-12', nome: 'Cais Municipal', tipo: 'estacao', pos: { x: -300, z: 850 }, bairro: 'Margem Sul' },
];

/** Retorna o bairro fictício que contém a coordenada. */
export function districtAt(x: number, z: number): District {
  for (const d of DISTRICTS) {
    const [x0, z0, x1, z1] = d.rect;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return d;
  }
  return DISTRICTS[0];
}

/** Ponto aleatório (determinístico se rng for semeado) dentro de um bairro fictício. */
export function pointInDistrict(d: District, rng: () => number): { x: number; z: number } {
  const [x0, z0, x1, z1] = d.rect;
  const m = 60;
  return {
    x: x0 + m + rng() * (x1 - x0 - m * 2),
    z: z0 + m + rng() * (z1 - z0 - m * 2),
  };
}

/** Distância "simulada" em km entre dois pontos do mapa fictício. */
export function distanciaSimuladaKm(a: { x: number; z: number }, b: { x: number; z: number }): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const metros = Math.sqrt(dx * dx + dz * dz) * ESCALA_METROS_POR_UNIDADE;
  // fator de trajeto urbano fictício (ruas não são retas)
  return (metros / 1000) * 1.28;
}
