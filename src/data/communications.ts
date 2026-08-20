/**
 * /data/communications.ts
 *
 * CANAIS E COMUNICAÇÕES FICTÍCIOS.
 *
 * Este módulo NÃO acessa rádio, telefonia, microfone ou qualquer fonte externa.
 * As "frequências" são números inventados e não correspondem a nenhuma faixa real.
 * Todo áudio da aplicação é sintetizado localmente pela Web Audio API para efeito cênico.
 */

import type { Channel, Communication } from '../types';

export const CHANNELS: Channel[] = [
  { id: 'CH-07', nome: 'CANAL SIMULADO 07', frequencia: '000.070 MHz [FICTÍCIA]', setor: 'Setor Oeste', qualidade: 74 },
  { id: 'CH-04', nome: 'CANAL SIMULADO 04', frequencia: '000.040 MHz [FICTÍCIA]', setor: 'Setor Sul', qualidade: 61 },
  { id: 'CH-11', nome: 'CANAL SIMULADO 11', frequencia: '000.110 MHz [FICTÍCIA]', setor: 'Setor Norte', qualidade: 55 },
  { id: 'CH-02', nome: 'CANAL SIMULADO 02', frequencia: '000.020 MHz [FICTÍCIA]', setor: 'Setor Central', qualidade: 82 },
  { id: 'CH-09', nome: 'CANAL SIMULADO 09', frequencia: '000.090 MHz [FICTÍCIA]', setor: 'Setor Leste', qualidade: 68 },
  { id: 'CH-13', nome: 'CANAL SIMULADO 13', frequencia: '000.130 MHz [FICTÍCIA]', setor: 'Setor Ribeirinho', qualidade: 47 },
];

export const CHANNEL_BY_ID = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<string, Channel>;

/** Comunicações simuladas iniciais — as demais são geradas em tempo de execução. */
export const COMMUNICATIONS_SEED: Communication[] = [
  {
    id: 'CM-1041',
    canalId: 'CH-04',
    bairroId: 'jardim-solaris',
    pos: { x: -640, z: -800 },
    inicioEm: 78120, // 21:42:00
    duracao: 28,
    transcricaoId: 'TR-0471',
    incidenteId: 'NX-0471',
    rotulo: 'Contato curto — linguagem evasiva',
  },
  {
    id: 'CM-1042',
    canalId: 'CH-07',
    bairroId: 'jardim-aurora',
    pos: { x: -612, z: -352 },
    inicioEm: 78188, // 21:43:08
    duracao: 42,
    transcricaoId: 'TR-0472',
    incidenteId: 'NX-0472',
    rotulo: 'Contato prolongado — recusa de detalhamento',
  },
  {
    id: 'CM-1043',
    canalId: 'CH-11',
    bairroId: 'vila-horizonte',
    pos: { x: 610, z: -520 },
    inicioEm: 78030,
    duracao: 27,
    transcricaoId: 'TR-0473',
    incidenteId: 'NX-0473',
    rotulo: 'Sinal instável — conversa interrompida',
  },
  {
    id: 'CM-1044',
    canalId: 'CH-02',
    bairroId: 'parque-central',
    pos: { x: 40, z: 470 },
    inicioEm: 77940,
    duracao: 22,
    transcricaoId: 'TR-0474',
    incidenteId: 'NX-0474',
    rotulo: 'Contato de rotina — sem indicadores fortes',
  },
  {
    id: 'CM-1045',
    canalId: 'CH-09',
    bairroId: 'nova-esperanca',
    pos: { x: -660, z: 240 },
    inicioEm: 77820,
    duracao: 30,
    transcricaoId: 'TR-0475',
    incidenteId: 'NX-0475',
    rotulo: 'Menção a encontro presencial',
  },
];

/** Rótulos usados ao gerar comunicações ambientes durante a simulação. */
export const ROTULOS_COMUNICACAO = [
  'Contato curto — linguagem evasiva',
  'Ruído alto — transcrição parcial',
  'Contato de rotina — sem indicadores fortes',
  'Repetição de contato no mesmo setor',
  'Menção a encontro presencial',
  'Sinal instável — conversa interrompida',
  'Chamada não concluída',
];
