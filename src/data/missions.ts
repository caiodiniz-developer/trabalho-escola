/**
 * /data/missions.ts
 *
 * CATÁLOGO DE MISSÕES FICTÍCIAS da Missão Simulada de Nova Aurora.
 *
 * São exercícios interativos de um trabalho escolar. Nenhuma delas representa
 * procedimento policial real: não há abordagem, prisão, perseguição ou
 * detenção de pessoa alguma — os "alvos" são veículos e pontos inventados
 * dentro de uma cidade que não existe.
 */

export type MissaoTipo = 'interceptacao' | 'abordagem' | 'cerco' | 'escolta';

export interface DefinicaoMissao {
  tipo: MissaoTipo;
  numero: string;
  nome: string;
  /** frase curta que fica no HUD durante o jogo */
  objetivo: string;
  /** texto do briefing */
  briefing: string;
  /** o que a central diz por voz ao abrir a missão */
  narracaoInicio: string;
  /** falas de rádio disparadas ao longo da missão */
  radio: string[];
  /** título do desfecho */
  conclusao: string;
  narracaoFim: string;
  /** linha do resultado exibida nas estatísticas */
  resultado: string;
  cor: string;
}

export const MISSOES: Record<MissaoTipo, DefinicaoMissao> = {
  interceptacao: {
    tipo: 'interceptacao',
    numero: '01',
    nome: 'INTERCEPTAÇÃO',
    objetivo: 'Alcançar o veículo fictício',
    briefing:
      'Um veículo fictício deixou a área da ocorrência e circula por Nova Aurora. ' +
      'Acompanhe o deslocamento e chegue até ele para encerrar a etapa.',
    narracaoInicio:
      'Central para unidade. Veículo fictício em deslocamento pelo setor. Acompanhe e aproxime-se. Simulação em andamento.',
    radio: [
      'Central: veículo fictício seguindo pela avenida principal.',
      'Central: mantenha distância de segurança. Isto é uma simulação.',
      'Central: aproximação confirmada. Continue o acompanhamento.',
    ],
    conclusao: 'INTERCEPTAÇÃO CONCLUÍDA',
    narracaoFim: 'Central: acompanhamento concluído. Etapa fictícia encerrada. Retornando ao centro de operações.',
    resultado: 'VEÍCULO ALCANÇADO',
    cor: '#ff2d3f',
  },

  abordagem: {
    tipo: 'abordagem',
    numero: '02',
    nome: 'APROXIMAÇÃO',
    objetivo: 'Estacionar junto ao veículo e aguardar',
    briefing:
      'O veículo fictício está parado no local indicado. Aproxime-se, pare ao lado dele e ' +
      'mantenha a posição até a central confirmar o registro simulado.',
    narracaoInicio:
      'Central para unidade. Veículo fictício parado no ponto indicado. Aproxime-se com calma e aguarde no local. Simulação em andamento.',
    radio: [
      'Central: o veículo fictício segue parado no ponto.',
      'Central: reduza a velocidade ao se aproximar.',
      'Central: mantenha a posição enquanto o registro é gerado.',
    ],
    conclusao: 'REGISTRO CONCLUÍDO',
    narracaoFim: 'Central: registro simulado concluído. Ocorrência encerrada dentro da narrativa acadêmica.',
    resultado: 'REGISTRO SIMULADO',
    cor: '#ffab2e',
  },

  cerco: {
    tipo: 'cerco',
    numero: '03',
    nome: 'PERÍMETRO',
    objetivo: 'Passar pelos três pontos do perímetro',
    briefing:
      'A central pediu a marcação de um perímetro fictício em volta da área da ocorrência. ' +
      'Percorra os três pontos indicados no mapa para fechar o desenho.',
    narracaoInicio:
      'Central para unidade. Marque o perímetro fictício. Três pontos indicados no mapa. Simulação em andamento.',
    radio: [
      'Central: primeiro ponto do perímetro registrado.',
      'Central: segundo ponto registrado. Siga para o próximo.',
      'Central: último ponto. Perímetro quase fechado.',
    ],
    conclusao: 'PERÍMETRO FECHADO',
    narracaoFim: 'Central: perímetro fictício fechado. Boa execução. Retornando ao centro de operações.',
    resultado: 'PERÍMETRO MARCADO',
    cor: '#2ea6ff',
  },

  escolta: {
    tipo: 'escolta',
    numero: '04',
    nome: 'ESCOLTA',
    objetivo: 'Acompanhar o comboio sem se afastar',
    briefing:
      'Um veículo fictício precisa atravessar Nova Aurora. Acompanhe o trajeto mantendo-se ' +
      'próximo dele: se a distância passar do limite por muito tempo, a escolta é perdida.',
    narracaoInicio:
      'Central para unidade. Acompanhe o comboio fictício pelo setor. Mantenha-se próximo durante todo o trajeto. Simulação em andamento.',
    radio: [
      'Central: comboio fictício em movimento. Mantenha a formação.',
      'Central: atenção à distância. Não se afaste.',
      'Central: trecho final do trajeto. Continue acompanhando.',
    ],
    conclusao: 'ESCOLTA CONCLUÍDA',
    narracaoFim: 'Central: escolta fictícia concluída. Trajeto encerrado dentro da narrativa acadêmica.',
    resultado: 'TRAJETO CUMPRIDO',
    cor: '#a86bff',
  },
};

export const TIPOS_MISSAO: MissaoTipo[] = ['interceptacao', 'abordagem', 'cerco', 'escolta'];

/** Alterna os tipos para que ocorrências seguidas nunca repitam a mesma missão. */
let cursor = 0;
export function proximoTipoMissao(): MissaoTipo {
  const t = TIPOS_MISSAO[cursor % TIPOS_MISSAO.length];
  cursor++;
  return t;
}
