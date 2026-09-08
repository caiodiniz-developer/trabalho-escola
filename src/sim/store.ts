/**
 * Motor da SIMULAÇÃO ACADÊMICA.
 *
 * Tudo aqui é um roteiro fictício rodando em memória: não há rede, não há
 * rastreamento, não há consulta a bancos de dados, não há captura de áudio.
 * O "tempo real" da central é apenas um relógio interno acelerado.
 *
 * Fluxo principal (o coração do projeto):
 *   ocorrência → localizar → acionar agente → deslocamento → chegada → resolvida
 */

import { create } from 'zustand';
import type {
  Agent,
  Communication,
  DrawerKey,
  FeedItem,
  FilterKey,
  FluxoEtapa,
  FluxoState,
  Incident,
  MissaoState,
  TimelineEvent,
  Vec2,
} from '../types';
import {
  AVISO_FICTICIO,
  CLASSIFICACOES,
  FICTIONAL_PEOPLE,
  INCIDENTE_ROTEIRO,
  INCIDENTS_SEED,
  RESUMOS,
  SIM_START,
  STATUS_COLOR,
  hhmmss,
} from '../data/incidents';
import { AGENTS_SEED, AGENT_STATUS_COLOR } from '../data/agents';
import { CHANNELS, COMMUNICATIONS_SEED, ROTULOS_COMUNICACAO } from '../data/communications';
import { TODAS_TRANSCRICOES, TRANSCRIPT_BY_ID } from '../data/transcripts';
import { MISSOES, proximoTipoMissao } from '../data/missions';
import { DISTRICTS, ESCALA_METROS_POR_UNIDADE, distanciaSimuladaKm, pointInDistrict } from '../data/locations';
import { enderecoFicticio, generateCity, mulberry32, pointOnRoute, routeBetween, routeLength } from './city';
import type { CityData } from './city';
import { audio } from '../audio/engine';

export const CITY: CityData = generateCity(20260808);

const rng = mulberry32(97531);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

/* Suaviza o deslocamento: sai devagar, acelera, desacelera ao chegar. */
const suavizar = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 0.5 - Math.cos(Math.PI * p) / 2);

/** Converte o comprimento de um trajeto fictício em "km simulados". */
const rotaEmKm = (pts: Vec2[]) => (routeLength(pts) * ESCALA_METROS_POR_UNIDADE) / 1000;

/** Recurso reservado para a interação principal do trabalho. */
const AGENTE_RESERVADO = 'A-07';

/* ---------------- roteiro de abertura (NX-0472) ---------------- */
export const ROTEIRO = {
  comunicacao: 78188, // 21:43:08
  classificado: 78199, // 21:43:19
  ocorrencia: 78202, // 21:43:22
  localizacao: 78211, // 21:43:31
};

/** Duração simulada padrão de um deslocamento fictício. */
export const DURACAO_DESLOCAMENTO = 70;

export type DispatchPhase =
  | 'idle'
  | 'buscando'
  | 'analisando'
  | 'selecionado'
  | 'confirmado'
  | 'deslocamento'
  | 'no_local'
  | 'resolvido';

export interface AlertPayload {
  incidentId: string;
  titulo: string;
  local: string;
  horario: string;
  status: string;
  prioridade: string;
}

export interface AnalysisState {
  palavrasChave: number;
  contexto: string;
  atencao: string;
  confianca: number;
  processando: boolean;
  status: string;
  termos: string[];
}

export interface RadarState {
  angle: number;
  msg: string;
  msgLevel: 'idle' | 'detect' | 'proc' | 'ok';
  lastDetect: number;
}

export interface CommPlayback {
  commId: string;
  transcriptId: string;
  canal: string;
  incidenteId?: string;
  startSim: number;
  elapsed: number;
  duracao: number;
  lineIndex: number;
  wordProgress: number;
  playing: boolean;
  spokenLines: number[];
}

export interface Layers {
  ocorrencias: boolean;
  agentes: boolean;
  comunicacoes: boolean;
  pois: boolean;
  predios: boolean;
  malha: boolean;
}

export interface DispatchState {
  phase: DispatchPhase;
  incidentId: string | null;
  agentId: string | null;
  candidatos: string[];
  auto: boolean;
  distanciaInicial: number;
}

/** Etapas do processamento fictício exibido antes da classificação. */
export const ETAPAS_ANALISE = [
  'PROCESSANDO ÁUDIO...',
  'ANALISANDO TRANSCRIÇÃO...',
  'CRUZANDO DADOS DA SIMULAÇÃO...',
  'CLASSIFICANDO OCORRÊNCIA...',
];

export const LOG_ACIONAMENTO = [
  'ESTABELECENDO COMUNICAÇÃO...',
  'RECURSO {A} NOTIFICADO',
  'DESLOCAMENTO SIMULADO AUTORIZADO',
  'STATUS: A CAMINHO',
];

const FLUXO_INICIAL: FluxoState = {
  incidentId: null,
  etapa: 'inativo',
  etapaAnalise: 0,
  progressoAnalise: 0,
  logAcionamento: [],
  encerrada: false,
  minijogoAtual: 0,
  minijogosOk: [false, false, false],
};

const MISSAO_INICIAL: MissaoState = {
  ativa: false,
  fase: 'intro',
  incidentId: null,
  tipo: 'interceptacao',
  tempo: 0,
  distancia: 0,
  velocidade: 0,
  progresso: 0,
};

export type Turno = 'noite' | 'manha';

export interface EventoSessao {
  t: number;
  texto: string;
  tipo: 'ocorrencia' | 'acionamento' | 'chegada' | 'resolvida' | 'missao';
  incidentId?: string;
}

export interface QuadroReplay {
  t: number;
  agentes: { id: string; x: number; z: number; cor: string }[];
  ocorrencias: { id: string; x: number; z: number; cor: string }[];
}

export interface SimState {
  phase: 'boot' | 'live';
  simTime: number;
  speed: number;
  running: boolean;

  incidents: Incident[];
  agents: Agent[];
  comms: Communication[];
  feed: FeedItem[];

  stats: {
    ocorrenciasHoje: number;
    emAnalise: number;
    atendimentos: number;
    encerradas: number;
    recursosDisponiveis: number;
    comunicacoes: number;
  };

  selectedId: string | null;
  hoverId: string | null;
  filter: FilterKey;
  layers: Layers;
  drawer: DrawerKey;
  mapaExpandido: boolean;

  sound: boolean;
  volume: number;

  alert: AlertPayload | null;
  playback: CommPlayback | null;
  analysis: AnalysisState;
  dispatch: DispatchState;
  fluxo: FluxoState;
  missao: MissaoState;
  demo: boolean;
  turno: Turno;
  chuva: boolean;
  relatorioAberto: boolean;
  ajudaAberta: boolean;
  pessoaAberta: string | null;
  linhaTempoAberta: boolean;
  conflito: { principal: string; concorrente: string } | null;
  sessao: EventoSessao[];
  replay: QuadroReplay[];
  recordes: Record<string, number | null>;
  radar: RadarState;
  intelStep: number;
  intelPulse: number;

  cameraRequest: { pos: Vec2; zoom: number; token: number; seguir?: string | null } | null;
  flashToken: number;
  pulseRequest: { pos: Vec2; cor: string; escala: number; token: number } | null;
  toast: { texto: string; nivel: 'info' | 'ok' | 'alerta'; token: number } | null;

  /* ações */
  init: () => void;
  tick: (dtReal: number) => void;
  setSpeed: (s: number) => void;
  select: (id: string | null, opts?: { fly?: boolean }) => void;
  setHover: (id: string | null) => void;
  setFilter: (f: FilterKey) => void;
  toggleLayer: (k: keyof Layers) => void;
  setDrawer: (d: DrawerKey) => void;
  setMapaExpandido: (v: boolean) => void;
  toggleSound: () => void;
  setVolume: (v: number) => void;
  dismissAlert: () => void;

  acionarAgente: (incidentId: string) => void;
  confirmarAcionamento: () => void;
  cancelarAcionamento: () => void;
  setAcionamentoAuto: (v: boolean) => void;

  /* narrativa em etapas */
  irParaEtapa: (e: FluxoEtapa) => void;
  ouvirComunicacao: () => void;
  /** interno — conduz as quatro barras de processamento fictício */
  _rodarAnalise: () => void;
  /** corta a chamada e a análise e cai direto na verificação */
  pularParaVerificacao: () => void;
  /** conclui uma das três verificações exigidas antes do acionamento */
  concluirMinijogo: (indice: number) => void;
  encerrarAnalise: () => void;
  iniciarMissao: () => void;
  atualizarMissao: (p: Partial<MissaoState>) => void;
  concluirMissao: (sucesso: boolean) => void;
  encerrarMissao: () => void;
  setDemo: (v: boolean) => void;
  setTurno: (t: Turno) => void;
  toggleChuva: () => void;
  setRelatorio: (v: boolean) => void;
  setAjuda: (v: boolean) => void;
  setPessoa: (id: string | null) => void;
  setLinhaTempo: (v: boolean) => void;
  resolverConflito: (escolhido: string | null) => void;
  registrarRecorde: (tipo: string, segundos: number) => void;
  iniciarDemonstracao: () => void;

  playComm: (commId: string) => void;
  stopComm: () => void;
  flyTo: (pos: Vec2, zoom?: number, seguir?: string | null) => void;
  pulse: (pos: Vec2, cor?: string, escala?: number) => void;
  pushFeed: (texto: string, nivel?: FeedItem['nivel']) => void;
  showToast: (texto: string, nivel?: 'info' | 'ok' | 'alerta') => void;
}

const CHAVE_RECORDES = 'nexus.recordes.v1';

function carregarRecordes(): Record<string, number | null> {
  const vazio = { interceptacao: null, abordagem: null, cerco: null, escolta: null };
  try {
    const bruto = localStorage.getItem(CHAVE_RECORDES);
    return bruto ? { ...vazio, ...JSON.parse(bruto) } : vazio;
  } catch {
    return vazio;
  }
}

/** Marcos da sessão — alimentam a linha do tempo e o relatório final. */
function registrarSessao(
  lista: EventoSessao[],
  ev: EventoSessao,
): EventoSessao[] {
  return [...lista, ev].slice(-120);
}

let feedSeq = 0;
let commSeq = 1046;
let incSeq = 476;

/** Uma nova ocorrência simulada a cada 10 s enquanto não houver missão em curso. */
const INTERVALO_OCORRENCIA = 10000;
let proximaOcorrencia = 0;
let ultimoReplay = 0;

/* Agenda de tempos da narrativa — cancelável ao trocar de ocorrência. */
let timers: number[] = [];
const agendar = (fn: () => void, ms: number) => {
  timers.push(window.setTimeout(fn, ms));
};
const limparAgenda = () => {
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
};
/**
 * A parte interessante do trabalho são os minijogos, então a narrativa corre
 * num ritmo mais apertado: todas as pausas passam por aqui.
 */
const RITMO = 0.5;
const tempo = (ms: number) => Math.round(ms * (useSim.getState().demo ? RITMO * 0.6 : RITMO));

/** Velocidade do relógio da transcrição — a chamada não pode arrastar. */
const VELOCIDADE_CHAMADA = 2.2;

const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

type Stats = SimState['stats'];

function computeStats(incidents: Incident[], agents: Agent[], comms: Communication[], anterior?: Stats): Stats {
  const novo: Stats = {
    ocorrenciasHoje: 22 + incidents.length,
    emAnalise: incidents.filter((i) => i.status === 'analise' || i.status === 'nova').length,
    atendimentos: incidents.filter((i) => i.status === 'acionado' || i.status === 'deslocamento' || i.status === 'no_local').length,
    encerradas: 8 + incidents.filter((i) => i.status === 'resolvida').length,
    recursosDisponiveis: agents.filter((a) => a.status === 'disponivel').length,
    comunicacoes: 37 + comms.length,
  };
  if (anterior && (Object.keys(novo) as (keyof Stats)[]).every((k) => novo[k] === anterior[k])) return anterior;
  return novo;
}

const feitos = new Set<string>();

const DISPATCH_IDLE: DispatchState = {
  phase: 'idle',
  incidentId: null,
  agentId: null,
  candidatos: [],
  auto: false,
  distanciaInicial: 0,
};

export const useSim = create<SimState>((set, get) => ({
  phase: 'boot',
  simTime: SIM_START,
  speed: 2,
  running: false,

  incidents: clone(INCIDENTS_SEED),
  agents: clone(AGENTS_SEED),
  comms: clone(COMMUNICATIONS_SEED),
  feed: [],

  stats: computeStats(INCIDENTS_SEED, AGENTS_SEED, COMMUNICATIONS_SEED),

  selectedId: null,
  hoverId: null,
  filter: 'todas',
  layers: { ocorrencias: true, agentes: true, comunicacoes: false, pois: true, predios: true, malha: true },
  drawer: null,
  mapaExpandido: false,

  sound: false,
  volume: 0.7,

  alert: null,
  playback: null,
  analysis: {
    palavrasChave: 0,
    contexto: 'AGUARDANDO ENTRADA',
    atencao: '—',
    confianca: 0,
    processando: false,
    status: 'MÓDULO DE ANÁLISE EM ESPERA',
    termos: [],
  },
  dispatch: { ...DISPATCH_IDLE },
  fluxo: { ...FLUXO_INICIAL },
  missao: { ...MISSAO_INICIAL },
  demo: false,
  turno: 'noite',
  chuva: false,
  relatorioAberto: false,
  ajudaAberta: false,
  pessoaAberta: null,
  linhaTempoAberta: false,
  conflito: null,
  sessao: [],
  replay: [],
  recordes: carregarRecordes(),
  radar: { angle: 0, msg: 'VARREDURA SIMULADA ATIVA', msgLevel: 'idle', lastDetect: 0 },
  intelStep: -1,
  intelPulse: 0,

  cameraRequest: null,
  flashToken: 0,
  pulseRequest: null,
  toast: null,

  /* --------------------------------------------------------------- */
  init: () => {
    if (get().feed.length) return;
    const base: FeedItem[] = [
      { id: 'f0', t: SIM_START - 92, texto: 'NÚCLEO DE SIMULAÇÃO INICIADO', nivel: 'info' },
      { id: 'f1', t: SIM_START - 74, texto: 'MALHA FICTÍCIA DE NOVA AURORA CARREGADA', nivel: 'info' },
      { id: 'f2', t: SIM_START - 58, texto: 'OCORRÊNCIA NX-0475 EM ANÁLISE — NOVA ESPERANÇA', nivel: 'alerta' },
      { id: 'f3', t: SIM_START - 41, texto: '10 RECURSOS FICTÍCIOS SINCRONIZADOS', nivel: 'ok' },
      { id: 'f4', t: SIM_START - 22, texto: 'CANAIS SIMULADOS 02/04/07/09/11/13 ONLINE', nivel: 'comm' },
      { id: 'f5', t: SIM_START - 8, texto: 'CENTRAL PRONTA — MODO SIMULAÇÃO ACADÊMICA', nivel: 'ok' },
    ];
    set({ feed: base, running: true });
  },

  setSpeed: (speed) => set({ speed }),

  pushFeed: (texto, nivel = 'info') => {
    const { feed, simTime } = get();
    set({ feed: [{ id: `f${++feedSeq}`, t: simTime, texto, nivel }, ...feed].slice(0, 50) });
  },

  showToast: (texto, nivel = 'info') => set({ toast: { texto, nivel, token: Math.random() } }),

  flyTo: (pos, zoom = 0.42, seguir = null) => set({ cameraRequest: { pos, zoom, token: Math.random(), seguir } }),

  pulse: (pos, cor = '#ff2d3f', escala = 1) => set({ pulseRequest: { pos, cor, escala, token: Math.random() } }),

  select: (id, opts) => {
    const st = get();
    if (id === null) {
      limparAgenda();
      set({
        selectedId: null,
        dispatch: { ...DISPATCH_IDLE, auto: st.dispatch.auto },
        fluxo: { ...FLUXO_INICIAL },
        drawer: null,
      });
      return;
    }
    if (st.missao.ativa) return;

    const inc = st.incidents.find((i) => i.id === id);
    if (!inc) return;

    const mesmo = st.fluxo.incidentId === id && st.fluxo.etapa !== 'inativo';
    if (!mesmo) limparAgenda();

    /* a etapa de entrada depende do estágio em que a ocorrência já está */
    const etapaInicial: FluxoEtapa = mesmo
      ? st.fluxo.etapa
      : inc.status === 'resolvida'
        ? 'concluida'
        : inc.status === 'no_local'
          ? 'no_local'
          : inc.status === 'deslocamento' || inc.status === 'acionado'
            ? 'acompanhamento'
            : 'analisando_ocorrencia';

    set({
      selectedId: id,
      drawer: null,
      dispatch:
        st.dispatch.incidentId === id ? st.dispatch : { ...DISPATCH_IDLE, auto: st.dispatch.auto, incidentId: id },
      fluxo: mesmo ? st.fluxo : { ...FLUXO_INICIAL, incidentId: id, etapa: etapaInicial },
    });

    if (opts?.fly !== false) {
      st.flyTo(inc.pos, 0.3, inc.agenteId && inc.status === 'deslocamento' ? inc.agenteId : null);
      st.pulse(inc.pos, '#ff2d3f', 1.3);
    }
    if (st.sound) audio.uiOpen();

    /* CENA 1 → CENA 2: "ANALISANDO OCORRÊNCIA..." e o painel de comunicação entra */
    if (!mesmo && etapaInicial === 'analisando_ocorrencia') {
      agendar(() => {
        const s = get();
        if (s.fluxo.incidentId !== id) return;
        s.irParaEtapa('comunicacao');
        if (s.demo) agendar(() => get().ouvirComunicacao(), tempo(1100));
      }, tempo(1900));
    }
  },

  irParaEtapa: (etapa) => {
    const st = get();
    const id = st.fluxo.incidentId;
    set({ fluxo: { ...st.fluxo, etapa } });
    if (st.sound && etapa !== 'transcricao') audio.uiTick();

    /* no modo demonstração a narrativa segue sozinha, sem travar a apresentação */
    if (!st.demo || !id) return;
    if (etapa === 'verificacao') {
      [0, 1, 2].forEach((i) =>
        agendar(() => {
          const s = get();
          if (s.fluxo.incidentId === id && s.fluxo.etapa === 'verificacao') s.concluirMinijogo(i);
        }, 1100 + i * 900),
      );
    }
    if (etapa === 'decisao') {
      agendar(() => {
        const s = get();
        if (s.fluxo.incidentId === id && s.fluxo.etapa === 'decisao') s.acionarAgente(id);
      }, 2600);
    }
    if (etapa === 'missao_disponivel') {
      agendar(() => {
        const s = get();
        if (s.fluxo.incidentId === id && s.fluxo.etapa === 'missao_disponivel') s.iniciarMissao();
      }, 3200);
    }
  },

  /* CENA 3/4 — áudio simulado + transcrição sincronizada */
  ouvirComunicacao: () => {
    const st = get();
    const inc = st.incidents.find((i) => i.id === st.fluxo.incidentId);
    if (!inc) return;
    const comm = st.comms.find((c) => c.incidenteId === inc.id) ?? st.comms.find((c) => c.canalId === inc.canalId);
    if (!comm) return;

    audio.rate = st.demo ? 1.6 : 1.32;
    st.playComm(comm.id);
    set({ fluxo: { ...st.fluxo, etapa: 'transcricao' } });
    st.pushFeed(`REPRODUZINDO COMUNICAÇÃO SIMULADA — ${inc.id}`, 'comm');
  },

  /* CENA 6 — processamento fictício em quatro barras */
  _rodarAnalise: () => {
    const st = get();
    if (st.fluxo.etapa !== 'processando') return;
    let etapaAnalise = 0;
    const passo = () => {
      const s = get();
      if (s.fluxo.etapa !== 'processando') return;
      set({ fluxo: { ...s.fluxo, etapaAnalise, progressoAnalise: 0 } });
      const dur = tempo(760);
      const t0 = performance.now();
      const anima = () => {
        const s2 = get();
        if (s2.fluxo.etapa !== 'processando') return;
        const p = Math.min(100, ((performance.now() - t0) / dur) * 100);
        set({ fluxo: { ...s2.fluxo, progressoAnalise: p } });
        if (p < 100) requestAnimationFrame(anima);
        else {
          if (get().sound) audio.uiTick();
          etapaAnalise++;
          if (etapaAnalise < ETAPAS_ANALISE.length) passo();
          else {
            agendar(() => {
              const s3 = get();
              if (s3.fluxo.etapa !== 'processando') return;
              s3.irParaEtapa('resultado');
              if (s3.sound) audio.detect();
              agendar(() => {
                const s4 = get();
                if (s4.fluxo.etapa === 'resultado') s4.irParaEtapa('verificacao');
              }, tempo(3200));
            }, tempo(400));
          }
        }
      };
      requestAnimationFrame(anima);
    };
    passo();
  },

  pularParaVerificacao: () => {
    const st = get();
    const inc = st.incidents.find((i) => i.id === st.fluxo.incidentId);
    if (!inc) return;
    const etapa = st.fluxo.etapa;
    if (etapa !== 'comunicacao' && etapa !== 'transcricao' && etapa !== 'processando' && etapa !== 'resultado') return;

    limparAgenda();
    st.stopComm();

    // a análise fica com o resultado final que a chamada teria produzido
    const tr = st.playback ? TRANSCRIPT_BY_ID[st.playback.transcriptId] : null;
    const termos: string[] = [];
    if (tr) for (const l of tr.linhas) for (const d of l.destaque ?? []) if (!termos.includes(d)) termos.push(d);

    set({
      analysis: {
        palavrasChave: inc.palavrasChave ?? 62,
        confianca: inc.confianca ?? 70,
        contexto: 'POSSÍVEL OCORRÊNCIA',
        atencao: inc.nivelAtencao ?? 'ALTO',
        processando: false,
        status: 'EVENTO ENCAMINHADO PARA ANÁLISE',
        termos: termos.length ? termos : st.analysis.termos,
      },
      fluxo: { ...st.fluxo, etapa: 'verificacao', etapaAnalise: ETAPAS_ANALISE.length, progressoAnalise: 100 },
    });
    st.pushFeed('ANÁLISE ADIANTADA PELO OPERADOR', 'info');
    if (st.sound) audio.detect();
  },

  concluirMinijogo: (indice) => {
    const st = get();
    if (st.fluxo.etapa !== 'verificacao') return;
    const ok = [...st.fluxo.minijogosOk];
    ok[indice] = true;
    const restantes = ok.findIndex((v) => !v);
    set({ fluxo: { ...st.fluxo, minijogosOk: ok, minijogoAtual: restantes < 0 ? ok.length : restantes } });
    if (st.sound) audio.uiClick();

    if (restantes < 0) {
      st.pushFeed('VERIFICAÇÃO EM TRÊS ETAPAS CONCLUÍDA', 'ok');
      agendar(() => {
        const s2 = get();
        if (s2.fluxo.etapa === 'verificacao') {
          s2.irParaEtapa('decisao');
          if (s2.sound) audio.detect();
        }
      }, tempo(900));
    }
  },

  encerrarAnalise: () => {
    const st = get();
    limparAgenda();
    set({ fluxo: { ...FLUXO_INICIAL, incidentId: st.fluxo.incidentId, etapa: 'decisao', encerrada: true } });
    st.showToast('ANÁLISE SIMULADA ENCERRADA', 'info');
    if (st.sound) audio.uiClose();
    set({ selectedId: null, fluxo: { ...FLUXO_INICIAL } });
  },

  /* CENA 13 — missão liberada */
  iniciarMissao: () => {
    const st = get();
    const inc = st.incidents.find((i) => i.id === st.fluxo.incidentId);
    if (!inc) return;
    limparAgenda();
    set({
      missao: { ...MISSAO_INICIAL, ativa: true, fase: 'intro', incidentId: inc.id, tipo: inc.missaoTipo ?? 'interceptacao' },
      fluxo: { ...st.fluxo, etapa: 'missao' },
      drawer: null,
      mapaExpandido: false,
    });
    const def = MISSOES[inc.missaoTipo ?? 'interceptacao'];
    st.pushFeed(`MISSÃO ${def.numero} · ${def.nome} INICIADA — ${inc.id}`, 'alerta');
    if (st.sound) {
      audio.missaoInicio();
      window.setTimeout(() => audio.narrar(def.narracaoInicio, { comBip: false }), 900);
    }
  },

  atualizarMissao: (p) => set({ missao: { ...get().missao, ...p } }),

  /** Marca o desfecho da missão. Quem fecha é o botão "RETORNAR AO CENTRO". */
  concluirMissao: (sucesso) => {
    const st = get();
    if (st.missao.fase === 'concluida' || st.missao.fase === 'abortada') return;
    set({ missao: { ...st.missao, fase: sucesso ? 'concluida' : 'abortada' } });
    if (st.sound) {
      if (sucesso) {
        audio.missaoFim();
        window.setTimeout(() => audio.narrar(MISSOES[st.missao.tipo].narracaoFim, { comBip: false }), 1200);
      } else audio.uiClose();
    }
  },

  /** Fecha a missão e devolve o usuário à central. */
  encerrarMissao: () => {
    const inicial = get();
    const sucesso = inicial.missao.fase === 'concluida';
    const incId = inicial.missao.incidentId;
    {
      const s = get();
      const inc = s.incidents.find((i) => i.id === incId);
      set({
        missao: { ...MISSAO_INICIAL },
        fluxo: { ...s.fluxo, etapa: sucesso ? 'concluida' : 'no_local' },
      });
      if (sucesso && inc && inc.status !== 'resolvida') {
        feitos.add(`resolvida-${inc.id}`);
        set({
          incidents: s.incidents.map((i) =>
            i.id === inc.id
              ? {
                  ...i,
                  status: 'resolvida' as const,
                  resolvidaEm: s.simTime,
                  timeline: [
                    ...i.timeline,
                    { t: s.simTime - 6, titulo: 'Missão simulada concluída', tipo: 'status' as const },
                    { t: s.simTime, titulo: 'Ocorrência resolvida na simulação', tipo: 'status' as const },
                  ],
                }
              : i,
          ),
        });
        s.pushFeed(`${inc.id} RESOLVIDA — MISSÃO SIMULADA CONCLUÍDA`, 'ok');
        set({ sessao: registrarSessao(get().sessao, { t: s.simTime, texto: `Missão concluída — ${inc.id}`, tipo: 'missao', incidentId: inc.id }) });
        s.pulse(inc.pos, '#26e08a', 2.8);
        s.flyTo(inc.pos, 0.34);
        // recurso volta à base fictícia
        if (inc.agenteId) {
          set({
            agents: get().agents.map((a) =>
              a.id === inc.agenteId
                ? { ...a, status: 'retornando' as const, rota: routeBetween(CITY, a.pos, a.base), progressoRota: 0, duracaoRota: 220 }
                : a,
            ),
          });
        }
      }
    }
  },

  setTurno: (t) => {
    set({ turno: t });
    get().showToast(t === 'manha' ? 'TURNO DA MANHÃ' : 'TURNO DA NOITE', 'info');
    if (get().sound) audio.uiClick();
  },

  toggleChuva: () => {
    const v = !get().chuva;
    set({ chuva: v });
    get().showToast(v ? 'CHUVA SIMULADA ATIVA' : 'CÉU LIMPO', 'info');
    if (get().sound) audio.uiTick();
  },

  setRelatorio: (v) => {
    set({ relatorioAberto: v, ajudaAberta: false });
    if (get().sound) if (v) audio.uiOpen();
    else audio.uiClose();
  },
  setAjuda: (v) => {
    set({ ajudaAberta: v, relatorioAberto: false });
    if (get().sound) if (v) audio.uiOpen();
    else audio.uiClose();
  },
  setPessoa: (id) => {
    set({ pessoaAberta: id });
    if (get().sound) if (id) audio.uiOpen();
    else audio.uiClose();
  },
  setLinhaTempo: (v) => {
    set({ linhaTempoAberta: v });
    if (get().sound) audio.uiTick();
  },

  /** Duas ocorrências disputam o mesmo recurso: quem o usuário prioriza. */
  resolverConflito: (escolhido) => {
    const st = get();
    set({ conflito: null });
    if (!escolhido) return;
    const inc = st.incidents.find((i) => i.id === escolhido);
    if (!inc) return;
    st.pushFeed(`PRIORIDADE DEFINIDA — ${escolhido}`, 'alerta');
    st.select(escolhido);
  },

  registrarRecorde: (tipo, segundos) => {
    const atual = get().recordes[tipo];
    if (atual != null && atual <= segundos) return;
    const novos = { ...get().recordes, [tipo]: Math.round(segundos) };
    set({ recordes: novos });
    try {
      localStorage.setItem(CHAVE_RECORDES, JSON.stringify(novos));
    } catch {
      /* armazenamento indisponível: o recorde vale só para esta sessão */
    }
    get().showToast('NOVO MELHOR TEMPO', 'ok');
  },

  setDemo: (v) => {
    set({ demo: v, speed: v ? 4 : 2 });
    audio.rate = v ? 1.5 : 1.08;
  },

  /** Prepara uma ocorrência dedicada à apresentação e conduz o fluxo sozinho. */
  iniciarDemonstracao: () => {
    const st = get();
    limparAgenda();
    st.setDemo(true);
    const alvo =
      st.incidents.find((i) => i.destaque && i.status !== 'resolvida') ??
      st.incidents.find((i) => i.status === 'analise' || i.status === 'nova');
    if (!alvo) {
      st.showToast('AGUARDANDO PRÓXIMA OCORRÊNCIA SIMULADA', 'info');
      return;
    }
    set({ dispatch: { ...DISPATCH_IDLE, auto: true, incidentId: alvo.id }, alert: null });
    st.showToast('MODO DEMONSTRAÇÃO ATIVO', 'ok');
    st.select(alvo.id);
  },

  setHover: (id) => set({ hoverId: id }),
  setFilter: (f) => {
    set({ filter: f });
    if (get().sound) audio.uiTick();
  },
  toggleLayer: (k) => {
    set({ layers: { ...get().layers, [k]: !get().layers[k] } });
    if (get().sound) audio.uiTick();
  },
  setDrawer: (d) => {
    set({ drawer: d });
    if (get().sound) if (d) audio.uiOpen();
    else audio.uiClose();
  },
  setMapaExpandido: (v) => {
    set({ mapaExpandido: v, drawer: null });
    if (get().sound) if (v) audio.uiOpen();
    else audio.uiClose();
  },
  toggleSound: () => {
    const v = !get().sound;
    set({ sound: v });
    audio.setEnabled(v);
    if (v) {
      audio.setVolume(get().volume);
      audio.uiOpen();
      if (get().playback?.playing) audio.startBed();
    }
  },
  setVolume: (v) => {
    set({ volume: v });
    audio.setVolume(v);
  },
  dismissAlert: () => set({ alert: null }),

  /* --------------------------------------------------------------- */
  playComm: (commId) => {
    const st = get();
    const comm = st.comms.find((c) => c.id === commId);
    if (!comm) return;
    const tr = TRANSCRIPT_BY_ID[comm.transcricaoId];
    if (!tr) return;
    audio.chamadaEmCurso = true; // só se ouve a chamada enquanto ela roda
    audio.stopVoice();
    set({
      playback: {
        commId,
        transcriptId: tr.id,
        canal: tr.canal,
        incidenteId: comm.incidenteId,
        startSim: comm.inicioEm,
        elapsed: 0,
        duracao: comm.duracao,
        lineIndex: -1,
        wordProgress: 0,
        playing: true,
        spokenLines: [],
      },
      analysis: {
        palavrasChave: 0,
        contexto: 'PROCESSANDO ENTRADA',
        atencao: '—',
        confianca: 0,
        processando: true,
        status: 'ANALISANDO TEXTO FICTÍCIO...',
        termos: [],
      },
    });
    if (st.sound) audio.startBed();
  },

  stopComm: () => {
    audio.chamadaEmCurso = false;
    audio.stopVoice();
    audio.stopBed();
    const pb = get().playback;
    if (pb) set({ playback: { ...pb, playing: false } });
  },

  /* ---------------- ACIONAMENTO (interação principal) ---------------- */
  acionarAgente: (incidentId) => {
    const st = get();
    const inc = st.incidents.find((i) => i.id === incidentId);
    if (!inc || inc.agenteId) return;
    if (st.dispatch.phase !== 'idle' && st.dispatch.phase !== 'selecionado') return;

    set({
      dispatch: { ...DISPATCH_IDLE, auto: st.dispatch.auto, phase: 'buscando', incidentId },
      fluxo: st.fluxo.incidentId === incidentId ? { ...st.fluxo, etapa: 'recurso' } : st.fluxo,
    });
    if (st.sound) audio.uiClick();

    // 1. localizando recurso
    agendar(() => {
      const s = get();
      if (s.dispatch.incidentId !== incidentId) return;
      const proximos = [...s.agents]
        .filter((a) => a.status === 'disponivel')
        .map((a) => ({ a, km: distanciaSimuladaKm(a.pos, inc.pos) }))
        .sort((x, y) => x.km - y.km)
        .slice(0, 3);
      set({ dispatch: { ...s.dispatch, phase: 'analisando', candidatos: proximos.map((p) => p.a.id) } });
      if (s.sound) audio.radarPing();
    }, tempo(1000));

    // 2. recurso mais próximo identificado
    agendar(() => {
      const s = get();
      if (s.dispatch.incidentId !== incidentId) return;
      const disponiveis = s.agents.filter((a) => a.status === 'disponivel');
      if (!disponiveis.length) {
        s.showToast('NENHUM RECURSO FICTÍCIO DISPONÍVEL', 'alerta');
        set({ dispatch: { ...DISPATCH_IDLE, auto: s.dispatch.auto, incidentId } });
        return;
      }
      const melhor = disponiveis
        .map((a) => ({ a, km: rotaEmKm(routeBetween(CITY, a.pos, inc.pos)) }))
        .sort((x, y) => x.km - y.km)[0];
      set({
        dispatch: {
          ...s.dispatch,
          phase: 'selecionado',
          agentId: melhor.a.id,
          distanciaInicial: melhor.km,
        },
      });
      if (s.sound) audio.detect();
      if (s.dispatch.auto) agendar(() => get().confirmarAcionamento(), tempo(1400));
    }, tempo(2400));
  },

  confirmarAcionamento: () => {
    const st = get();
    const { incidentId, agentId } = st.dispatch;
    if (st.dispatch.phase !== 'selecionado' || !incidentId || !agentId) return;
    const inc = st.incidents.find((i) => i.id === incidentId);
    const agente = st.agents.find((a) => a.id === agentId);
    if (!inc || !agente) return;

    const rota = routeBetween(CITY, agente.pos, inc.pos);
    const km = rotaEmKm(rota);
    const duracao = Math.max(42, Math.min(110, routeLength(rota) * 0.07));

    set({
      dispatch: { ...st.dispatch, phase: 'confirmado' },
      agents: st.agents.map((a) =>
        a.id === agentId
          ? {
              ...a,
              status: 'deslocamento' as const,
              incidenteId: incidentId,
              rota,
              progressoRota: 0,
              duracaoRota: duracao,
              distanciaKm: km,
              ambiente: false,
            }
          : a,
      ),
      incidents: st.incidents.map((i) =>
        i.id === incidentId
          ? {
              ...i,
              status: 'acionado' as const,
              agenteId: agentId,
              timeline: [
                ...i.timeline,
                { t: st.simTime, titulo: `Recurso selecionado — Agente ${agentId}`, tipo: 'recurso' as const },
                { t: st.simTime + 2, titulo: 'Acionamento simulado realizado', tipo: 'despacho' as const },
              ],
            }
          : i,
      ),
      intelStep: 4,
      intelPulse: Math.random(),
    });
    st.pushFeed(`ACIONAMENTO SIMULADO — AGENTE ${agentId} → ${incidentId}`, 'ok');
    set({ sessao: registrarSessao(get().sessao, { t: st.simTime, texto: `Agente ${agentId} acionado — ${incidentId}`, tipo: 'acionamento', incidentId }) });
    if (st.sound) audio.dispatchConfirm();

    /* CENA 8 — log de acionamento aparece linha a linha */
    if (get().fluxo.incidentId === incidentId) {
      set({ fluxo: { ...get().fluxo, etapa: 'acionamento', logAcionamento: [] } });
      LOG_ACIONAMENTO.forEach((linha, i) => {
        agendar(() => {
          const s = get();
          if (s.fluxo.incidentId !== incidentId) return;
          set({ fluxo: { ...s.fluxo, logAcionamento: [...s.fluxo.logAcionamento, linha.replace('{A}', agentId)] } });
          if (s.sound) audio.uiTick();
        }, tempo(500 + i * 620));
      });
    }

    // fecha o modal e inicia o deslocamento
    agendar(() => {
      const s = get();
      if (s.dispatch.incidentId !== incidentId) return;
      set({
        dispatch: { ...s.dispatch, phase: 'deslocamento' },
        incidents: s.incidents.map((i) =>
          i.id === incidentId
            ? {
                ...i,
                status: 'deslocamento' as const,
                timeline: [...i.timeline, { t: s.simTime, titulo: 'Deslocamento simulado iniciado', tipo: 'status' as const }],
              }
            : i,
        ),
      });
      s.pushFeed('DESLOCAMENTO SIMULADO INICIADO', 'info');
      const ag = s.agents.find((a) => a.id === agentId);
      if (ag) s.flyTo(ag.pos, 0.46, agentId);
      /* CENA 9/10 — acompanhamento */
      agendar(() => {
        const s2 = get();
        if (s2.fluxo.incidentId === incidentId) s2.irParaEtapa('acompanhamento');
      }, tempo(2400));
    }, tempo(2600));
  },

  cancelarAcionamento: () => {
    const st = get();
    set({ dispatch: { ...DISPATCH_IDLE, auto: st.dispatch.auto, incidentId: st.selectedId } });
    if (st.sound) audio.uiClose();
  },

  setAcionamentoAuto: (v) => set({ dispatch: { ...get().dispatch, auto: v } }),

  /* --------------------------------------------------------------- */
  tick: (dtReal) => {
    const st = get();
    if (!st.running) return;

    const dtSim = dtReal * st.speed;
    const simTime = st.simTime + dtSim;

    // a voz da central fica em silêncio sempre que uma chamada estiver tocando
    audio.chamadaEmCurso = !!st.playback?.playing;

    let incidents = st.incidents;
    let agents = st.agents;
    let comms = st.comms;
    let radar = { ...st.radar, angle: (st.radar.angle + dtReal * 62) % 360 };
    let playback = st.playback;
    let intelStep = st.intelStep;
    let dispatch = st.dispatch;
    let fluxo = st.fluxo;
    const patch: Partial<SimState> = {};

    /* ---------- comunicação fictícia em reprodução ---------- */
    if (playback?.playing) {
      const tr = TRANSCRIPT_BY_ID[playback.transcriptId];
      const elapsed = playback.elapsed + dtReal * (st.demo ? VELOCIDADE_CHAMADA * 1.5 : VELOCIDADE_CHAMADA);
      let lineIndex = -1;
      for (let i = 0; i < tr.linhas.length; i++) if (elapsed >= tr.linhas[i].t) lineIndex = i;

      let wordProgress = 0;
      if (lineIndex >= 0) {
        const start = tr.linhas[lineIndex].t;
        const end = lineIndex + 1 < tr.linhas.length ? tr.linhas[lineIndex + 1].t : start + 5.2;
        wordProgress = Math.max(0, Math.min(1, (elapsed - start) / Math.max(0.8, (end - start) * 0.82)));
      }

      const spokenLines = [...playback.spokenLines];
      if (lineIndex >= 0 && !spokenLines.includes(lineIndex)) {
        spokenLines.push(lineIndex);
        if (st.sound) audio.speak(tr.linhas[lineIndex].texto);
      }

      const terminou = elapsed > (tr.linhas[tr.linhas.length - 1]?.t ?? 0) + (st.demo ? 1.6 : 2.4);
      playback = { ...playback, elapsed, lineIndex, wordProgress, spokenLines, playing: !terminou };
      if (terminou) {
        audio.chamadaEmCurso = false;
        audio.stopBed();
        audio.stopVoice();
        /* CENA 4 → CENA 5: a transcrição terminou, o processamento começa */
        if (fluxo.etapa === 'transcricao') {
          fluxo = { ...fluxo, etapa: 'processando', etapaAnalise: 0, progressoAnalise: 0 };
          agendar(() => get()._rodarAnalise(), 260);
        }
      }

      const prog = Math.min(1, elapsed / Math.max(6, (tr.linhas[tr.linhas.length - 1]?.t ?? 20) + 4));
      const inc = incidents.find((i) => i.id === playback!.incidenteId);
      const alvoPK = inc?.palavrasChave ?? 62;
      const alvoConf = inc?.confianca ?? 70;
      const termos: string[] = [];
      for (let i = 0; i <= lineIndex && i < tr.linhas.length; i++) {
        for (const d of tr.linhas[i].destaque ?? []) if (!termos.includes(d)) termos.push(d);
      }
      patch.playback = playback;
      patch.analysis = {
        palavrasChave: Math.round(alvoPK * prog),
        confianca: Math.round(alvoConf * prog),
        contexto: prog < 0.25 ? 'ANALISANDO...' : prog < 0.6 ? 'PADRÃO ATÍPICO' : 'POSSÍVEL OCORRÊNCIA',
        atencao: prog < 0.35 ? 'BAIXO' : prog < 0.7 ? 'MODERADO' : (inc?.nivelAtencao ?? 'ALTO'),
        processando: !terminou,
        status: terminou ? 'EVENTO ENCAMINHADO PARA ANÁLISE' : 'PROCESSANDO TRANSCRIÇÃO FICTÍCIA...',
        termos,
      };
    }

    /* ---------- deslocamento dos recursos ---------- */
    let agentesMudaram = false;
    const emMovimento = (s: Agent['status']) => s === 'deslocamento' || s === 'retornando' || s === 'disponivel';
    agents = agents.map((a) => {
      if (!a.rota || a.rota.length < 2 || !emMovimento(a.status)) return a;

      const dur = a.duracaoRota ?? DURACAO_DESLOCAMENTO;
      const p = Math.min(1, (a.progressoRota ?? 0) + dtSim / dur);
      const pos = pointOnRoute(a.rota, suavizar(p));
      agentesMudaram = true;

      if (p >= 1) {
        // fim do trajeto: chegou à ocorrência, ou terminou patrulha/retorno
        if (a.status === 'deslocamento') return { ...a, pos, progressoRota: 1, status: 'no_local' as const, distanciaKm: 0 };
        return { ...a, pos, progressoRota: 0, rota: undefined, status: 'disponivel' as const, incidenteId: undefined };
      }

      if (a.status === 'deslocamento') {
        // distância restante ao longo do trajeto fictício — sempre decrescente
        return { ...a, pos, progressoRota: p, distanciaKm: rotaEmKm(a.rota) * (1 - suavizar(p)) };
      }
      return { ...a, pos, progressoRota: p };
    });

    /* ---------- chegada ao local ---------- */
    for (const a of agents) {
      if (a.status === 'no_local' && a.incidenteId && !feitos.has(`chegou-${a.id}-${a.incidenteId}`)) {
        feitos.add(`chegou-${a.id}-${a.incidenteId}`);
        const incId = a.incidenteId;
        const alvo = incidents.find((i) => i.id === incId);
        incidents = incidents.map((i) =>
          i.id === incId
            ? {
                ...i,
                status: 'no_local' as const,
                timeline: [...i.timeline, { t: simTime, titulo: `Agente ${a.id} chegou ao local fictício`, tipo: 'chegada' as const }],
              }
            : i,
        );
        patch.incidents = incidents;
        st.pushFeed(`AGENTE ${a.id} CHEGOU AO LOCAL FICTÍCIO`, 'ok');
        patch.sessao = registrarSessao(patch.sessao ?? st.sessao, {
          t: simTime,
          texto: `Agente ${a.id} chegou — ${incId}`,
          tipo: 'chegada',
          incidentId: incId,
        });

        if (!a.ambiente) {
          dispatch = { ...dispatch, phase: 'no_local' };
          patch.flashToken = Math.random();
          if (alvo) {
            patch.pulseRequest = { pos: alvo.pos, cor: '#26e08a', escala: 2.2, token: Math.random() };
            patch.cameraRequest = { pos: alvo.pos, zoom: 0.2, token: Math.random(), seguir: null };
          }
          intelStep = 5;
          patch.intelPulse = Math.random();
          if (st.sound) audio.arrival();

          /* CENA 11 → CENA 13: chegada e, em seguida, a missão é liberada */
          if (fluxo.incidentId === incId) {
            fluxo = { ...fluxo, etapa: 'no_local' };
            agendar(() => {
              const s = get();
              if (s.fluxo.incidentId === incId && s.fluxo.etapa === 'no_local') {
                s.irParaEtapa('missao_disponivel');
                s.pushFeed('NOVA MOVIMENTAÇÃO FICTÍCIA DETECTADA — MISSÃO LIBERADA', 'alerta');
                s.showToast('NOVO OBJETIVO DISPONÍVEL', 'alerta');
                if (s.sound) audio.alert();
              }
            }, tempo(4200));
          }
        }
      }
    }

    /* ---------- resolução automática após a chegada ---------- */
    for (const inc of incidents) {
      if (inc.status !== 'no_local') continue;
      // a ocorrência conduzida pelo usuário só é resolvida ao fim da missão
      if (fluxo.incidentId === inc.id) continue;
      const chegada = [...inc.timeline].reverse().find((t) => t.tipo === 'chegada');
      if (!chegada || simTime - chegada.t < 26) continue;
      if (feitos.has(`resolvida-${inc.id}`)) continue;
      feitos.add(`resolvida-${inc.id}`);

      const agenteId = inc.agenteId;
      incidents = incidents.map((i) =>
        i.id === inc.id
          ? {
              ...i,
              status: 'resolvida' as const,
              resolvidaEm: simTime,
              timeline: [...i.timeline, { t: simTime, titulo: 'Ocorrência resolvida na simulação', tipo: 'status' as const }],
            }
          : i,
      );
      patch.incidents = incidents;
      st.pushFeed(`${inc.id} RESOLVIDA — ATENDIMENTO SIMULADO CONCLUÍDO`, 'ok');
      patch.sessao = registrarSessao(patch.sessao ?? st.sessao, {
        t: simTime,
        texto: `${inc.id} resolvida`,
        tipo: 'resolvida',
        incidentId: inc.id,
      });

      const agenteObj = agents.find((a) => a.id === agenteId);
      if (!agenteObj?.ambiente) {
        dispatch = { ...dispatch, phase: 'resolvido' };
        patch.pulseRequest = { pos: inc.pos, cor: '#26e08a', escala: 2.8, token: Math.random() };
        if (st.sound) audio.arrival();
      }

      // recurso volta à base fictícia
      if (agenteId) {
        agents = agents.map((a) =>
          a.id === agenteId
            ? {
                ...a,
                status: 'retornando' as const,
                rota: routeBetween(CITY, a.pos, a.base),
                progressoRota: 0,
                duracaoRota: 220,
              }
            : a,
        );
        agentesMudaram = true;
      }
    }

    /* ---------- arquiva ocorrências resolvidas (marcador some devagar) ---------- */
    for (const inc of incidents) {
      if (inc.status === 'resolvida' && !inc.arquivada && inc.resolvidaEm && simTime - inc.resolvidaEm > 40) {
        incidents = incidents.map((i) => (i.id === inc.id ? { ...i, arquivada: true } : i));
        patch.incidents = incidents;
      }
    }

    if (agentesMudaram) patch.agents = agents;

    /* ---------- patrulha fictícia ---------- */
    if (rng() < dtReal * 0.3) {
      const idx = agents.findIndex((a) => a.status === 'disponivel' && !a.rota);
      if (idx >= 0) {
        const a = agents[idx];
        const alvo = {
          x: Math.max(-950, Math.min(950, a.base.x + (rng() - 0.5) * 420)),
          z: Math.max(-950, Math.min(950, a.base.z + (rng() - 0.5) * 420)),
        };
        // a patrulha mantém o recurso DISPONÍVEL — ele só se desloca lentamente
        agents = agents.map((x, i) =>
          i === idx ? { ...x, rota: routeBetween(CITY, x.pos, alvo), progressoRota: 0, duracaoRota: 300 } : x,
        );
        patch.agents = agents;
      }
    }

    /* ---------- roteiro de abertura ---------- */
    const disparar = (chave: string, quando: number, fn: () => void) => {
      if (!feitos.has(chave) && simTime >= quando) {
        feitos.add(chave);
        fn();
      }
    };

    disparar('comunicacao', ROTEIRO.comunicacao, () => {
      const s = get();
      s.playComm('CM-1042');
      s.pushFeed('COMUNICAÇÃO SIMULADA DETECTADA — CANAL 07', 'comm');
      radar = { ...radar, msg: 'SINAL SIMULADO DETECTADO', msgLevel: 'detect', lastDetect: simTime };
      intelStep = 0;
      patch.intelPulse = Math.random();
      if (s.sound) audio.detect();
    });

    disparar('classificado', ROTEIRO.classificado, () => {
      get().pushFeed('EVENTO CLASSIFICADO PELA SIMULAÇÃO', 'alerta');
      radar = { ...radar, msg: 'PROCESSANDO', msgLevel: 'proc' };
      intelStep = 1;
      patch.intelPulse = Math.random();
    });

    disparar('ocorrencia', ROTEIRO.ocorrencia, () => {
      const s = get();
      const novo: Incident = {
        ...INCIDENTE_ROTEIRO,
        missaoTipo: 'interceptacao' as const,
        status: 'nova',
        criadaEm: ROTEIRO.ocorrencia,
        destaque: true,
        timeline: [
          { t: ROTEIRO.comunicacao, titulo: 'Comunicação simulada identificada', tipo: 'comunicacao' },
          { t: ROTEIRO.classificado, titulo: 'Evento classificado pela simulação', tipo: 'analise' },
          { t: ROTEIRO.ocorrencia, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
        ],
      };
      incidents = [novo, ...incidents];
      patch.incidents = incidents;
      patch.alert = {
        incidentId: novo.id,
        titulo: 'NOVA OCORRÊNCIA SIMULADA',
        local: novo.bairro.toUpperCase(),
        horario: hhmmss(ROTEIRO.classificado),
        status: 'EM ANÁLISE',
        prioridade: novo.prioridade,
      };
      radar = { ...radar, msg: 'EVENTO IDENTIFICADO', msgLevel: 'ok' };
      intelStep = 2;
      patch.intelPulse = Math.random();
      patch.flashToken = Math.random();
      patch.pulseRequest = { pos: novo.pos, cor: '#ff2d3f', escala: 1.6, token: Math.random() };
      s.pushFeed(`OCORRÊNCIA ${novo.id} CRIADA — ${novo.bairro.toUpperCase()}`, 'alerta');
      if (s.sound) audio.alert();
    });

    disparar('localizacao', ROTEIRO.localizacao, () => {
      const s = get();
      incidents = incidents.map((i) =>
        i.id === 'NX-0472'
          ? {
              ...i,
              status: 'analise' as const,
              timeline: [...i.timeline, { t: ROTEIRO.localizacao, titulo: 'Localização fictícia associada', tipo: 'local' as const }],
            }
          : i,
      );
      patch.incidents = incidents;
      s.pushFeed('LOCALIZAÇÃO FICTÍCIA ASSOCIADA — JARDIM AURORA', 'info');
      intelStep = 3;
      patch.intelPulse = Math.random();
    });

    /* ---------- vida ambiente: novas comunicações ---------- */
    if (rng() < dtSim * 0.01) {
      const tr = pick(TODAS_TRANSCRICOES);
      const canal = CHANNELS.find((c) => c.nome === tr.canal) ?? pick(CHANNELS);
      const dist = pick(DISTRICTS.filter((d) => d.kind !== 'parque'));
      const pos = pointInDistrict(dist, rng);
      comms = [
        {
          id: `CM-${++commSeq}`,
          canalId: canal.id,
          bairroId: dist.id,
          pos,
          inicioEm: simTime,
          duracao: 18 + Math.round(rng() * 26),
          transcricaoId: tr.id,
          rotulo: pick(ROTULOS_COMUNICACAO),
        },
        ...comms,
      ].slice(0, 20);
      patch.comms = comms;
      st.pushFeed(`COMUNICAÇÃO SIMULADA — ${canal.nome} / ${dist.nome.toUpperCase()}`, 'comm');
      radar = { ...radar, msg: 'SINAL SIMULADO DETECTADO', msgLevel: 'detect', lastDetect: simTime };
      if (st.sound && !audio.chamadaEmCurso) audio.radarPing();
    }

    /* ---------- nova ocorrência a cada 10 s fora de missão ---------- */
    const ativas = incidents.filter((i) => i.status !== 'resolvida').length;
    const agora = performance.now();
    if (!st.missao.ativa && agora >= proximaOcorrencia && ativas < 9) {
      proximaOcorrencia = agora + INTERVALO_OCORRENCIA;
      const dist = pick(DISTRICTS.filter((d) => d.kind !== 'parque'));
      const pos = pointInDistrict(dist, rng);
      const pessoa = pick(FICTIONAL_PEOPLE);
      const prio = rng() < 0.3 ? 'ALTA' : rng() < 0.65 ? 'MÉDIA' : 'BAIXA';
      const tipoMissao = proximoTipoMissao();
      const transcricao = pick(TODAS_TRANSCRICOES);
      const canalNovo = CHANNELS.find((c) => c.nome === transcricao.canal) ?? pick(CHANNELS);

      const nova: Incident = {
        missaoTipo: tipoMissao,
        id: `NX-0${++incSeq}`,
        bairroId: dist.id,
        bairro: dist.nome,
        endereco: enderecoFicticio(pos.x, pos.z, rng),
        pos,
        status: 'analise',
        prioridade: prio as Incident['prioridade'],
        criadaEm: simTime,
        classificacao: pick(CLASSIFICACOES),
        resumo: pick(RESUMOS),
        pessoaId: pessoa.id,
        canalId: canalNovo.id,
        confianca: 30 + Math.round(rng() * 55),
        palavrasChave: 22 + Math.round(rng() * 60),
        nivelAtencao: prio === 'ALTA' ? 'ALTO' : prio === 'MÉDIA' ? 'MODERADO' : 'BAIXO',
        timeline: [
          { t: simTime - 14, titulo: 'Comunicação simulada identificada', tipo: 'comunicacao' },
          { t: simTime - 5, titulo: 'Evento classificado pela simulação', tipo: 'analise' },
          { t: simTime, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
        ],
      };
      incidents = [nova, ...incidents];
      patch.incidents = incidents;

      // cada ocorrência traz a sua própria comunicação simulada, com outro diálogo
      comms = [
        {
          id: `CM-${++commSeq}`,
          canalId: canalNovo.id,
          bairroId: dist.id,
          pos,
          inicioEm: simTime - 14,
          duracao: 20 + Math.round(rng() * 24),
          transcricaoId: transcricao.id,
          incidenteId: nova.id,
          rotulo: pick(ROTULOS_COMUNICACAO),
        },
        ...comms,
      ].slice(0, 24);
      patch.comms = comms;

      st.pushFeed(`OCORRÊNCIA ${nova.id} CRIADA — ${dist.nome.toUpperCase()}`, 'alerta');
      patch.sessao = registrarSessao(patch.sessao ?? st.sessao, {
        t: simTime,
        texto: `${nova.id} aberta em ${dist.nome}`,
        tipo: 'ocorrencia',
        incidentId: nova.id,
      });
      patch.pulseRequest = { pos: nova.pos, cor: '#ff2d3f', escala: 1.2, token: Math.random() };
      radar = { ...radar, msg: 'EVENTO IDENTIFICADO', msgLevel: 'ok', lastDetect: simTime };
      const ocupado = !!st.playback?.playing || st.fluxo.etapa !== 'inativo';
      if (st.sound && !ocupado) {
        audio.radarPing();
        const def = MISSOES[tipoMissao];
        audio.narrar(
          `Nova ocorrência simulada ${nova.id.replace('NX-', '')} em ${dist.nome}. Missão disponível: ${def.nome}.`,
        );
      }
    }

    /* ---------- vida ambiente: a central despacha sozinha as demais ---------- */
    if (rng() < dtSim * 0.02) {
      const alvo = incidents.find((i) => i.status === 'analise' && !i.agenteId && !i.destaque);
      const livre = alvo
        ? [...agents]
            .filter((a) => a.status === 'disponivel' && a.id !== AGENTE_RESERVADO)
            .sort((x, y) => distanciaSimuladaKm(x.pos, alvo.pos) - distanciaSimuladaKm(y.pos, alvo.pos))[0]
        : undefined;
      if (alvo && livre) {
        const rota = routeBetween(CITY, livre.pos, alvo.pos);
        agents = agents.map((a) =>
          a.id === livre.id
            ? {
                ...a,
                status: 'deslocamento' as const,
                incidenteId: alvo.id,
                rota,
                progressoRota: 0,
                duracaoRota: Math.max(90, Math.min(280, routeLength(rota) * 0.16)),
                distanciaKm: distanciaSimuladaKm(livre.pos, alvo.pos),
                ambiente: true,
              }
            : a,
        );
        incidents = incidents.map((i) =>
          i.id === alvo.id
            ? {
                ...i,
                status: 'deslocamento' as const,
                agenteId: livre.id,
                timeline: [
                  ...i.timeline,
                  { t: simTime, titulo: `Recurso selecionado — Agente ${livre.id}`, tipo: 'recurso' as const },
                  { t: simTime + 2, titulo: 'Deslocamento simulado iniciado', tipo: 'status' as const },
                ],
              }
            : i,
        );
        patch.agents = agents;
        patch.incidents = incidents;
        st.pushFeed(`RECURSO ${livre.id} DESIGNADO — ${alvo.id}`, 'info');
      }
    }

    /* ---------- gravação do replay (uma amostra a cada 2 s simulados) ---------- */
    if (simTime - ultimoReplay > 2) {
      ultimoReplay = simTime;
      const quadro: QuadroReplay = {
        t: simTime,
        agentes: agents.map((a) => ({ id: a.id, x: a.pos.x, z: a.pos.z, cor: AGENT_STATUS_COLOR[a.status] })),
        ocorrencias: incidents
          .filter((i) => !i.arquivada)
          .map((i) => ({ id: i.id, x: i.pos.x, z: i.pos.z, cor: STATUS_COLOR[i.status] })),
      };
      patch.replay = [...st.replay, quadro].slice(-240);
    }

    /* ---------- duas ocorrências de alta prioridade disputando recurso ---------- */
    if (!st.conflito && !st.missao.ativa) {
      const altas = incidents.filter(
        (i) => i.prioridade === 'ALTA' && !i.agenteId && (i.status === 'analise' || i.status === 'nova'),
      );
      const livres = agents.filter((a) => a.status === 'disponivel').length;
      if (altas.length >= 2 && livres <= 1 && !feitos.has(`conflito-${altas[0].id}`)) {
        feitos.add(`conflito-${altas[0].id}`);
        patch.conflito = { principal: altas[0].id, concorrente: altas[1].id };
        st.pushFeed('DOIS EVENTOS DE ALTA PRIORIDADE — DEFINA A ORDEM', 'alerta');
        if (st.sound) audio.alert();
      }
    }

    if (radar.msgLevel !== 'idle' && simTime - radar.lastDetect > 14) {
      radar = { ...radar, msg: 'VARREDURA SIMULADA ATIVA', msgLevel: 'idle' };
    }

    const incidentsFinal = patch.incidents ?? incidents;
    const agentsFinal = patch.agents ?? agents;
    const commsFinal = patch.comms ?? comms;

    set({
      ...patch,
      simTime,
      radar,
      intelStep,
      dispatch,
      fluxo,
      stats: computeStats(incidentsFinal, agentsFinal, commsFinal, st.stats),
    });
  },
}));

/** Acesso ao motor pelo console do navegador — útil para depurar a apresentação. */
if (typeof window !== 'undefined') {
  (window as unknown as { __sim?: typeof useSim }).__sim = useSim;
}

export const AVISO = AVISO_FICTICIO;
export type { TimelineEvent, Agent, Incident, Communication, Vec2 };
