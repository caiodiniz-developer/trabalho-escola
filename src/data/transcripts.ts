/**
 * /data/transcripts.ts
 *
 * TRANSCRIÇÕES FICTÍCIAS — ROTEIRO ACADÊMICO.
 *
 * Nada aqui foi captado, interceptado ou gravado de qualquer comunicação real.
 * São diálogos inventados, propositalmente vagos e não-operacionais, escritos
 * apenas para demonstrar COMO uma central fictícia exibiria e interpretaria um
 * texto. Não contêm — e não devem conter — quantidades, valores, rotas,
 * métodos, instruções ou qualquer informação que oriente atividade ilícita.
 */

import type { Transcript } from '../types';

export const TRANSCRIPTS: Transcript[] = [
  {
    id: 'TR-0472',
    canal: 'CANAL SIMULADO 07',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Ô, parceiro... você conseguiu verificar aquela situação?', destaque: ['situação'] },
      { t: 5.4, falante: 'VOZ 2', texto: 'Ainda não. Estou chegando na região agora.', destaque: ['região'] },
      { t: 11.2, falante: 'VOZ 1', texto: 'Beleza. Então aguarda aí que eu te retorno.' },
      { t: 17.0, falante: 'VOZ 2', texto: 'Tranquilo. Tem bastante movimento por aqui hoje.', destaque: ['movimento'] },
      { t: 23.6, falante: 'VOZ 1', texto: 'Fica esperto. Depois a gente conversa melhor.', destaque: ['fica esperto'] },
      { t: 29.8, falante: 'VOZ 2', texto: 'Por aqui não dá pra falar. Te chamo mais tarde.', destaque: ['não dá pra falar'] },
      { t: 36.2, falante: 'VOZ 1', texto: 'Certo. Fecha então.' },
    ],
  },
  {
    id: 'TR-0471',
    canal: 'CANAL SIMULADO 04',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'E aí, chegou aquilo que a gente tinha comentado?', destaque: ['aquilo'] },
      { t: 5.8, falante: 'VOZ 2', texto: 'Chegou não. Ficou pra depois.' },
      { t: 10.9, falante: 'VOZ 1', texto: 'Então me avisa quando resolver.' },
      { t: 16.4, falante: 'VOZ 2', texto: 'Aviso sim. Agora não posso falar direito.', destaque: ['não posso falar'] },
      { t: 22.1, falante: 'VOZ 1', texto: 'Tá bom. Depois eu passo aí.' },
    ],
  },
  {
    id: 'TR-0473',
    canal: 'CANAL SIMULADO 11',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Alô? Tá me ouvindo? Tá ruim o sinal aqui.' },
      { t: 5.2, falante: 'VOZ 2', texto: 'Tô ouvindo. Fala rápido.', destaque: ['fala rápido'] },
      { t: 9.7, falante: 'VOZ 1', texto: 'É sobre a mesma coisa de ontem. Ainda tá parado.', destaque: ['mesma coisa'] },
      { t: 16.3, falante: 'VOZ 2', texto: 'Entendi. Vamos deixar quieto por enquanto.', destaque: ['deixar quieto'] },
      { t: 22.8, falante: 'VOZ 1', texto: 'Fechado. Qualquer novidade eu chamo.' },
    ],
  },
  {
    id: 'TR-0474',
    canal: 'CANAL SIMULADO 02',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Ei, tá muito movimentado aí no parque?', destaque: ['movimentado'] },
      { t: 5.9, falante: 'VOZ 2', texto: 'Tá tranquilo. Só o pessoal de sempre.' },
      { t: 11.6, falante: 'VOZ 1', texto: 'Beleza. Se mudar alguma coisa você me fala.' },
      { t: 17.4, falante: 'VOZ 2', texto: 'Falo. Fica ligado no rádio.' },
    ],
  },
  {
    id: 'TR-0475',
    canal: 'CANAL SIMULADO 09',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Parceiro, aquela pendência foi resolvida?', destaque: ['pendência'] },
      { t: 6.1, falante: 'VOZ 2', texto: 'Metade. O resto fica pra semana que vem.' },
      { t: 12.4, falante: 'VOZ 1', texto: 'Tudo bem. Só não some que eu preciso falar contigo.' },
      { t: 19.0, falante: 'VOZ 2', texto: 'Não sumo não. Melhor a gente ver isso pessoalmente.', destaque: ['pessoalmente'] },
      { t: 25.7, falante: 'VOZ 1', texto: 'Isso. Depois eu marco.' },
    ],
  },
  {
    id: 'TR-0476',
    canal: 'CANAL SIMULADO 07',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Central, aqui é a base. Alguém na escuta?' },
      { t: 5.5, falante: 'VOZ 2', texto: 'Na escuta, base. Pode falar.' },
      { t: 10.3, falante: 'VOZ 1', texto: 'Só confirmando o horário de amanhã cedo.' },
      { t: 16.8, falante: 'VOZ 2', texto: 'Confirmado. Mesmo horário de sempre.' },
      { t: 22.2, falante: 'VOZ 1', texto: 'Ok. Câmbio e desligo.' },
    ],
  },
  {
    id: 'TR-0477',
    canal: 'CANAL SIMULADO 13',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Tem alguém aí perto do terminal?' },
      { t: 5.1, falante: 'VOZ 2', texto: 'Tem. Por quê?' },
      { t: 9.4, falante: 'VOZ 1', texto: 'Nada demais. Só queria saber se tá cheio.' },
      { t: 15.9, falante: 'VOZ 2', texto: 'Tá normal. Movimento de fim de tarde.', destaque: ['movimento'] },
      { t: 22.0, falante: 'VOZ 1', texto: 'Beleza, valeu.' },
    ],
  },
];

/** Diálogos adicionais — cada nova ocorrência simulada recebe um texto diferente. */
export const TRANSCRIPTS_EXTRA: Transcript[] = [
  {
    id: 'TR-0478',
    canal: 'CANAL SIMULADO 02',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Você viu se o pessoal já saiu de lá?', destaque: ['pessoal'] },
      { t: 5.6, falante: 'VOZ 2', texto: 'Saiu faz pouco. Foi tudo junto.' },
      { t: 11.4, falante: 'VOZ 1', texto: 'E ficou alguém no lugar?' },
      { t: 16.8, falante: 'VOZ 2', texto: 'Ficou, mas melhor não comentar por aqui.', destaque: ['não comentar'] },
      { t: 23.2, falante: 'VOZ 1', texto: 'Entendi. Depois você me explica.' },
    ],
  },
  {
    id: 'TR-0479',
    canal: 'CANAL SIMULADO 11',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Oh, mudou o combinado de novo?', destaque: ['combinado'] },
      { t: 5.4, falante: 'VOZ 2', texto: 'Mudou. Agora é em outro lugar.', destaque: ['outro lugar'] },
      { t: 11.0, falante: 'VOZ 1', texto: 'De novo? Assim complica.' },
      { t: 16.2, falante: 'VOZ 2', texto: 'Eu sei. Mas foi o que pediram.' },
      { t: 22.4, falante: 'VOZ 1', texto: 'Tá. Me avisa quando definir.' },
    ],
  },
  {
    id: 'TR-0480',
    canal: 'CANAL SIMULADO 09',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Tá todo mundo aí ainda?' },
      { t: 4.8, falante: 'VOZ 2', texto: 'Tá. Só esperando.', destaque: ['esperando'] },
      { t: 9.6, falante: 'VOZ 1', texto: 'Esperando o quê exatamente?' },
      { t: 15.2, falante: 'VOZ 2', texto: 'Ah, você sabe. Não precisa falar.', destaque: ['não precisa falar'] },
      { t: 21.6, falante: 'VOZ 1', texto: 'Beleza, deixa quieto então.' },
    ],
  },
  {
    id: 'TR-0481',
    canal: 'CANAL SIMULADO 04',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Aquele carro ainda tá parado na esquina?', destaque: ['carro'] },
      { t: 6.0, falante: 'VOZ 2', texto: 'Tá sim. Desde cedo.' },
      { t: 11.2, falante: 'VOZ 1', texto: 'Ninguém foi ver o que é?' },
      { t: 16.6, falante: 'VOZ 2', texto: 'Ninguém. Melhor não chegar perto.', destaque: ['não chegar perto'] },
      { t: 22.8, falante: 'VOZ 1', texto: 'Certo. Vou anotar aqui.' },
    ],
  },
  {
    id: 'TR-0482',
    canal: 'CANAL SIMULADO 13',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Me liga depois que der certo, tá?', destaque: ['der certo'] },
      { t: 5.8, falante: 'VOZ 2', texto: 'Ligo. Mas pode demorar.' },
      { t: 11.0, falante: 'VOZ 1', texto: 'Demora quanto?' },
      { t: 15.4, falante: 'VOZ 2', texto: 'Não sei. Depende de umas coisas.', destaque: ['depende'] },
      { t: 21.8, falante: 'VOZ 1', texto: 'Tá bom. Fico no aguardo.' },
    ],
  },
  {
    id: 'TR-0483',
    canal: 'CANAL SIMULADO 07',
    linhas: [
      { t: 0, falante: 'VOZ 1', texto: 'Passou uma viatura aqui agora.', destaque: ['viatura'] },
      { t: 5.2, falante: 'VOZ 2', texto: 'Passou reto ou parou?' },
      { t: 10.4, falante: 'VOZ 1', texto: 'Passou reto. Mas fiquei meio sem graça.' },
      { t: 17.0, falante: 'VOZ 2', texto: 'Relaxa. Só não fica parado aí.', destaque: ['não fica parado'] },
      { t: 23.4, falante: 'VOZ 1', texto: 'Já vou sair. Depois te falo.' },
    ],
  },
];

export const TODAS_TRANSCRICOES: Transcript[] = [...TRANSCRIPTS, ...TRANSCRIPTS_EXTRA];

export const TRANSCRIPT_BY_ID = Object.fromEntries(TODAS_TRANSCRICOES.map((t) => [t.id, t])) as Record<
  string,
  Transcript
>;

/** Termos genéricos que a "análise" fictícia diz ter observado. Nada disso é uma técnica real. */
export const TERMOS_OBSERVADOS_FICTICIOS = [
  'linguagem evasiva',
  'referência indireta',
  'recusa a detalhar pelo canal',
  'menção a encontro presencial',
  'padrão de repetição de contato',
  'variação incomum de horário',
];
