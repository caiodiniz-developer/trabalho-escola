/**
 * /data/incidents.ts
 *
 * OCORRÊNCIAS E PERSONAGENS FICTÍCIOS.
 *
 * Todos os nomes são personagens inventados para o trabalho escolar.
 * Nenhuma pessoa real é identificada, associada ou referenciada.
 * Nenhum banco de dados externo é consultado.
 */

import type { Incident, Person } from '../types';

/** Relógio da simulação: 21:42:50 (segundos desde a meia-noite). */
export const SIM_START = 21 * 3600 + 42 * 60 + 50;

export const hhmmss = (segundos: number) => {
  const s = ((segundos % 86400) + 86400) % 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export const hhmm = (segundos: number) => hhmmss(segundos).slice(0, 5);

/** PERSONAGENS FICTÍCIOS — nomes inventados, sem qualquer correspondência real. */
export const FICTIONAL_PEOPLE: Person[] = [
  { id: 'PF-01', nome: 'Rafael Monteiro', papel: 'Personagem fictício', status: 'EM ANÁLISE', notas: 'Vínculo narrativo com a comunicação simulada do Canal 07.' },
  { id: 'PF-02', nome: 'Helena Vasques', papel: 'Personagem fictício', status: 'EM ANÁLISE', notas: 'Citada indiretamente no roteiro da simulação.' },
  { id: 'PF-03', nome: 'Diego Santtoro', papel: 'Personagem fictício', status: 'SEM INDICADORES', notas: 'Personagem de apoio da narrativa acadêmica.' },
  { id: 'PF-04', nome: 'Marina Lisboa', papel: 'Personagem fictício', status: 'EM ANÁLISE', notas: 'Aparece apenas como referência no enredo.' },
  { id: 'PF-05', nome: 'Otávio Brandão', papel: 'Personagem fictício', status: 'ENCERRADO', notas: 'Encerrado dentro do roteiro de demonstração.' },
  { id: 'PF-06', nome: 'Clarice D’Ávila', papel: 'Personagem fictício', status: 'EM ANÁLISE', notas: 'Personagem inventado para o exercício de aula.' },
  { id: 'PF-07', nome: 'Tiago Albuquerque', papel: 'Personagem fictício', status: 'SEM INDICADORES', notas: 'Sem relevância no roteiro atual.' },
  { id: 'PF-08', nome: 'Sofia Werneck', papel: 'Personagem fictício', status: 'EM ANÁLISE', notas: 'Personagem fictício associado à simulação.' },
  { id: 'PF-09', nome: 'Ícaro Beltrão', papel: 'Personagem fictício', status: 'EM ANÁLISE', notas: 'Elemento narrativo do roteiro acadêmico.' },
  { id: 'PF-10', nome: 'Núbia Terrazas', papel: 'Personagem fictício', status: 'SEM INDICADORES', notas: 'Personagem de composição de cenário.' },
];

export const PERSON_BY_ID = Object.fromEntries(FICTIONAL_PEOPLE.map((p) => [p.id, p])) as Record<string, Person>;

/** Classificações fictícias — descrições genéricas, sem qualquer detalhe operacional. */
export const CLASSIFICACOES = [
  'Possível ocorrência envolvendo substância ilícita',
  'Comunicação com padrão atípico',
  'Movimentação incomum em via pública',
  'Solicitação de verificação de rotina',
  'Registro de perturbação simulada',
  'Indicador de reincidência de contato',
];

export const RESUMOS = [
  'Comunicação simulada com linguagem evasiva e recusa em detalhar pelo canal. Encaminhada para análise fictícia.',
  'Padrão de contato repetido no mesmo setor fictício durante a janela observada.',
  'Registro gerado automaticamente pelo módulo de simulação a partir de indicadores textuais.',
  'Menção genérica a encontro presencial dentro do roteiro acadêmico.',
  'Sinal de baixa qualidade — transcrição fictícia parcial encaminhada para revisão.',
];

export const INCIDENTS_SEED: Incident[] = [
  {
    id: 'NX-0471',
    bairroId: 'jardim-solaris',
    bairro: 'Jardim Solaris',
    endereco: 'Rua Solaris, altura do nº 400 (fictício)',
    pos: { x: -640, z: -800 },
    status: 'deslocamento',
    prioridade: 'MÉDIA',
    criadaEm: 78140,
    classificacao: 'Comunicação com padrão atípico',
    resumo: RESUMOS[1],
    pessoaId: 'PF-03',
    canalId: 'CH-04',
    confianca: 64,
    palavrasChave: 58,
    nivelAtencao: 'MODERADO',
    timeline: [
      { t: 78120, titulo: 'Comunicação simulada detectada', tipo: 'comunicacao' },
      { t: 78132, titulo: 'Evento classificado pela simulação', tipo: 'analise' },
      { t: 78140, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
      { t: 78166, titulo: 'Agente G-04 designado', tipo: 'despacho' },
    ],
    agenteId: 'G-04',
  },
  {
    id: 'NX-0473',
    bairroId: 'vila-horizonte',
    bairro: 'Vila Horizonte',
    endereco: 'Av. Horizonte, próximo ao nº 1200 (fictício)',
    pos: { x: 610, z: -520 },
    status: 'analise',
    prioridade: 'MÉDIA',
    criadaEm: 78050,
    classificacao: 'Movimentação incomum em via pública',
    resumo: RESUMOS[4],
    pessoaId: 'PF-06',
    canalId: 'CH-11',
    confianca: 52,
    palavrasChave: 47,
    nivelAtencao: 'MODERADO',
    timeline: [
      { t: 78030, titulo: 'Comunicação simulada detectada', tipo: 'comunicacao' },
      { t: 78044, titulo: 'Evento classificado pela simulação', tipo: 'analise' },
      { t: 78050, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
    ],
  },
  {
    id: 'NX-0474',
    bairroId: 'parque-central',
    bairro: 'Parque Central',
    endereco: 'Alameda do Lago, portal norte (fictício)',
    pos: { x: 40, z: 470 },
    status: 'resolvida',
    prioridade: 'BAIXA',
    criadaEm: 77960,
    classificacao: 'Solicitação de verificação de rotina',
    resumo: RESUMOS[2],
    pessoaId: 'PF-07',
    canalId: 'CH-02',
    confianca: 31,
    palavrasChave: 24,
    nivelAtencao: 'BAIXO',
    timeline: [
      { t: 77940, titulo: 'Comunicação simulada detectada', tipo: 'comunicacao' },
      { t: 77952, titulo: 'Evento classificado pela simulação', tipo: 'analise' },
      { t: 77960, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
      { t: 78012, titulo: 'Verificação simulada concluída', tipo: 'status' },
      { t: 78040, titulo: 'Ocorrência encerrada na simulação', tipo: 'status' },
    ],
  },
  {
    id: 'NX-0475',
    bairroId: 'nova-esperanca',
    bairro: 'Nova Esperança',
    endereco: 'Rua Esperança com Av. Nova União (fictício)',
    pos: { x: -660, z: 240 },
    status: 'analise',
    prioridade: 'ALTA',
    criadaEm: 77850,
    classificacao: 'Indicador de reincidência de contato',
    resumo: RESUMOS[3],
    pessoaId: 'PF-08',
    canalId: 'CH-09',
    confianca: 71,
    palavrasChave: 69,
    nivelAtencao: 'ALTO',
    timeline: [
      { t: 77820, titulo: 'Comunicação simulada detectada', tipo: 'comunicacao' },
      { t: 77838, titulo: 'Evento classificado pela simulação', tipo: 'analise' },
      { t: 77850, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
      { t: 77902, titulo: 'Localização fictícia associada', tipo: 'local' },
    ],
  },
  {
    id: 'NX-0470',
    bairroId: 'setor-industrial',
    bairro: 'Setor Industrial',
    endereco: 'Rua dos Galpões, pátio 3 (fictício)',
    pos: { x: 700, z: 560 },
    status: 'resolvida',
    prioridade: 'BAIXA',
    criadaEm: 77700,
    classificacao: 'Registro de perturbação simulada',
    resumo: RESUMOS[0],
    pessoaId: 'PF-10',
    canalId: 'CH-13',
    confianca: 28,
    palavrasChave: 19,
    nivelAtencao: 'BAIXO',
    timeline: [
      { t: 77680, titulo: 'Comunicação simulada detectada', tipo: 'comunicacao' },
      { t: 77700, titulo: 'Ocorrência criada', tipo: 'ocorrencia' },
      { t: 77790, titulo: 'Ocorrência encerrada na simulação', tipo: 'status' },
    ],
  },
];

/** A ocorrência-roteiro (NX-0472) é criada em tempo de execução pelo motor da simulação. */
export const INCIDENTE_ROTEIRO = {
  id: 'NX-0472',
  bairroId: 'jardim-aurora',
  bairro: 'Jardim Aurora',
  endereco: 'Rua das Acácias com Av. Aurora Boreal (fictício)',
  pos: { x: -612, z: -352 },
  prioridade: 'ALTA' as const,
  classificacao: 'Possível ocorrência envolvendo substância ilícita',
  resumo:
    'Comunicação simulada no Canal 07 com linguagem evasiva e recusa em detalhar pelo canal. ' +
    'Evento fictício encaminhado automaticamente para análise acadêmica.',
  pessoaId: 'PF-01',
  canalId: 'CH-07',
  confianca: 87,
  palavrasChave: 82,
  nivelAtencao: 'ALTO' as const,
};

export const STATUS_LABEL: Record<Incident['status'], string> = {
  nova: 'NOVA OCORRÊNCIA',
  analise: 'EM ANÁLISE',
  acionado: 'ACIONAMENTO REALIZADO',
  deslocamento: 'AGENTE EM DESLOCAMENTO',
  no_local: 'AGENTE NO LOCAL',
  resolvida: 'RESOLVIDA',
};

/** Rótulo curto para listas compactas. */
export const STATUS_CURTO: Record<Incident['status'], string> = {
  nova: 'NOVA',
  analise: 'EM ANÁLISE',
  acionado: 'ACIONADO',
  deslocamento: 'A CAMINHO',
  no_local: 'NO LOCAL',
  resolvida: 'RESOLVIDA',
};

export const STATUS_COLOR: Record<Incident['status'], string> = {
  nova: '#ff2d3f',
  analise: '#ff2d3f',
  acionado: '#ffab2e',
  deslocamento: '#2ea6ff',
  no_local: '#26e08a',
  resolvida: '#26e08a',
};

/** Ordem das etapas exibidas no painel de progresso da ocorrência. */
export const ETAPAS: { status: Incident['status']; label: string }[] = [
  { status: 'analise', label: 'EM ANÁLISE' },
  { status: 'acionado', label: 'ACIONAMENTO REALIZADO' },
  { status: 'deslocamento', label: 'AGENTE EM DESLOCAMENTO' },
  { status: 'no_local', label: 'AGENTE NO LOCAL' },
  { status: 'resolvida', label: 'OCORRÊNCIA RESOLVIDA' },
];

export const indiceEtapa = (s: Incident['status']) =>
  s === 'nova' ? 0 : ETAPAS.findIndex((e) => e.status === s);

export const PRIORIDADE_COLOR: Record<Incident['prioridade'], string> = {
  ALTA: '#ff2d3f',
  'MÉDIA': '#ffab2e',
  BAIXA: '#26e08a',
};

export const AVISO_FICTICIO =
  'Ocorrência fictícia criada automaticamente pelo sistema para fins acadêmicos.';
