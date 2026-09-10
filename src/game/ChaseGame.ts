/**
 * MISSÃO 01 — INTERCEPTAÇÃO SIMULADA
 *
 * Minijogo 3D sobre a MESMA cidade fictícia de Nova Aurora.
 * O jogador conduz um veículo fictício e precisa alcançar o veículo de um
 * personagem fictício que circula pela malha inventada.
 *
 * Nada aqui representa perseguição, abordagem ou procedimento real:
 * é um exercício de programação 3D dentro de um trabalho escolar.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { pointOnRoute, routeBetween, routeLength, WORLD } from '../sim/city';
import type { CityData } from '../sim/city';
import type { Vec2 } from '../types';
import { construirCidade } from './CityBuilder';
import type { CidadeConstruida } from './CityBuilder';
import { Veiculo } from './Vehicle';
import { Particulas } from './Particulas';
import { Policial } from './Policial';
import type { PerfilVeiculo } from './Vehicle';
import type { MissaoTipo } from '../data/missions';

const FOG = 0x070a12;
const FOG_PERTO = 190;
const FOG_LONGE = 1250;
const CELULA = 130;

export interface EstadoMissao {
  /** distância em metros simulados até o objetivo atual */
  distancia: number;
  velocidade: number;
  progresso: number;
  tempo: number;
  concluida: boolean;
  /** posição do objetivo projetada na tela, para o marcador */
  alvoTela: { x: number; y: number; visivel: boolean } | null;
  /** posições no plano fictício, para o minimapa */
  jogador: { x: number; z: number; dir: number };
  alvoMundo: { x: number; z: number };
  /** APROXIMAÇÃO: 0..1 do tempo parado ao lado do veículo fictício */
  retencao: number;
  /** PERÍMETRO: pontos já registrados */
  pontos: { x: number; z: number; feito: boolean }[];
  rotuloAlvo: string;
  /** 0..1 da velocidade máxima, para o velocímetro */
  aceleracao: number;
  /** marcha atual (1 a 5) e giro do motor 0..1 — só para o painel */
  marcha: number;
  giro: number;
  /** traseira solta: pneu cantando, marca no chão */
  derrapando: boolean;
  /** carga do turbo, 0..1, e se ele está sendo usado agora */
  turbo: number;
  turboAtivo: boolean;
  pausado: boolean;
  freioMao: boolean;
  sinalizacao: boolean;
  modoCamera: number;
  /** integridade restante do veículo: 3 batidas e a missão é perdida */
  vidas: number;
  /** muda a cada colisão, para a interface reagir */
  colisaoToken: number;
  falhou: boolean;
}

interface Ambiente {
  veiculo: Veiculo;
  rota: Vec2[];
  comprimento: number;
  progresso: number;
  velocidade: number;
  /** velocidade de cruzeiro, para voltar a ela depois de encostar */
  velocidadeBase: number;
  /** 0 = na pista, 1 = encostado no meio-fio dando passagem */
  desvio: number;
}

export class ChaseGame {
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private clock = new THREE.Clock();
  private container!: HTMLElement;
  private raf = 0;
  private ro?: ResizeObserver;
  private morto = false;

  private cidade!: CidadeConstruida;
  private jogador!: Veiculo;
  private alvo!: Veiculo;
  private luar!: THREE.DirectionalLight;
  private ambientes: Ambiente[] = [];

  private rotaAlvo: Vec2[] = [];
  private progressoAlvo = 0;
  private comprimentoRota = 1;

  /* física simplificada */
  private pos = new THREE.Vector2(0, 0);
  private dir = 0;
  /** direção real do movimento — na derrapagem ela fica atrás do nariz */
  private dirVel = 0;
  private vel = 0;
  private entradaAcel = 0;
  private entradaDir = 0;
  /*
   * Números escolhidos para dirigir bem numa cidade de ruas estreitas: a
   * velocidade de ponta é menor, o carro responde mais rápido e a frente
   * agarra bem mais do que agarrava.
   */
  private readonly VEL_MAX = 92;
  private readonly VEL_RE = -38;
  private readonly ACEL = 66;
  private readonly FREIO = 128;
  private readonly ATRITO = 26;
  private readonly GIRO = 2.5;

  private teclas = new Set<string>();
  private tempo = 0;
  private inicioReal = 0;
  private concluida = false;
  private iniciado = false;
  private camaraLivre = false;
  private lentidao = 1;
  private introInicio = 0;
  private introDuracao = 3.4;
  private introAtiva = false;

  /* modo da missão fictícia */
  private modo: MissaoTipo = 'interceptacao';
  private retencao = 0;
  private pontos: { pos: Vec2; feito: boolean; anel?: THREE.Mesh }[] = [];
  private objetivoAtual = new THREE.Vector3();
  private freioMao = false;
  private modoCamera = 0; // 0 perseguição · 1 capô · 2 aérea
  private pausado = false;
  private pausaInicio = 0;
  private turbo = 1;
  private turboAtivo = false;
  private marcha = 1;
  private giro = 0;
  private derrapando = false;
  private marcas!: THREE.InstancedMesh;
  private marcaIndice = 0;
  private proximaMarca = 0;
  private readonly MAX_MARCAS = 220;
  private vidas = 3;
  private colisaoToken = 0;
  private falhou = false;
  private imunidadeAte = 0;
  private onColisao?: (vidas: number) => void;
  private onFalhar?: () => void;
  private turno: 'noite' | 'manha' = 'noite';
  private chuva = false;
  private modeloCarro?: THREE.Object3D;
  private modeloPredio?: THREE.Object3D;
  private policial: Policial | null = null;
  /** ponto da porta do motorista, calculado uma vez na montagem */
  private porta = new THREE.Vector3();
  private inicioCaminhada = new THREE.Vector3();
  private fumaca!: Particulas;
  private faiscas!: Particulas;
  private corFumaca = new THREE.Color(0.62, 0.63, 0.66);
  private corDano = new THREE.Color(0.16, 0.15, 0.15);
  private corFaisca = new THREE.Color(1, 0.72, 0.28);
  private proximaFumaca = 0;
  private gotas: THREE.Points | null = null;
  private matGotas: THREE.ShaderMaterial | null = null;

  /* câmera com mola */
  private camPos = new THREE.Vector3();
  private camAlvo = new THREE.Vector3();
  private camDist = 46;
  private camAltura = 17;
  private tremor = 0;

  /* qualidade adaptativa: cai um degrau se a máquina não segura o quadro */
  private qualidade: 'alta' | 'media' | 'baixa' = 'alta';
  private quadroAnterior = 0;
  private quadroAcc = 0;
  private quadros = 0;

  private onEstado?: (e: EstadoMissao) => void;
  private onConcluir?: () => void;
  private vTmp = new THREE.Vector3();

  entradaExterna = { acelerar: false, frear: false, esquerda: false, direita: false, freioMao: false, turbo: false };

  /* ------------------------------------------------------------------ */
  mount(
    container: HTMLElement,
    city: CityData,
    inicio: Vec2,
    cbs: { onEstado?: (e: EstadoMissao) => void; onConcluir?: () => void; onColisao?: (v: number) => void; onFalhar?: () => void },
    modo: MissaoTipo = 'interceptacao',
    amb: {
      turno?: 'noite' | 'manha';
      chuva?: boolean;
      modeloCarro?: THREE.Object3D;
      modeloPredio?: THREE.Object3D;
    } = {},
  ) {
    this.modeloCarro = amb.modeloCarro;
    this.modeloPredio = amb.modeloPredio;
    this.modo = modo;
    this.turno = amb.turno ?? 'noite';
    this.chuva = !!amb.chuva;
    this.container = container;
    this.onEstado = cbs.onEstado;
    this.onConcluir = cbs.onConcluir;
    this.onColisao = cbs.onColisao;
    this.onFalhar = cbs.onFalhar;

    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 900 ? 1.15 : 1.5));
    this.renderer.setSize(w, h);
    this.renderer.setClearColor(this.turno === 'manha' ? 0x9fb4cf : FOG, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(
      this.turno === 'manha' ? 0x9fb4cf : FOG,
      this.chuva ? FOG_PERTO * 0.6 : FOG_PERTO,
      this.chuva ? FOG_LONGE * 0.55 : FOG_LONGE,
    );

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.8, 3000);

    this.cidade = construirCidade(city, {
      fog: this.turno === 'manha' ? 0x9fb4cf : FOG,
      fogNear: this.chuva ? FOG_PERTO * 0.6 : FOG_PERTO,
      fogFar: this.chuva ? FOG_LONGE * 0.55 : FOG_LONGE,
      turno: this.turno,
      chuva: this.chuva,
      modeloPredio: this.modeloPredio,
    });
    this.scene.add(this.cidade.grupo);

    this.montarLuzes();
    this.montarVeiculos(inicio, city);
    this.montarTrafego(city, inicio);
    this.montarObjetivos(inicio);
    this.montarMarcas();
    this.montarPolicial(inicio);
    this.fumaca = new Particulas(320, 'fumaca');
    this.faiscas = new Particulas(160, 'faisca');
    this.scene.add(this.fumaca.pontos, this.faiscas.pontos);
    if (this.chuva) this.montarChuva();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // bloom discreto: só pega faróis, janelas acesas e semáforos
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.85, 0.72);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.setSize(w, h);

    window.addEventListener('keydown', this.aoPressionar);
    window.addEventListener('keyup', this.aoSoltar);
    this.ro = new ResizeObserver(() => this.redimensionar());
    this.ro.observe(container);

    (window as unknown as { __game?: ChaseGame }).__game = this;
    this.loop();
  }

  /* ---------------------- luzes ---------------------- */
  private montarLuzes() {
    // ambiente refletido: sem ele, pintura metálica e vidro ficam pretos
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 32;
    const g = cv.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 32);
    const manhaEnv = this.turno === 'manha';
    grad.addColorStop(0, manhaEnv ? '#8fb4e0' : '#1b2c4c'); // céu
    grad.addColorStop(0.48, manhaEnv ? '#c9d8e8' : '#101a2c');
    grad.addColorStop(0.62, manhaEnv ? '#d8c9a8' : '#2a2010'); // horizonte
    grad.addColorStop(1, manhaEnv ? '#4a4f55' : '#070a10'); // asfalto
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 32);
    const texAmb = new THREE.CanvasTexture(cv);
    texAmb.mapping = THREE.EquirectangularReflectionMapping;
    texAmb.colorSpace = THREE.SRGBColorSpace;
    this.scene.environment = pmrem.fromEquirectangular(texAmb).texture;
    (this.scene as unknown as { environmentIntensity: number }).environmentIntensity = 0.9;
    texAmb.dispose();
    pmrem.dispose();

    // céu noturno frio + reflexo quente do asfalto
    const manha = this.turno === 'manha';
    this.scene.add(
      manha
        ? new THREE.HemisphereLight(0xbfd6f2, 0x6a6f66, 2.6)
        : new THREE.HemisphereLight(0x2a4878, 0x151a22, 1.85),
    );
    this.scene.add(new THREE.AmbientLight(manha ? 0x8fa5bd : 0x1e2840, manha ? 1.5 : 1.15));

    this.luar = new THREE.DirectionalLight(manha ? 0xffe9c9 : 0xc8dbf7, manha ? 2.6 : 1.95);
    this.luar.position.set(160, 260, 120);
    this.luar.castShadow = true;
    this.luar.shadow.mapSize.set(1024, 1024);
    this.luar.shadow.camera.near = 20;
    this.luar.shadow.camera.far = 620;
    const s = 130;
    this.luar.shadow.camera.left = -s;
    this.luar.shadow.camera.right = s;
    this.luar.shadow.camera.top = s;
    this.luar.shadow.camera.bottom = -s;
    this.luar.shadow.bias = -0.0012;
    this.luar.shadow.normalBias = 0.6;
    (this.luar.shadow as unknown as { intensity: number }).intensity = 0.78;
    this.scene.add(this.luar, this.luar.target);
  }

  /* ---------------------- veículos ---------------------- */
  private montarVeiculos(inicio: Vec2, city: CityData) {
    this.jogador = new Veiculo({
      perfil: 'sedan',
      corCarroceria: 0x1e4d86,
      corDetalhe: 0x2ea6ff,
      farois: true,
      giroflex: true,
      modelo: this.modeloCarro,
      comprimentoModelo: 19,
    });
    this.jogador.sinalizacao = true;
    this.pos.set(inicio.x, inicio.z);
    this.jogador.posicionar(inicio.x, inicio.z);
    this.scene.add(this.jogador.raiz);

    this.alvo = new Veiculo({ perfil: 'cupe', corCarroceria: 0x7d1f2b, corDetalhe: 0xff2d3f, farois: true });
    this.scene.add(this.alvo.raiz);

    // percurso do alvo: trechos encadeados pela malha fictícia
    const pontos: Vec2[] = [{ x: inicio.x + 430, z: inicio.z - 360 }];
    for (let i = 0; i < 12; i++) {
      const a = pontos[pontos.length - 1];
      pontos.push({
        x: Math.max(-880, Math.min(880, a.x + (Math.random() - 0.5) * 880)),
        z: Math.max(-880, Math.min(880, a.z + (Math.random() - 0.5) * 880)),
      });
    }
    let rota: Vec2[] = [];
    for (let i = 1; i < pontos.length; i++) {
      const trecho = routeBetween(city, pontos[i - 1], pontos[i]);
      rota = rota.concat(i === 1 ? trecho : trecho.slice(1));
    }
    this.rotaAlvo = rota;
    this.comprimentoRota = Math.max(1, routeLength(rota));
    const p0 = pointOnRoute(rota, 0);
    this.alvo.posicionar(p0.x, p0.z);
  }

  /** Tráfego leve: poucos veículos, mas bem feitos. */
  /**
   * Marcas de pneu: um punhado de retângulos escuros reaproveitados em círculo.
   * Nada de textura nova por marca — é sempre a mesma malha instanciada.
   */
  private montarMarcas() {
    const geo = new THREE.PlaneGeometry(1.5, 4.2);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    this.marcas = new THREE.InstancedMesh(geo, mat, this.MAX_MARCAS);
    this.marcas.frustumCulled = false;
    this.marcas.renderOrder = 2;
    // começam fora do mundo até serem usadas
    const m = new THREE.Matrix4().setPosition(0, -900, 0);
    for (let i = 0; i < this.MAX_MARCAS; i++) this.marcas.setMatrixAt(i, m);
    this.scene.add(this.marcas);
  }

  /** Deixa o par de marcas no chão, atrás das rodas traseiras. */
  private soltarMarca(t: number) {
    if (!this.marcas || t < this.proximaMarca) return;
    this.proximaMarca = t + 0.035;
    const sen = Math.sin(this.dirVel);
    const cos = Math.cos(this.dirVel);
    const m = new THREE.Matrix4();
    for (const lado of [-1, 1]) {
      const ox = cos * 1.5 * lado + sen * 2.4;
      const oz = -sen * 1.5 * lado + cos * 2.4;
      m.makeRotationY(this.dirVel);
      m.setPosition(this.pos.x + ox, 0.09, this.pos.y + oz);
      this.marcas.setMatrixAt(this.marcaIndice, m);
      this.marcaIndice = (this.marcaIndice + 1) % this.MAX_MARCAS;
    }
    this.marcas.instanceMatrix.needsUpdate = true;

    // fumaça saindo de baixo das rodas traseiras
    for (const lado of [-1, 1]) {
      const ox = cos * 1.5 * lado + sen * 2.4;
      const oz = -sen * 1.5 * lado + cos * 2.4;
      this.fumaca.emitir(
        this.pos.x + ox,
        0.8,
        this.pos.y + oz,
        (Math.random() - 0.5) * 6 + sen * this.vel * 0.05,
        2 + Math.random() * 2.5,
        (Math.random() - 0.5) * 6 + cos * this.vel * 0.05,
        this.corFumaca,
        2.6,
        7,
      );
    }
  }

  /**
   * Coloca o policial ao lado do carro, junto com os dois pontos que a
   * abertura usa: onde ele começa a andar e onde fica a porta do motorista.
   *
   * O carro anda para -Z quando dir = 0, então o lado esquerdo (onde fica a
   * porta) é (-cos, 0, +sen) em relação ao mundo.
   */
  private montarPolicial(inicio: Vec2) {
    const cos = Math.cos(this.dir);
    const sen = Math.sin(this.dir);
    this.porta.set(inicio.x - cos * 5.2, 0, inicio.z + sen * 5.2);
    this.inicioCaminhada.set(inicio.x - cos * 15, 0, inicio.z + sen * 15);

    // o modelo tem 1,8 de altura na própria escala; aqui o carro tem 19 de
    // comprimento para uns 4,5 m de verdade, então o metro vale ~4,2
    const p = new Policial(4.2);
    p.raiz.position.copy(this.inicioCaminhada);
    p.olharPara(this.porta.x, this.porta.z);
    this.scene.add(p.raiz);
    this.policial = p;
  }

  /**
   * A abertura conta uma cena: o policial chega, abre a porta e entra. Depois
   * ele some (está dentro do carro) e o jogo começa.
   */
  private encenarPolicial(p: number, t: number) {
    const pol = this.policial;
    if (!pol) return;

    pol.raiz.visible = p < 0.9;
    if (p < 0.5) {
      // caminha até a porta
      const k = p / 0.5;
      pol.raiz.position.lerpVectors(this.inicioCaminhada, this.porta, k);
      pol.olharPara(this.porta.x, this.porta.z);
      pol.andar(t);
    } else if (p < 0.68) {
      // vira para o carro e estende o braço para a maçaneta
      pol.raiz.position.copy(this.porta);
      pol.olharPara(this.pos.x, this.pos.y);
      pol.abrirPorta((p - 0.5) / 0.18);
    } else if (p < 0.9) {
      // entra: senta enquanto desliza para dentro
      const k = (p - 0.68) / 0.22;
      pol.raiz.position.lerpVectors(this.porta, new THREE.Vector3(this.pos.x, 0, this.pos.y), k * 0.75);
      pol.sentar(k);
      pol.raiz.visible = k < 0.95;
    } else {
      pol.raiz.visible = false;
    }
  }

  /** Labareda curta no escapamento enquanto o turbo está aberto. */
  private jorrarEscape() {
    const sen = Math.sin(this.dir);
    const cos = Math.cos(this.dir);
    for (const lado of [-1, 1]) {
      this.faiscas.emitir(
        this.pos.x + sen * 9 + cos * 1.6 * lado,
        1.5,
        this.pos.y + cos * 9 - sen * 1.6 * lado,
        sen * 26 + (Math.random() - 0.5) * 5,
        1 + Math.random() * 3,
        cos * 26 + (Math.random() - 0.5) * 5,
        this.corFaisca,
        1.5 + Math.random(),
        -1.2,
      );
    }
  }

  /** Chuva de faíscas no ponto da batida. */
  private jorrarFaiscas(x: number, z: number) {
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 14 + Math.random() * 34;
      this.faiscas.emitir(
        x,
        1.6 + Math.random() * 1.6,
        z,
        Math.cos(a) * v,
        6 + Math.random() * 16,
        Math.sin(a) * v,
        this.corFaisca,
        0.9 + Math.random() * 0.8,
        -0.5,
      );
    }
  }

  /**
   * Fumaça do capô quando o veículo está por um fio. Comunica o perigo sem
   * precisar de texto na tela.
   */
  private fumegarDano(t: number) {
    if (this.vidas > 1 || this.falhou || t < this.proximaFumaca) return;
    this.proximaFumaca = t + 0.06;
    const sen = Math.sin(this.dir);
    const cos = Math.cos(this.dir);
    this.fumaca.emitir(
      this.pos.x - sen * 6.5 + (Math.random() - 0.5) * 2,
      3.2,
      this.pos.y - cos * 6.5 + (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 3,
      7 + Math.random() * 5,
      (Math.random() - 0.5) * 3,
      this.corDano,
      2.2,
      6,
    );
  }

  /** Caixa de câmbio fictícia: cinco marchas só para o painel ter vida. */
  private atualizarCambio() {
    const v = Math.abs(this.vel);
    const faixa = this.VEL_MAX / 5;
    const bruta = Math.min(5, Math.floor(v / faixa) + 1);
    // histerese: não fica trocando de marcha na fronteira
    if (bruta > this.marcha || v < (this.marcha - 1) * faixa - 3) this.marcha = bruta;
    const dentro = (v - (this.marcha - 1) * faixa) / faixa;
    const alvo = this.vel < 0 ? 0.35 : Math.max(0.12, Math.min(1, 0.2 + dentro * 0.8));
    this.giro += (alvo - this.giro) * 0.14;
  }

  private montarTrafego(city: CityData, inicio: Vec2) {
    const perfis: PerfilVeiculo[] = ['hatch', 'van', 'sedan', 'hatch', 'cupe', 'van'];
    const cores = [0x2a2f38, 0x4a4f58, 0x6d4130, 0x2f4a44, 0x55575c, 0x3a3550];
    for (let i = 0; i < 6; i++) {
      const a: Vec2 = {
        x: inicio.x + (Math.random() - 0.5) * 900,
        z: inicio.z + (Math.random() - 0.5) * 900,
      };
      const b: Vec2 = {
        x: Math.max(-860, Math.min(860, a.x + (Math.random() - 0.5) * 900)),
        z: Math.max(-860, Math.min(860, a.z + (Math.random() - 0.5) * 900)),
      };
      const rota = routeBetween(city, a, b);
      if (rota.length < 2) continue;
      const veiculo = new Veiculo({
        perfil: perfis[i],
        corCarroceria: cores[i],
        farois: false,
        escala: 0.92 + Math.random() * 0.16,
      });
      this.scene.add(veiculo.raiz);
      const vBase = 34 + Math.random() * 26;
      this.ambientes.push({
        veiculo,
        rota,
        comprimento: Math.max(1, routeLength(rota)),
        progresso: Math.random(),
        velocidade: vBase,
        velocidadeBase: vBase,
        desvio: 0,
      });
    }
  }

  /** Chuva simulada: gotas alongadas que seguem a câmera, sem custo de partícula pesada. */
  private montarChuva() {
    const N = 3400;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 260;
      pos[i * 3 + 1] = Math.random() * 150;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 260;
      vel[i] = 90 + Math.random() * 70;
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
          p.y = mod(p.y - uTempo * aVel, 150.0);
          p.x += sin(uTempo * 0.4 + aVel) * 2.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          vA = smoothstep(220.0, 24.0, d) * 0.34;
          gl_PointSize = clamp(1.0 * uPix * (46.0 / max(d, 1.0)), 0.9, 3.4);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          if (abs(c.x) > 0.26) discard; // gota alongada, não floco
          gl_FragColor = vec4(vec3(0.70, 0.80, 0.95), vA);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.gotas = new THREE.Points(geo, this.matGotas);
    this.gotas.frustumCulled = false;
    this.scene.add(this.gotas);
  }

  /* ---------------------- abertura ---------------------- */
  /** Câmera de apresentação: orbita o veículo e assenta atrás dele. */
  intro(duracao = 3.4) {
    this.camaraLivre = true;
    this.introInicio = performance.now();
    this.introDuracao = duracao;
    this.introAtiva = true;
    return this;
  }

  /**
   * A abertura roda no relógio real, não no do GSAP: em máquinas lentas
   * (ou com renderização por software) o jogo começa na hora certa mesmo assim.
   */
  private atualizarIntro() {
    if (!this.introAtiva) return;
    const p = Math.min(1, (performance.now() - this.introInicio) / (this.introDuracao * 1000));
    const suave = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // power2.inOut
    const forte = 1 - Math.pow(1 - p, 3); // power3.out

    this.encenarPolicial(p, (performance.now() - this.introInicio) / 1000);

    // a câmera orbita o ponto médio entre o policial e o carro enquanto ele
    // caminha, e vai fechando no carro conforme ele entra — assim os dois ficam
    // no quadro em vez de a câmera olhar para o vazio
    const foco = this.policial && this.policial.raiz.visible ? this.policial.raiz.position : null;
    const fecha = Math.min(1, Math.max(0, (p - 0.62) / 0.38));
    const cx = foco ? (foco.x + this.pos.x) / 2 + (this.pos.x - (foco.x + this.pos.x) / 2) * fecha : this.pos.x;
    const cz = foco ? (foco.z + this.pos.y) / 2 + (this.pos.y - (foco.z + this.pos.y) / 2) * fecha : this.pos.y;

    const ang = Math.PI * 0.8 * (1 - suave);
    const raio = 34 + (44 - 34) * forte;
    const alt = 11 + (16 - 11) * suave;
    const fov = 60 + (58 - 60) * suave;

    this.camera.position.set(cx + Math.sin(ang) * raio, alt, cz + Math.cos(ang) * raio);
    this.camera.lookAt(cx, 3.4 + 1.1 * suave, cz);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();

    if (p >= 1) {
      this.introAtiva = false;
      this.camaraLivre = false;
      this.iniciado = true;
      this.inicioReal = performance.now();
      this.camPos.copy(this.camera.position);
    }
  }

  /* ---------------------- entrada ---------------------- */
  private aoPressionar = (e: KeyboardEvent) => {
    // qualquer tecla corre o resto da abertura para quem já viu a cena
    if (this.introAtiva) this.introInicio = Math.min(this.introInicio, performance.now() - this.introDuracao * 900);
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (k === 'p') this.alternarPausa();
    if (k === 'l') this.jogador.sinalizacao = !this.jogador.sinalizacao;
    if (k === 'c') this.modoCamera = (this.modoCamera + 1) % 3;
    this.teclas.add(k);
  };
  private aoSoltar = (e: KeyboardEvent) => this.teclas.delete(e.key.toLowerCase());

  /**
   * Pausa: o mundo congela mas a cena continua sendo desenhada, então o
   * cartão de pausa aparece por cima do jogo parado, não de uma tela preta.
   * As teclas seguradas são soltas para o carro não sair andando na volta.
   */
  alternarPausa(v = !this.pausado) {
    if (v === this.pausado) return this.pausado;
    this.pausado = v;
    if (v) {
      this.teclas.clear();
      this.pausaInicio = performance.now();
    } else {
      // devolve ao relógio da missão exatamente o tempo parado. Compensar
      // quadro a quadro parecia funcionar, mas o delta é limitado a 55 ms:
      // abaixo de ~18 fps o relógio saltava para a frente ao despausar.
      this.inicioReal += performance.now() - this.pausaInicio;
    }
    return this.pausado;
  }
  private lendo(...nomes: string[]) {
    return nomes.some((n) => this.teclas.has(n));
  }

  /* ---------------------- laço ---------------------- */
  private loop = () => {
    if (this.morto) return;
    this.raf = requestAnimationFrame(this.loop);
    const bruto = Math.min(0.055, this.clock.getDelta());
    const dt = bruto * this.lentidao;
    const t = this.clock.elapsedTime;

    this.cidade.atualizar(t, this.vTmp.set(this.pos.x, 0, this.pos.y));
    if (this.gotas && this.matGotas) {
      this.matGotas.uniforms.uTempo.value = t;
      this.gotas.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
    this.atualizarIntro();

    if (this.pausado) {
      // o relógio da missão fica parado; a cena segue sendo desenhada, então o
      // cartão de pausa aparece sobre o jogo congelado, não sobre tela preta
      this.composer.render();
      if (this.iniciado && !this.concluida) this.verificar(0);
      return;
    }

    if (this.iniciado && !this.concluida) {
      this.tempo = (performance.now() - this.inicioReal) / 1000;
      this.moverJogador(dt);
      this.moverAlvo(dt);
    }
    this.moverTrafego(dt);
    this.fumegarDano(t);
    // fumaça sobe e se abre; faísca cai e some depressa
    this.fumaca.atualizar(bruto, 1.4, 1.1, 2.2);
    this.faiscas.atualizar(bruto, -52, 1.6, 0.62);
    this.jogador.atualizar(bruto, this.vel, this.entradaAcel, this.entradaDir);
    this.alvo.atualizar(bruto, 110, 0.4, 0);

    if (!this.camaraLivre) this.seguirComCamera(bruto);
    this.acompanharSombra();

    if (this.iniciado && !this.concluida) this.verificar(dt);

    this.composer.render();
    this.ajustarQualidade();
  };

  /**
   * Mede o quadro real (sem o clamp do delta) e desliga o que for mais caro
   * quando a máquina não acompanha: primeiro o bloom e a resolução, depois a
   * chuva e as sombras. Só desce de degrau, nunca sobe — evita ficar oscilando.
   */
  private ajustarQualidade() {
    const agora = performance.now();
    if (this.quadroAnterior) this.quadroAcc += (agora - this.quadroAnterior) / 1000;
    this.quadroAnterior = agora;
    this.quadros++;
    if (this.quadroAcc < 4) return;

    const fps = this.quadros / this.quadroAcc;
    this.quadroAcc = 0;
    this.quadros = 0;

    if (fps < 30 && this.qualidade === 'alta') {
      this.qualidade = 'media';
      this.bloom.enabled = false;
      this.renderer.setPixelRatio(1);
    } else if (fps < 20 && this.qualidade === 'media') {
      this.qualidade = 'baixa';
      if (this.gotas) this.gotas.visible = false;
      this.renderer.shadowMap.enabled = false;
    }
  }

  private moverJogador(dt: number) {
    const e = this.entradaExterna;
    const acelerar = this.lendo('w', 'arrowup') || e.acelerar;
    const frear = this.lendo('s', 'arrowdown') || e.frear;
    const esq = this.lendo('a', 'arrowleft') || e.esquerda;
    const dirTecla = this.lendo('d', 'arrowright') || e.direita;
    this.freioMao = this.lendo(' ') || e.freioMao;

    // entradas suavizadas: nada de resposta instantânea
    const alvoAcel = acelerar ? 1 : frear || this.freioMao ? -1 : 0;
    this.entradaAcel += (alvoAcel - this.entradaAcel) * Math.min(1, dt * 8);
    const alvoDir = (esq ? 1 : 0) + (dirTecla ? -1 : 0);
    // soltar a direção volta ao centro mais rápido do que virar: ajuda a
    // corrigir a trajetória sem ficar serpenteando
    const voltando = Math.abs(alvoDir) < Math.abs(this.entradaDir);
    this.entradaDir += (alvoDir - this.entradaDir) * Math.min(1, dt * (voltando ? 16 : 11));

    // turbo: gasta depressa, recarrega devagar, e só entra andando para a frente
    const pedindoTurbo = (this.lendo('shift') || e.turbo) && this.vel > 6 && this.turbo > 0.02;
    this.turboAtivo = pedindoTurbo;
    this.turbo = Math.max(0, Math.min(1, this.turbo + (pedindoTurbo ? -0.42 : 0.14) * dt));
    const impulso = this.turboAtivo ? 1.75 : 1;
    const tetoAtual = this.VEL_MAX * (this.turboAtivo ? 1.32 : 1);

    // freio de mão: reduz rápido e deixa a frente mais solta para manobrar
    if (this.freioMao) this.vel -= Math.sign(this.vel) * this.FREIO * 0.5 * dt;
    else if (acelerar) this.vel += this.ACEL * impulso * dt;
    else if (frear) this.vel -= this.FREIO * dt;
    else this.vel -= Math.sign(this.vel) * this.ATRITO * dt;

    this.vel = Math.max(this.VEL_RE, Math.min(tetoAtual, this.vel));
    if (Math.abs(this.vel) < 0.5 && !acelerar && !frear) this.vel = 0;

    // esterço perde eficiência em alta velocidade (sensação de peso)
    const norm = Math.abs(this.vel) / this.VEL_MAX;
    const eficiencia = Math.min(1, Math.abs(this.vel) / 14) * (1 - norm * 0.14) * (this.freioMao ? 1.5 : 1);
    this.dir += this.entradaDir * this.GIRO * dt * eficiencia * Math.sign(this.vel || 1);

    // a direção do movimento persegue o nariz do carro; quanto menor a
    // aderência, mais ela demora — é isso que dá a sensação de escorregar
    // sem freio de mão o carro praticamente não escorrega; com ele, desliza
    const aderencia = this.freioMao ? 2.1 : this.chuva ? 7.5 : 12;
    let atraso = this.dir - this.dirVel;
    while (atraso > Math.PI) atraso -= Math.PI * 2;
    while (atraso < -Math.PI) atraso += Math.PI * 2;
    this.dirVel += atraso * Math.min(1, dt * aderencia);

    if (this.turboAtivo) this.jorrarEscape();
    this.derrapando = Math.abs(this.vel) > 24 && Math.abs(atraso) > 0.1;
    if (this.derrapando) this.soltarMarca(this.clock.elapsedTime);
    this.atualizarCambio();

    const nx = this.pos.x - Math.sin(this.dirVel) * this.vel * dt;
    const nz = this.pos.y - Math.cos(this.dirVel) * this.vel * dt;

    let px = nx;
    let pz = nz;
    for (const c of this.colisoresProximos(nx, nz)) {
      if (Math.abs(nx - c.x) < c.hx && Math.abs(nz - c.z) < c.hz) {
        const invadeX = c.hx - Math.abs(nx - c.x);
        const invadeZ = c.hz - Math.abs(nz - c.z);
        if (invadeX < invadeZ) px = c.x + Math.sign(nx - c.x || 1) * c.hx;
        else pz = c.z + Math.sign(nz - c.z || 1) * c.hz;
        const forte = Math.abs(this.vel) > 52;
        this.tremor = Math.min(1.4, this.tremor + (forte ? 1.1 : 0.35));
        this.vel *= forte ? 0.28 : 0.62;

        const agora = performance.now();
        if (forte && !this.falhou && agora > this.imunidadeAte) {
          // um curto período de imunidade evita perder tudo raspando a mesma parede
          this.imunidadeAte = agora + 1400;
          this.vidas = Math.max(0, this.vidas - 1);
          this.colisaoToken = Math.random();
          this.onColisao?.(this.vidas);
          this.baterCamera();
          this.jorrarFaiscas(px, pz);
          if (this.vidas === 0) {
            this.falhou = true;
            this.onFalhar?.();
          }
        }
      }
    }

    this.pos.set(
      Math.max(-WORLD + 24, Math.min(WORLD - 24, px)),
      Math.max(-WORLD + 24, Math.min(WORLD - 24, pz)),
    );
    this.jogador.raiz.position.set(this.pos.x, 0, this.pos.y);
    this.jogador.raiz.rotation.y = this.dir;
  }

  /** Pontos do perímetro fictício e o veículo parado da aproximação. */
  private montarObjetivos(inicio: Vec2) {
    if (this.modo === 'cerco') {
      const anelGeo = new THREE.CylinderGeometry(16, 16, 26, 24, 1, true);
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2 + 0.6;
        const raio = 300 + i * 90;
        const pos: Vec2 = {
          x: Math.max(-860, Math.min(860, inicio.x + Math.cos(ang) * raio)),
          z: Math.max(-860, Math.min(860, inicio.z + Math.sin(ang) * raio)),
        };
        const mat = new THREE.MeshBasicMaterial({
          color: 0x2ea6ff,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const anel = new THREE.Mesh(anelGeo, mat);
        anel.position.set(pos.x, 13, pos.z);
        this.scene.add(anel);
        this.pontos.push({ pos, feito: false, anel });
      }
    }

    if (this.modo === 'abordagem') {
      // o veículo fictício fica parado a poucas quadras do ponto inicial
      const parado: Vec2 = { x: inicio.x + 210, z: inicio.z - 170 };
      this.rotaAlvo = [parado, parado];
      this.alvo.posicionar(parado.x, parado.z);
      this.alvo.raiz.rotation.y = 0.6;
    }
  }

  /** Impacto: a câmera sacode e o FOV abre por um instante. */
  private baterCamera() {
    gsap.killTweensOf(this.camera);
    const fov0 = this.camera.fov;
    gsap.fromTo(
      this.camera,
      { fov: fov0 + 8 },
      { fov: fov0, duration: 0.7, ease: 'elastic.out(1, 0.4)', onUpdate: () => this.camera.updateProjectionMatrix() },
    );
  }

  private moverAlvo(dt: number) {
    if (this.modo !== 'interceptacao' && this.modo !== 'escolta') return;
    // o alvo corre bem abaixo do teto do jogador: alcançar tem que ser possível
    const velAlvo = this.modo === 'escolta' ? 52 : 66;
    this.progressoAlvo += (velAlvo * dt) / this.comprimentoRota;
    if (this.progressoAlvo >= 1) this.progressoAlvo = 0;
    const p = pointOnRoute(this.rotaAlvo, this.progressoAlvo);
    const p2 = pointOnRoute(this.rotaAlvo, Math.min(1, this.progressoAlvo + 0.003));
    this.alvo.raiz.position.set(p.x, 0, p.z);
    const dx = p2.x - p.x;
    const dz = p2.z - p.z;
    if (dx || dz) {
      const alvoAng = Math.atan2(-dx, -dz);
      const atual = this.alvo.raiz.rotation.y;
      let delta = alvoAng - atual;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      this.alvo.raiz.rotation.y = atual + delta * Math.min(1, dt * 6);
    }
  }

  /**
   * Trânsito. Quando a viatura chega perto com a sinalização ligada, o carro
   * civil encosta no meio-fio e reduz — é o detalhe que faz a rua parecer viva
   * em vez de um carrossel de carros indiferentes.
   */
  private moverTrafego(dt: number) {
    const sirene = this.jogador?.sinalizacao ?? false;
    for (const a of this.ambientes) {
      const p = pointOnRoute(a.rota, a.progresso);
      const p2 = pointOnRoute(a.rota, Math.min(1, a.progresso + 0.004));

      // dá passagem se a viatura estiver perto, com sinalização e vindo rápido
      const dxJ = p.x - this.pos.x;
      const dzJ = p.z - this.pos.y;
      const perto = Math.hypot(dxJ, dzJ) < 130;
      const cede = sirene && perto && Math.abs(this.vel) > 18;
      a.desvio += ((cede ? 1 : 0) - a.desvio) * Math.min(1, dt * 1.6);
      a.velocidade = a.velocidadeBase * (1 - a.desvio * 0.72);

      a.progresso += (a.velocidade * dt) / a.comprimento;
      if (a.progresso >= 1) a.progresso = 0;

      const dx = p2.x - p.x;
      const dz = p2.z - p.z;
      // encosta para a direita da própria trajetória
      const n = Math.hypot(dx, dz) || 1;
      const lx = (-dz / n) * a.desvio * 5.4;
      const lz = (dx / n) * a.desvio * 5.4;
      a.veiculo.raiz.position.set(p.x + lx, 0, p.z + lz);
      if (dx || dz) {
        const ang = Math.atan2(-dx, -dz);
        const atual = a.veiculo.raiz.rotation.y;
        let delta = ang - atual;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        a.veiculo.raiz.rotation.y = atual + delta * Math.min(1, dt * 5);
      }
      a.veiculo.atualizar(dt, a.velocidade, a.desvio > 0.05 ? -0.45 : 0.2, 0);
    }
  }

  /* ---------------------- câmera ---------------------- */
  private seguirComCamera(dt: number) {
    const norm = Math.abs(this.vel) / this.VEL_MAX;

    // distância e altura respiram com a velocidade — e mudam com o modo (tecla C)
    const perfis = [
      { d: 42, a: 15.5, dv: 16, av: 4 }, // perseguição
      { d: 13, a: 8.5, dv: 3, av: 0.6 }, // capô
      { d: 74, a: 44, dv: 22, av: 8 }, // aérea
    ];
    const perfil = perfis[this.modoCamera] ?? perfis[0];
    const distAlvo = perfil.d + norm * perfil.dv;
    const altAlvo = perfil.a + norm * perfil.av;
    this.camDist += (distAlvo - this.camDist) * Math.min(1, dt * 2.2);
    this.camAltura += (altAlvo - this.camAltura) * Math.min(1, dt * 2.2);

    // alvo com look-ahead: a câmera olha para onde o carro vai
    const frenteX = -Math.sin(this.dir);
    const frenteZ = -Math.cos(this.dir);
    const antecipa = 12 + norm * 34;
    this.camAlvo.set(
      this.pos.x + frenteX * antecipa,
      5.5,
      this.pos.y + frenteZ * antecipa,
    );

    const desejada = this.vTmp.set(
      this.pos.x - frenteX * this.camDist,
      this.camAltura,
      this.pos.y - frenteZ * this.camDist,
    );

    // mola: quanto mais rápido, mais firme; em baixa, mais preguiçosa
    const rigidez = 2.6 + norm * 3.4;
    this.camPos.lerp(desejada, Math.min(1, dt * rigidez));

    // vibração natural, quase imperceptível, cresce com a velocidade
    this.tremor = Math.max(0, this.tremor - dt * 2.2);
    const amp = norm * 0.16 + this.tremor * 0.9;
    const t = this.clock.elapsedTime;
    this.camera.position.set(
      this.camPos.x + Math.sin(t * 21.3) * amp,
      this.camPos.y + Math.sin(t * 17.1) * amp * 0.8,
      this.camPos.z + Math.cos(t * 19.7) * amp,
    );
    this.camera.lookAt(this.camAlvo);

    // leve rolagem da câmera nas curvas
    const alvoRoll = -this.entradaDir * 0.028 * Math.min(1, Math.abs(this.vel) / 90);
    this.camera.rotation.z += (alvoRoll - this.camera.rotation.z) * Math.min(1, dt * 3);

    // FOV dinâmico: abre ao acelerar, fecha ao se aproximar do alvo
    const dObj = Math.hypot(this.objetivoAtual.x - this.pos.x, this.objetivoAtual.z - this.pos.y);
    const proximidade = 1 - Math.min(1, dObj / 260);
    const fovAlvo = 58 + norm * 13 - proximidade * 5;
    this.camera.fov += (fovAlvo - this.camera.fov) * Math.min(1, dt * 2.4);
    this.camera.updateProjectionMatrix();
  }

  /** A sombra acompanha o jogador para manter o mapa pequeno e nítido. */
  private acompanharSombra() {
    this.luar.target.position.set(this.pos.x, 0, this.pos.y);
    this.luar.position.set(this.pos.x + 150, 250, this.pos.y + 110);
    this.luar.target.updateMatrixWorld();
  }

  /* ---------------------- estado ---------------------- */
  private distanciaAoAlvo() {
    return Math.hypot(this.alvo.raiz.position.x - this.pos.x, this.alvo.raiz.position.z - this.pos.y);
  }

  private colisoresProximos(x: number, z: number) {
    const cx = Math.floor(x / CELULA);
    const cz = Math.floor(z / CELULA);
    const out: { x: number; z: number; hx: number; hz: number }[] = [];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const c = this.cidade.colisores.get(`${cx + i},${cz + j}`);
        if (c) out.push(...c);
      }
    }
    return out;
  }

  /** Objetivo atual conforme o modo: veículo fictício ou próximo ponto do perímetro. */
  private definirObjetivo() {
    if (this.modo === 'cerco') {
      const proximo = this.pontos.find((p) => !p.feito);
      if (proximo) this.objetivoAtual.set(proximo.pos.x, 6, proximo.pos.z);
      return proximo ? 'PONTO' : 'PERÍMETRO';
    }
    this.objetivoAtual.set(this.alvo.raiz.position.x, 6, this.alvo.raiz.position.z);
    return 'ALVO';
  }

  private verificar(dt: number) {
    const rotulo = this.definirObjetivo();
    const d = Math.hypot(this.objetivoAtual.x - this.pos.x, this.objetivoAtual.z - this.pos.y);

    /* ---- regras de conclusão por modo ---- */
    let pronto = false;

    if (this.modo === 'interceptacao') {
      pronto = d < 27;
    } else if (this.modo === 'abordagem') {
      // é preciso parar ao lado e manter a posição
      const perto = d < 34;
      const parado = Math.abs(this.vel) < 16;
      if (perto && parado) this.retencao = Math.min(1, this.retencao + dt / 2.6);
      else this.retencao = Math.max(0, this.retencao - dt * 0.7);
      pronto = this.retencao >= 1;
    } else if (this.modo === 'escolta') {
      // acompanhar o trajeto inteiro sem se afastar demais
      const perto = d < 110;
      this.retencao = Math.max(0, Math.min(1, this.retencao + (perto ? dt / 34 : -dt / 10)));
      pronto = this.progressoAlvo > 0.86 && perto;
    } else {
      const proximo = this.pontos.find((p) => !p.feito);
      if (proximo && d < 26) {
        proximo.feito = true;
        if (proximo.anel) {
          const mat = proximo.anel.material as THREE.MeshBasicMaterial;
          mat.color.set(0x26e08a);
          gsap.to(proximo.anel.scale, { x: 1.7, y: 1.4, z: 1.7, duration: 0.7, ease: 'power2.out' });
          gsap.to(mat, { opacity: 0, duration: 1.1, ease: 'power2.out' });
        }
      }
      pronto = this.pontos.every((p) => p.feito);
    }

    // projeta o objetivo na tela para o marcador do HUD
    this.vTmp.copy(this.objetivoAtual).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const alvoTela = {
      x: (this.vTmp.x * 0.5 + 0.5) * w,
      y: (-this.vTmp.y * 0.5 + 0.5) * h,
      visivel: this.vTmp.z < 1 && Math.abs(this.vTmp.x) < 1.1 && Math.abs(this.vTmp.y) < 1.1,
    };

    const feitos = this.pontos.filter((p) => p.feito).length;
    const progresso =
      this.modo === 'cerco'
        ? feitos / Math.max(1, this.pontos.length)
        : this.modo === 'escolta'
          ? Math.max(this.progressoAlvo, this.retencao)
          : this.modo === 'abordagem'
          ? Math.max(this.retencao, Math.min(1, 1 - d / 700))
          : Math.max(0, Math.min(1, 1 - d / 900));

    this.onEstado?.({
      distancia: d * 4, // metros simulados
      velocidade: Math.abs(this.vel),
      progresso,
      tempo: this.tempo,
      concluida: this.concluida,
      alvoTela,
      jogador: { x: this.pos.x, z: this.pos.y, dir: this.dir },
      alvoMundo: { x: this.objetivoAtual.x, z: this.objetivoAtual.z },
      retencao: this.retencao,
      pontos: this.pontos.map((p) => ({ x: p.pos.x, z: p.pos.z, feito: p.feito })),
      rotuloAlvo: rotulo,
      aceleracao: Math.min(1, Math.abs(this.vel) / this.VEL_MAX),
      marcha: this.marcha,
      giro: this.giro,
      derrapando: this.derrapando,
      turbo: this.turbo,
      turboAtivo: this.turboAtivo,
      pausado: this.pausado,
      freioMao: this.freioMao,
      sinalizacao: this.jogador.sinalizacao,
      modoCamera: this.modoCamera,
      vidas: this.vidas,
      colisaoToken: this.colisaoToken,
      falhou: this.falhou,
    });

    if (pronto && !this.concluida && !this.falhou) {
      this.concluida = true;
      this.interceptar();
      this.onConcluir?.();
    }
  }

  /* ---------------------- desfecho ---------------------- */
  /** Câmera cinematográfica de interceptação: tudo desacelera e a câmera orbita. */
  private interceptar() {
    const centro = new THREE.Vector3(
      (this.pos.x + this.objetivoAtual.x) / 2,
      4,
      (this.pos.y + this.objetivoAtual.z) / 2,
    );
    const orbita = { ang: Math.atan2(this.camera.position.x - centro.x, this.camera.position.z - centro.z), raio: 52, alt: 18 };

    gsap.to(this, { lentidao: 0.18, duration: 1.1, ease: 'power2.out' });
    gsap.to(this.bloom, { strength: 0.7, duration: 1.2, ease: 'power2.out' });

    const tl = gsap.timeline();
    tl.to(orbita, {
      ang: orbita.ang + Math.PI * 0.55,
      raio: 34,
      alt: 12,
      duration: 3.4,
      ease: 'power2.inOut',
      onUpdate: () => {
        this.camera.position.set(
          centro.x + Math.sin(orbita.ang) * orbita.raio,
          orbita.alt,
          centro.z + Math.cos(orbita.ang) * orbita.raio,
        );
        this.camera.lookAt(centro);
        this.camera.rotation.z = 0;
      },
    });
    tl.to(this.camera, { fov: 44, duration: 2.2, ease: 'power2.out', onUpdate: () => this.camera.updateProjectionMatrix() }, 0);
    this.camaraLivre = true;
  }

  /** Saída: a câmera sobe e a cidade encolhe até virar o mapa da central. */
  sairParaOMapa(duracao = 2.2) {
    this.camaraLivre = true;
    const centro = new THREE.Vector3(this.pos.x, 0, this.pos.y);
    const voo = { raio: 40, alt: 16, fov: this.camera.fov };
    const tl = gsap.timeline();
    tl.to(voo, {
      raio: 320,
      alt: 620,
      fov: 42,
      duration: duracao,
      ease: 'power3.inOut',
      onUpdate: () => {
        this.camera.position.set(centro.x, voo.alt, centro.z + voo.raio);
        this.camera.lookAt(centro);
        this.camera.fov = voo.fov;
        this.camera.updateProjectionMatrix();
      },
    });
    tl.to(this.scene.fog as THREE.Fog, { near: 40, far: 900, duration: duracao, ease: 'power2.in' }, 0);
    return tl;
  }

  private redimensionar() {
    if (!this.container || this.morto) return;
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  dispose() {
    this.morto = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    window.removeEventListener('keydown', this.aoPressionar);
    window.removeEventListener('keyup', this.aoSoltar);
    gsap.killTweensOf(this.camera);
    gsap.killTweensOf(this);
    this.jogador?.dispose();
    this.alvo?.dispose();
    this.ambientes.forEach((a) => a.veiculo.dispose());
    this.scene?.traverse((o) => {
      const m = o as THREE.Mesh;
      // o que veio dos .glb em cache é reaproveitado pela próxima missão
      if (m.geometry && !m.geometry.userData.compartilhado) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mat) ? mat : [mat]) {
        if (x && !x.userData.compartilhado) x.dispose();
      }
    });
    this.policial?.dispose();
    this.fumaca?.dispose();
    this.faiscas?.dispose();
    this.cidade?.materiais.forEach((m) => m.dispose());
    this.composer?.dispose?.();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
