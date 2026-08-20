/**
 * NEXUS — Central de Operações e Inteligência
 * SIMULAÇÃO ACADÊMICA — todos os tipos abaixo descrevem entidades FICTÍCIAS.
 */

export interface Vec2 {
  x: number;
  z: number;
}

export type DistrictKind = 'downtown' | 'residencial' | 'parque' | 'industrial' | 'institucional' | 'ribeirinho';

export interface District {
  id: string;
  nome: string;
  kind: DistrictKind;
  /** retângulo no plano fictício: [x0, z0, x1, z1] */
  rect: [number, number, number, number];
  /** densidade de quarteirões (0..1) */
  densidade: number;
  /** altura média dos prédios fictícios */
  alturaBase: number;
  alturaVar: number;
  /** matiz usada no mapa e no 3D */
  tint: string;
}

export interface PointOfInterest {
  id: string;
  nome: string;
  tipo: 'terminal' | 'praca' | 'hospital' | 'estacao' | 'mercado' | 'administrativo' | 'esporte' | 'educacao' | 'viaduto';
  pos: Vec2;
  bairro: string;
}

/**
 * Ciclo de vida FICTÍCIO de uma ocorrência:
 * nova → analise → acionado → deslocamento → no_local → resolvida
 */
export type IncidentStatus = 'nova' | 'analise' | 'acionado' | 'deslocamento' | 'no_local' | 'resolvida';
export type Priority = 'ALTA' | 'MÉDIA' | 'BAIXA';

export interface TimelineEvent {
  t: number; // segundos desde a meia-noite (relógio da simulação)
  titulo: string;
  detalhe?: string;
  tipo: 'comunicacao' | 'analise' | 'ocorrencia' | 'local' | 'recurso' | 'despacho' | 'chegada' | 'status';
}

export interface Incident {
  id: string; // NX-0472
  bairroId: string;
  bairro: string;
  endereco: string; // logradouro fictício
  pos: Vec2;
  status: IncidentStatus;
  prioridade: Priority;
  criadaEm: number; // segundos
  classificacao: string;
  resumo: string;
  pessoaId: string;
  canalId: string;
  confianca: number; // 0..100 (confiança da SIMULAÇÃO)
  palavrasChave: number; // 0..100
  nivelAtencao: 'ALTO' | 'MODERADO' | 'BAIXO';
  timeline: TimelineEvent[];
  agenteId?: string;
  destaque?: boolean; // ocorrência principal do roteiro
  resolvidaEm?: number;
  arquivada?: boolean; // deixa de exibir feixe no mapa
  /** qual missão fictícia esta ocorrência libera */
  missaoTipo?: import('./data/missions').MissaoTipo;
}

export type AgentStatus =
  | 'disponivel'
  | 'deslocamento'
  | 'no_local'
  | 'em_atendimento'
  | 'retornando'
  | 'indisponivel';

export interface Agent {
  id: string; // A-07
  equipe: string;
  pos: Vec2;
  base: Vec2;
  status: AgentStatus;
  bairro: string;
  incidenteId?: string;
  rota?: Vec2[];
  progressoRota?: number; // 0..1 (linear; a suavização é aplicada na amostragem)
  duracaoRota?: number; // segundos simulados
  distanciaKm?: number;
  ambiente?: boolean; // deslocamento de fundo, sem interface dedicada
}

export interface Person {
  id: string;
  nome: string;
  papel: string;
  status: string;
  notas: string;
}

export interface Channel {
  id: string; // CH-07
  nome: string; // CANAL SIMULADO 07
  frequencia: string; // 000.000 MHz (fictícia)
  setor: string;
  qualidade: number; // 0..100
}

export interface TranscriptLine {
  t: number; // offset em segundos a partir do início da comunicação
  falante: string;
  texto: string;
  destaque?: string[]; // palavras marcadas pela "análise" fictícia
}

export interface Communication {
  id: string;
  canalId: string;
  bairroId: string;
  pos: Vec2;
  inicioEm: number; // segundos
  duracao: number;
  transcricaoId: string;
  incidenteId?: string;
  rotulo: string;
}

export interface Transcript {
  id: string;
  canal: string;
  linhas: TranscriptLine[];
}

export interface FeedItem {
  id: string;
  t: number;
  texto: string;
  nivel: 'info' | 'alerta' | 'ok' | 'comm';
}

export type MarkerKind = 'incident' | 'agent' | 'comm' | 'poi';

export interface MapMarker {
  id: string;
  kind: MarkerKind;
  pos: Vec2;
  color: string;
  label: string;
  sub?: string;
  meta?: string;
  priority?: Priority;
  status?: string;
}

/**
 * Etapas da narrativa FICTÍCIA de uma ocorrência, do clique até a missão.
 * Nenhuma delas representa procedimento real de investigação.
 */
export type FluxoEtapa =
  | 'inativo'
  | 'analisando_ocorrencia'
  | 'comunicacao'
  | 'transcricao'
  | 'processando'
  | 'resultado'
  | 'verificacao'
  | 'decisao'
  | 'recurso'
  | 'acionamento'
  | 'acompanhamento'
  | 'no_local'
  | 'missao_disponivel'
  | 'missao'
  | 'concluida';

export interface FluxoState {
  incidentId: string | null;
  etapa: FluxoEtapa;
  /** 0..3 — qual das quatro barras de processamento está correndo */
  etapaAnalise: number;
  progressoAnalise: number; // 0..100 da barra atual
  logAcionamento: string[];
  encerrada: boolean;
  /** verificação em três etapas exigida antes do acionamento */
  minijogoAtual: number;
  minijogosOk: boolean[];
}

export type MissaoFase = 'intro' | 'jogando' | 'concluida' | 'abortada';

export interface MissaoState {
  ativa: boolean;
  fase: MissaoFase;
  incidentId: string | null;
  tipo: import('./data/missions').MissaoTipo;
  tempo: number;
  distancia: number;
  velocidade: number;
  progresso: number; // 0..1 de aproximação
}

export type FilterKey = 'todas' | 'ativas' | 'agentes' | 'resolvidas';

export type DrawerKey = 'radar' | 'sistema' | 'comunicacoes' | 'rede' | 'feed' | 'detalhes' | null;
