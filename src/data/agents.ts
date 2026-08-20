/**
 * /data/agents.ts
 * Recursos operacionais FICTÍCIOS. Nenhum agente, equipe ou viatura aqui é real.
 * Os identificadores são códigos inventados apenas para a narrativa acadêmica.
 */

import type { Agent } from '../types';

export const AGENTS_SEED: Agent[] = [
  { id: 'A-07', equipe: 'Equipe Alfa', pos: { x: -430, z: -300 }, base: { x: -430, z: -300 }, status: 'disponivel', bairro: 'Jardim Aurora' },
  { id: 'B-12', equipe: 'Equipe Bravo', pos: { x: -180, z: -520 }, base: { x: -180, z: -520 }, status: 'disponivel', bairro: 'Vila Norte' },
  { id: 'C-03', equipe: 'Equipe Charlie', pos: { x: 120, z: 40 }, base: { x: 120, z: 40 }, status: 'em_atendimento', bairro: 'Centro' },
  { id: 'D-21', equipe: 'Equipe Delta', pos: { x: 620, z: -420 }, base: { x: 620, z: -420 }, status: 'disponivel', bairro: 'Vila Horizonte' },
  { id: 'E-09', equipe: 'Equipe Eco', pos: { x: -700, z: 300 }, base: { x: -700, z: 300 }, status: 'disponivel', bairro: 'Nova Esperança' },
  { id: 'F-15', equipe: 'Equipe Fox', pos: { x: 700, z: 620 }, base: { x: 700, z: 620 }, status: 'disponivel', bairro: 'Setor Industrial' },
  { id: 'G-04', equipe: 'Equipe Golf', pos: { x: -620, z: -820 }, base: { x: -620, z: -820 }, status: 'disponivel', bairro: 'Jardim Solaris' },
  { id: 'H-18', equipe: 'Equipe Hotel', pos: { x: -120, z: 820 }, base: { x: -120, z: 820 }, status: 'indisponivel', bairro: 'Margem Sul' },
  { id: 'J-02', equipe: 'Equipe Juliet', pos: { x: 640, z: 120 }, base: { x: 640, z: 120 }, status: 'disponivel', bairro: 'Distrito Universitário' },
  { id: 'K-11', equipe: 'Equipe Kilo', pos: { x: 40, z: 480 }, base: { x: 40, z: 480 }, status: 'disponivel', bairro: 'Parque Central' },
];

export const AGENT_STATUS_LABEL: Record<Agent['status'], string> = {
  disponivel: 'DISPONÍVEL',
  deslocamento: 'A CAMINHO',
  no_local: 'NO LOCAL',
  em_atendimento: 'EM ATENDIMENTO',
  retornando: 'RETORNANDO',
  indisponivel: 'INDISPONÍVEL',
};

export const AGENT_STATUS_COLOR: Record<Agent['status'], string> = {
  disponivel: '#2ea6ff',
  deslocamento: '#2ea6ff',
  no_local: '#26e08a',
  em_atendimento: '#ffab2e',
  retornando: '#6b7a8c',
  indisponivel: '#6b7a8c',
};
