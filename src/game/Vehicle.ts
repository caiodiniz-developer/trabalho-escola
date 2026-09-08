/**
 * Veículos FICTÍCIOS da Missão 01.
 *
 * Carroceria extrudada a partir de um perfil lateral (low-poly com bisel),
 * vidros, rodas com pneu e aro, faróis, lanternas e retrovisores.
 * A carroceria tem suspensão: mergulha ao frear, senta ao acelerar e
 * inclina nas curvas — sempre de forma sutil.
 */

import * as THREE from 'three';
import { ajustar } from './modelos';

export type PerfilVeiculo = 'sedan' | 'cupe' | 'van' | 'hatch';

export interface OpcoesVeiculo {
  perfil?: PerfilVeiculo;
  corCarroceria: number;
  corDetalhe?: number;
  farois?: boolean;
  escala?: number;
  /** barra de sinalização no teto */
  giroflex?: boolean;
  /**
   * Modelo .glb já carregado. Quando vem preenchido, a carroceria e as rodas
   * desenhadas em código somem e o modelo entra no lugar — as luzes, a
   * suspensão e o esterço continuam funcionando por cima dele.
   */
  modelo?: THREE.Object3D;
  /** comprimento que o modelo deve ter no mundo do jogo */
  comprimentoModelo?: number;
}

/* ------------------------------------------------------------------ */
/* geometrias e materiais compartilhados                               */
/* ------------------------------------------------------------------ */

let cacheGeo: {
  pneu: THREE.BufferGeometry;
  aro: THREE.BufferGeometry;
  farol: THREE.BufferGeometry;
  lanterna: THREE.BufferGeometry;
  retrovisor: THREE.BufferGeometry;
  corpos: Map<PerfilVeiculo, THREE.BufferGeometry>;
  vidros: Map<PerfilVeiculo, THREE.BufferGeometry>;
} | null = null;

let cacheMat: {
  pneu: THREE.MeshStandardMaterial;
  aro: THREE.MeshStandardMaterial;
  vidro: THREE.MeshPhysicalMaterial;
  farol: THREE.MeshBasicMaterial;
  lanterna: THREE.MeshBasicMaterial;
  cromo: THREE.MeshStandardMaterial;
} | null = null;

const PERFIS: Record<PerfilVeiculo, { corpo: [number, number][]; teto: [number, number][]; largura: number }> = {
  // pares [comprimento, altura] — a frente do carro é o lado negativo
  sedan: {
    corpo: [
      [-9.0, 1.2],
      [-9.4, 2.6],
      [-8.2, 3.4],
      [-3.0, 4.0],
      [3.2, 4.0],
      [8.6, 3.3],
      [9.3, 2.4],
      [8.8, 1.2],
    ],
    teto: [
      [-4.6, 0],
      [-2.6, 2.6],
      [2.4, 2.6],
      [4.4, 0],
    ],
    largura: 8.2,
  },
  cupe: {
    corpo: [
      [-9.4, 1.0],
      [-9.8, 2.2],
      [-8.4, 3.0],
      [-2.6, 3.5],
      [3.6, 3.6],
      [8.8, 2.9],
      [9.4, 2.0],
      [8.9, 1.0],
    ],
    teto: [
      [-4.0, 0],
      [-1.6, 2.2],
      [2.2, 2.2],
      [5.0, 0],
    ],
    largura: 8.6,
  },
  van: {
    corpo: [
      [-8.4, 1.3],
      [-8.8, 3.0],
      [-7.6, 4.4],
      [-4.0, 5.2],
      [6.4, 5.4],
      [8.4, 4.6],
      [8.8, 2.4],
      [8.2, 1.3],
    ],
    teto: [
      [-5.0, 0],
      [-3.4, 1.6],
      [4.4, 1.6],
      [5.8, 0],
    ],
    largura: 8.4,
  },
  hatch: {
    corpo: [
      [-7.6, 1.2],
      [-8.0, 2.5],
      [-6.8, 3.3],
      [-2.4, 3.9],
      [3.4, 3.9],
      [6.6, 3.4],
      [7.2, 2.3],
      [6.8, 1.2],
    ],
    teto: [
      [-3.8, 0],
      [-2.0, 2.4],
      [1.8, 2.4],
      [3.6, 0],
    ],
    largura: 7.8,
  },
};

function perfilParaGeometria(pontos: [number, number][], largura: number, bisel: number) {
  const forma = new THREE.Shape();
  forma.moveTo(pontos[0][0], pontos[0][1]);
  for (let i = 1; i < pontos.length; i++) forma.lineTo(pontos[i][0], pontos[i][1]);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: largura,
    bevelEnabled: true,
    bevelSize: bisel,
    bevelThickness: bisel,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.translate(0, 0, -largura / 2);
  geo.rotateY(Math.PI / 2); // comprimento passa a correr no eixo Z
  geo.computeVertexNormals();
  return geo;
}

function garantirCache() {
  if (cacheGeo && cacheMat) return;

  const corpos = new Map<PerfilVeiculo, THREE.BufferGeometry>();
  const vidros = new Map<PerfilVeiculo, THREE.BufferGeometry>();
  (Object.keys(PERFIS) as PerfilVeiculo[]).forEach((k) => {
    const p = PERFIS[k];
    corpos.set(k, perfilParaGeometria(p.corpo, p.largura, 0.55));
    const teto = perfilParaGeometria(p.teto, p.largura - 1.4, 0.35);
    teto.translate(0, 0, 0);
    vidros.set(k, teto);
  });

  const pneu = new THREE.CylinderGeometry(2.7, 2.7, 2.1, 18);
  pneu.rotateZ(Math.PI / 2);
  const aro = new THREE.CylinderGeometry(1.62, 1.62, 2.16, 10);
  aro.rotateZ(Math.PI / 2);

  cacheGeo = {
    pneu,
    aro,
    farol: new THREE.BoxGeometry(2.2, 0.9, 0.5),
    lanterna: new THREE.BoxGeometry(2.0, 0.7, 0.4),
    retrovisor: new THREE.BoxGeometry(0.6, 0.5, 1.5),
    corpos,
    vidros,
  };

  cacheMat = {
    pneu: new THREE.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.95, metalness: 0.0 }),
    aro: new THREE.MeshStandardMaterial({ color: 0x8d97a6, roughness: 0.32, metalness: 0.9 }),
    vidro: new THREE.MeshPhysicalMaterial({
      color: 0x0a1018,
      roughness: 0.12,
      metalness: 0.1,
      transmission: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      reflectivity: 0.6,
    }),
    farol: new THREE.MeshBasicMaterial({ color: 0xfff2d0 }),
    lanterna: new THREE.MeshBasicMaterial({ color: 0xff2f3a }),
    cromo: new THREE.MeshStandardMaterial({ color: 0x59636f, roughness: 0.35, metalness: 0.85 }),
  };
}

/* ------------------------------------------------------------------ */

export class Veiculo {
  readonly raiz = new THREE.Group();
  private carroceria = new THREE.Group();
  private rodas: { pivo: THREE.Group; malha: THREE.Group; frente: boolean }[] = [];
  private lanternas: THREE.Mesh[] = [];
  private faroisMesh: THREE.Mesh[] = [];
  private facho: THREE.SpotLight | null = null;
  private alvoFacho = new THREE.Object3D();

  /* estado visual suavizado */
  private barraSinal: THREE.Group | null = null;
  private modeloRaiz: THREE.Group | null = null;
  private domoAzul: { mat: THREE.MeshBasicMaterial; luz: THREE.PointLight; cor: THREE.Color } | null = null;
  private domoVermelho: { mat: THREE.MeshBasicMaterial; luz: THREE.PointLight; cor: THREE.Color } | null = null;
  private sinalLigado = false;
  /** com modelo .glb a barra desenhada em código não aparece — só as luzes */
  private comModelo = false;

  private mergulho = 0;
  private inclinacao = 0;
  private giroRodas = 0;
  private faseSinal = 0;

  readonly comprimento: number;

  constructor(op: OpcoesVeiculo) {
    garantirCache();
    const G = cacheGeo!;
    const M = cacheMat!;
    const perfil = op.perfil ?? 'sedan';
    const dados = PERFIS[perfil];
    this.comprimento = 18;

    // pintura automotiva: verniz por cima, metalização moderada
    const matPintura = new THREE.MeshPhysicalMaterial({
      color: op.corCarroceria,
      roughness: 0.38,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    });

    const corpo = new THREE.Mesh(G.corpos.get(perfil)!, matPintura);
    corpo.castShadow = true;
    this.carroceria.add(corpo);

    const teto = new THREE.Mesh(G.vidros.get(perfil)!, M.vidro);
    teto.position.y = dados.corpo[3][1] - 0.2;
    teto.castShadow = true;
    this.carroceria.add(teto);

    // faixa de identificação discreta na lateral
    if (op.corDetalhe !== undefined) {
      const faixaMat = new THREE.MeshStandardMaterial({
        color: op.corDetalhe,
        roughness: 0.3,
        metalness: 0.4,
        emissive: op.corDetalhe,
        emissiveIntensity: 0.35,
      });
      for (const lado of [-1, 1]) {
        const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 11), faixaMat);
        faixa.position.set((lado * dados.largura) / 2 + lado * 0.28, 2.5, 0.4);
        this.carroceria.add(faixa);
      }
    }

    // faróis e lanternas
    const zFrente = dados.corpo[0][0] - 0.2;
    const zTras = dados.corpo[6][0] + 0.2;
    for (const lado of [-1, 1]) {
      const farol = new THREE.Mesh(G.farol, M.farol);
      farol.position.set(lado * (dados.largura / 2 - 1.5), 2.7, zFrente);
      this.carroceria.add(farol);
      this.faroisMesh.push(farol);

      const lant = new THREE.Mesh(G.lanterna, M.lanterna.clone());
      lant.position.set(lado * (dados.largura / 2 - 1.4), 2.9, zTras);
      this.carroceria.add(lant);
      this.lanternas.push(lant);

      const retro = new THREE.Mesh(G.retrovisor, M.cromo);
      retro.position.set(lado * (dados.largura / 2 + 0.4), 3.5, -2.2);
      this.carroceria.add(retro);
    }

    this.raiz.add(this.carroceria);

    // rodas
    const eixoFrente = zFrente + 4.4;
    const eixoTras = zTras - 4.6;
    for (const frente of [true, false]) {
      for (const lado of [-1, 1]) {
        const pivo = new THREE.Group();
        pivo.position.set((lado * dados.largura) / 2 - lado * 0.35, 2.7, frente ? eixoFrente : eixoTras);
        const malha = new THREE.Group();
        const pneu = new THREE.Mesh(G.pneu, M.pneu);
        pneu.castShadow = true;
        const aro = new THREE.Mesh(G.aro, M.aro);
        malha.add(pneu, aro);
        pivo.add(malha);
        this.raiz.add(pivo);
        this.rodas.push({ pivo, malha, frente });
      }
    }

    // um único facho suave à frente (nada de cone gigante)
    if (op.farois) {
      this.facho = new THREE.SpotLight(0xffe8c6, 9000, 230, 0.5, 0.72, 1.35);
      this.facho.position.set(0, 3.2, zFrente);
      this.alvoFacho.position.set(0, 0, zFrente - 60);
      this.raiz.add(this.facho, this.alvoFacho);
      this.facho.target = this.alvoFacho;
    }

    // barra de sinalização (giroflex) — só no veículo conduzido pelo jogador
    if (op.giroflex) {
      const barra = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.7, 1.8), M.cromo);
      barra.add(base);
      const criarDomo = (cor: number, x: number) => {
        const mat = new THREE.MeshBasicMaterial({ color: cor });
        const m = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.1, 1.6), mat);
        m.position.set(x, 0.7, 0);
        barra.add(m);
        const luz = new THREE.PointLight(cor, 0, 46, 2);
        luz.position.set(x, 1.4, 0);
        barra.add(luz);
        return { mat, luz, cor: new THREE.Color(cor) };
      };
      this.domoAzul = criarDomo(0x2ea6ff, -1.9);
      this.domoVermelho = criarDomo(0xff2d3f, 1.9);
      barra.position.set(0, dados.corpo[3][1] + 2.6, 0.6);
      this.carroceria.add(barra);
      this.barraSinal = barra;
      barra.visible = false;
    }

    if (op.modelo) this.usarModelo(op.modelo, op.comprimentoModelo ?? this.comprimento);
    if (op.escala && op.escala !== 1) this.raiz.scale.setScalar(op.escala);
  }

  /** Liga/desliga a barra de sinalização. */
  set sinalizacao(v: boolean) {
    this.sinalLigado = v;
    if (this.barraSinal) this.barraSinal.visible = v && !this.comModelo;
    if (!v) {
      if (this.domoAzul) this.domoAzul.luz.intensity = 0;
      if (this.domoVermelho) this.domoVermelho.luz.intensity = 0;
    }
  }
  get sinalizacao() {
    return this.sinalLigado;
  }

  /**
   * Atualiza a pose do veículo.
   * @param dt         segundos
   * @param velocidade unidades por segundo
   * @param aceleracao -1..1 (negativo = freando)
   * @param direcao    -1..1 (esterço)
   */
  /**
   * Esconde tudo que era desenhado em código e pendura o modelo na carroceria,
   * assentado no chão e virado com a frente para -Z, como o resto do jogo.
   */
  private usarModelo(modelo: THREE.Object3D, comprimento: number) {
    this.comModelo = true;
    for (const o of this.carroceria.children.slice()) o.visible = false;
    for (const r of this.rodas) r.pivo.visible = false;
    if (this.barraSinal) this.barraSinal.visible = false;
    for (const m of this.faroisMesh) m.visible = false;
    for (const m of this.lanternas) m.visible = false;

    const suporte = new THREE.Group();
    suporte.add(modelo);
    ajustar(modelo, 'z', comprimento);
    // o modelo do Sketchfab aponta a frente para +Z; o jogo anda para -Z
    suporte.rotation.y = Math.PI;
    this.carroceria.add(suporte);
    this.modeloRaiz = suporte;

    // o modelo tem a própria barra no teto; ficamos só com as luzes piscando
    const alto = new THREE.Box3().setFromObject(suporte).max.y + 0.4;
    for (const [d, x] of [
      [this.domoAzul, -1.9],
      [this.domoVermelho, 1.9],
    ] as const) {
      if (!d) continue;
      this.carroceria.add(d.luz);
      d.luz.position.set(x, alto, 0.6);
    }
  }

  atualizar(dt: number, velocidade: number, aceleracao: number, direcao: number) {
    const k = Math.min(1, dt * 7);

    // suspensão: mergulha ao frear, senta ao acelerar
    const alvoMergulho = THREE.MathUtils.clamp(-aceleracao * 0.030, -0.032, 0.045);
    this.mergulho += (alvoMergulho - this.mergulho) * k;

    // rolagem nas curvas, proporcional à velocidade
    const forca = Math.min(1, Math.abs(velocidade) / 120);
    const alvoInclinacao = -direcao * 0.055 * forca;
    this.inclinacao += (alvoInclinacao - this.inclinacao) * k;

    this.carroceria.rotation.x = this.mergulho;
    this.carroceria.rotation.z = this.inclinacao;
    this.carroceria.position.y = -Math.abs(this.inclinacao) * 1.4;

    // rodas girando e esterçando
    this.giroRodas -= (velocidade * dt) / 2.7;
    const esterco = direcao * 0.42;
    for (const r of this.rodas) {
      r.malha.rotation.x = this.giroRodas;
      if (r.frente) r.pivo.rotation.y += (esterco - r.pivo.rotation.y) * Math.min(1, dt * 9);
    }

    // barra de sinalização: alterna azul e vermelho em ciclo curto
    if (this.sinalLigado && this.domoAzul && this.domoVermelho) {
      this.faseSinal += dt * 7.5;
      const azulAceso = Math.floor(this.faseSinal) % 2 === 0;
      const pulso = 0.55 + 0.45 * Math.abs(Math.sin(this.faseSinal * Math.PI));
      this.domoAzul.mat.color.copy(this.domoAzul.cor).multiplyScalar(azulAceso ? pulso * 1.15 : 0.10);
      this.domoVermelho.mat.color.copy(this.domoVermelho.cor).multiplyScalar(azulAceso ? 0.10 : pulso * 1.15);
      this.domoAzul.luz.intensity = azulAceso ? 95 * pulso : 0;
      this.domoVermelho.luz.intensity = azulAceso ? 0 : 95 * pulso;
    }

    // lanternas acendem ao frear
    const freando = aceleracao < -0.05 ? 1 : 0;
    for (const l of this.lanternas) {
      const m = l.material as THREE.MeshBasicMaterial;
      m.color.setRGB(freando ? 1.0 : 0.42, freando ? 0.16 : 0.05, freando ? 0.2 : 0.07);
    }
  }

  /** Aponta o veículo para uma direção (usado pelos carros ambiente). */
  set orientacao(rad: number) {
    this.raiz.rotation.y = rad;
  }

  posicionar(x: number, z: number) {
    this.raiz.position.set(x, 0, z);
  }

  dispose() {
    // devolve o .glb ao cache: ele pertence ao carregador, não a este veículo
    if (this.modeloRaiz) {
      this.modeloRaiz.removeFromParent();
      this.modeloRaiz = null;
    }
    this.raiz.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.material && !Array.isArray(m.material)) {
        const mat = m.material as THREE.Material;
        // só descarta materiais exclusivos deste veículo
        if (
          !mat.userData.compartilhado &&
          mat !== cacheMat?.pneu &&
          mat !== cacheMat?.aro &&
          mat !== cacheMat?.vidro &&
          mat !== cacheMat?.cromo
        ) {
          mat.dispose();
        }
      }
    });
  }
}
