# NEXUS — Central de Operações e Inteligência

**SIMULAÇÃO ACADÊMICA · TRABALHO ESCOLAR · 100% FICTÍCIO**

Aplicação web que simula, de forma cinematográfica, como uma central de operações
imaginária poderia **organizar informações** durante uma investigação fictícia.

---

## ⚠️ Aviso obrigatório

Todos os dados, pessoas, locais, comunicações e ocorrências apresentados são **fictícios**.
A cidade de **Nova Aurora**, seus bairros, ruas, endereços, canais, agentes e personagens
foram inventados exclusivamente para este trabalho.

O sistema **não possui** nenhuma capacidade real de:

- interceptar, captar ou decodificar comunicações
- acessar o microfone ou realizar escuta
- usar GPS, rastrear pessoas ou localizar celulares
- consultar bancos de dados policiais ou governamentais
- identificar pessoas reais
- acionar agentes reais ou realizar despacho real

A aplicação roda inteiramente no navegador, **sem rede e sem integrações externas**.
Não há nenhuma chamada a `getUserMedia` no projeto.

---

## Como rodar

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

Para gerar a versão de apresentação:

```bash
npm run build
npm run preview
```

> Dica para a apresentação: clique em **SOM** (ícone de alto-falante na barra lateral)
> para ativar os efeitos sonoros e a leitura das falas fictícias. Nada é captado do
> microfone — o áudio é sintetizado na hora pela Web Audio API e pela síntese de voz
> do próprio navegador, a partir dos textos de `src/data/transcripts.ts`.

---

## A narrativa principal

O coração do projeto é esta sequência — o sistema **nunca** aciona um agente
antes de apresentar a análise da comunicação:

```
NOVA OCORRÊNCIA → ABRIR COMUNICAÇÃO → ÁUDIO SIMULADO → TRANSCRIÇÃO EM TEMPO REAL
→ ANÁLISE AUTOMÁTICA → CLASSIFICAÇÃO → DECISÃO DO SISTEMA → ACIONAR AGENTE
→ DESLOCAMENTO → AGENTE NO LOCAL → LIBERAR MISSÃO → JOGO 3D → RESOLVIDA
```

| # | Cena | O que acontece |
|---|---|---|
| 1 | Nova ocorrência | alerta discreto; a ocorrência entra na barra inferior |
| 2 | Clique nela | *ANALISANDO OCORRÊNCIA...*, a câmera desce, partículas convergem, um scanner varre a região |
| 3 | Comunicação associada | canal, frequência e horário fictícios + **▶ OUVIR COMUNICAÇÃO** |
| 4 | Áudio simulado | fala sintetizada pelo navegador sobre um leito de ruído de rádio; pausar e volume |
| 5 | Transcrição | revelada palavra por palavra, com cursor piscando e expressões destacadas |
| 6 | Análise automática | quatro barras: áudio → transcrição → cruzamento → classificação |
| 7 | Resultado | contexto, nível de suspeita, confiança e **NECESSITA DE AVALIAÇÃO** |
| 8 | **Verificação em três etapas** | sintonia do canal, triangulação e conferência de termos — obrigatórias antes do acionamento |
| 9 | Decisão operacional | **ACIONAR AGENTE** ou **ENCERRAR ANÁLISE** |
| 10 | Solicitação de recurso | busca → análise dos recursos próximos → recurso mais próximo |
| 11 | Acionamento | log linha a linha até *STATUS: A CAMINHO* |
| 12 | Acompanhamento | rota desenhada, câmera segue o agente, distância caindo até 0,0 km |
| 13 | Agente no local | pulso verde, marcadores conectados |
| 14 | Novo objetivo | *INDIVÍDUO FICTÍCIO EM DESLOCAMENTO* + **INICIAR MISSÃO** |
| 15 | Missão | transição cinematográfica, briefing e o jogo 3D |
| 16 | Missão concluída | retorno ao mapa e a ocorrência vira 🟢 **RESOLVIDA** |

Enquanto isso, a central segue viva sozinha: novas comunicações, novas ocorrências
e outros recursos fictícios se deslocando pelo mapa.

### Etapas de status

| Etapa | Cor | Rótulo |
|---|---|---|
| 1 | 🔴 | EM ANÁLISE |
| 2 | 🟡 | ACIONAMENTO REALIZADO |
| 3 | 🔵 | AGENTE EM DESLOCAMENTO |
| 4 | 🟢 | AGENTE NO LOCAL |
| 5 | 🟢 | OCORRÊNCIA RESOLVIDA |

### Sobre a classificação

A análise é apresentada sempre como **classificação fictícia** e **possível
envolvimento**, com o aviso de que não é análise policial, não é prova e não
afirma conduta de ninguém. Os diálogos são propositalmente genéricos: não há
quantidades, valores, rotas nem métodos.

### Verificação antes do acionamento

O sistema não deixa acionar um recurso direto: a central exige três conferências
manuais. Elas abrem num **painel no centro da tela**, grande o bastante para
arrastar com o mouse ou com o dedo.

São **cinco exercícios no catálogo** e cada ocorrência sorteia três — o sorteio é
estável, então a mesma ocorrência sempre cai nos mesmos. Com uma ocorrência nova
a cada dez segundos, repetir sempre os mesmos três cansava rápido.

| Verificação | O que fazer |
|---|---|
| **Sintonia do canal** | um osciloscópio mostra a onda captada sobre uma onda de referência; ajustar frequência e fase até as duas coincidirem e a trava chegar a 100% |
| **Varredura do setor** | a antena gira sozinha pelo radar e acende um sinal de cada vez; clicar nos três para fixá-los e fechar a posição |
| **Decodificação** | seis linhas chegam cifradas em ruído; abrir cada uma e depois marcar só as expressões que aparecem no resultado da análise |
| **Conferência de assinatura** | uma onda de referência e quatro canais captados; achar o que repete o desenho |
| **Ordem dos canais** | quatro canais acendem numa ordem e o operador repete; errar não pune, a sequência toca de novo, e dá para ouvir quantas vezes quiser |

Enquanto a chamada roda, o painel oferece **PULAR PARA A VERIFICAÇÃO**: corta o
áudio e a análise deixando o resultado preenchido, para quem já entendeu a
ocorrência e quer chegar logo nos minijogos.

São exercícios de interface — nenhum representa técnica real de investigação.
Servem para deixar claro que a decisão de acionar passa por conferência humana.
No modo demonstração elas se resolvem sozinhas.

---

## As missões fictícias

Cada ocorrência libera uma missão 3D construída sobre a **mesma cidade fictícia**.
Os tipos se alternam, então ocorrências seguidas nunca trazem a mesma missão:

| # | Missão | Objetivo |
|---|---|---|
| 01 | **INTERCEPTAÇÃO** | acompanhar o veículo fictício em movimento até alcançá-lo |
| 02 | **APROXIMAÇÃO** | chegar ao veículo parado, estacionar ao lado e manter a posição |
| 03 | **PERÍMETRO** | percorrer os três pontos que fecham o perímetro fictício |
| 04 | **ESCOLTA** | acompanhar o comboio por todo o trajeto sem se afastar |

Cada uma tem briefing, falas de rádio e desfecho próprios. A central narra por voz
a abertura, os avisos durante a missão e o encerramento.

| Tecla | Ação |
|---|---|
| `W` / `↑` | acelerar |
| `S` / `↓` | frear / ré |
| `A` `D` / `←` `→` | dirigir |
| `Espaço` | freio de mão |
| `C` | troca a câmera (perseguição · capô · aérea) |
| `L` | liga e desliga a sinalização |
| `Esc` | abandonar a missão |

O veículo é o modelo **police_car.glb** e catorze quadras da cidade recebem o
**predio.glb**, os dois em `public/`. Eles descem sozinhos no tempo ocioso,
depois que a central já está na tela — o mapa não usa nenhum dos dois. Se o
download falhar, o jogo cai no carro e nos prédios desenhados em código.

O painel do veículo fica no canto inferior direito: **velocímetro em km/h** com
agulha, **conta-giros** em anel externo (com zona vermelha) e a **marcha
engatada**, de 1 a 5 mais a ré. O motor é sintetizado ao vivo — a altura sobe
com o giro e cai a cada troca de marcha.

O freio de mão solta a traseira de verdade: a direção do movimento fica atrás
do nariz do carro, o painel acende **DERRAPANDO** e ficam **marcas de pneu** no
asfalto. Na chuva a aderência é menor e o carro escorrega mais.

O veículo tem **integridade**: três segmentos no canto superior esquerdo. Cada
batida forte apaga um segmento, pisca a moldura e mostra o aviso **COLISÃO
SIMULADA** com quantas restam. Na terceira o veículo fica inutilizado e a missão
se encerra sem sucesso.

No celular aparecem botões de toque. O HUD traz só o essencial: integridade,
objetivo, distância em metros, minimapa e o marcador do alvo.

A cidade do jogo mistura dois tipos de prédio: metade das quadras aptas recebe o
modelo **predio.glb**, com sacada, grade e janela de verdade, e o resto continua
sendo a caixa com shader de fachada. Cada cópia sai com um tom sorteado, para
não parecerem clones. Tem ainda calçadas, canteiros, faixas de pedestre,
semáforos, postes com poça de luz, árvores e **pedestres caminhando** pelas
calçadas, no ritmo de quem anda a pé — todos
figurantes fictícios, sem nome e sem qualquer relação com pessoas reais.

Nada disso representa perseguição, abordagem, prisão ou procedimento real — são
exercícios de programação 3D dentro do trabalho escolar, com veículos e pontos
inventados numa cidade que não existe.

## Ambiente

| Recurso | Onde | Atalho |
|---|---|---|
| **Turno** | troca a atmosfera entre noite e manhã, no mapa e no jogo | `T` |
| **Chuva** | gotas no mapa e no jogo, asfalto molhado com brilho | `H` |
| **Relatório da sessão** | números do turno, melhores tempos e replay | `R` |
| **Linha do tempo** | régua com todos os marcos; clicar leva o mapa até a ocorrência | `L` |
| **Atalhos** | cartão com todos os comandos | `?` |
| **Ficha do personagem** | retrato gerado por código, canais e grafo de contatos | painel da ocorrência |

Quando duas ocorrências de alta prioridade disputam o último recurso livre, a
central abre um **conflito de prioridade** e pede que o operador escolha.

## Ocorrências contínuas

Fora de missão, a central gera **uma nova ocorrência simulada a cada 10 segundos**,
cada uma com o seu próprio diálogo fictício, canal, bairro e tipo de missão — até
o limite de nove ocorrências ativas no mapa.

## Áudio

O som liga sozinho no primeiro clique (navegadores bloqueiam áudio antes de um
gesto do usuário) e pode ser desligado a qualquer momento no ícone da barra lateral.
Tudo é sintetizado na hora: ruído de rádio pela Web Audio API e as falas pela
síntese de voz do navegador, a partir dos textos de `src/data/transcripts.ts` e
`src/data/missions.ts`. **O microfone nunca é utilizado.**

---

## Modo demonstração

O botão **▶ INICIAR DEMONSTRAÇÃO** (barra superior) prepara a ocorrência do
roteiro e conduz a narrativa sozinho: encurta as pausas, acelera a transcrição,
escolhe o recurso e libera a missão automaticamente — sem travar durante a
apresentação. O apresentador continua podendo clicar em tudo.

Da ocorrência até o briefing da missão leva **cerca de 1 minuto** no modo
demonstração (e cerca de 2–3 minutos no ritmo normal); somando o jogo, a
apresentação inteira fica na faixa de **3 a 5 minutos**.

---

## Interface

- **Topo** — NEXUS, status do sistema, aviso de simulação, relógio e velocidade (1x/2x/4x).
- **Barra lateral (58px)** — dividida em Módulos (Radar, Comunicações, Sistema, Rede, Feed),
  Registros (relatório, linha do tempo, atalhos) e Sistema (som). Rola sozinha em telas
  baixas, sem cortar nenhum ícone, e o aviso da simulação fica fixo no rodapé dela.
- **Centro** — o mapa, protagonista absoluto (~75–95% da área útil).
  A câmera fica travada num **ângulo cinematográfico baixo**, de lado: o horizonte
  aparece no alto, os prédios se estendem até o fundo e os feixes das ocorrências
  cortam a tela na diagonal. Mesmo aproximando ou orbitando, ela nunca sobe até a
  vista de topo. O chão é uma cidade de verdade em 3D — asfalto com faixas,
  calçadas elevadas, quadras, canteiros e a área verde do Parque Central.
- **Direita** — painel da ocorrência, aparece **somente** quando algo está selecionado.
- **Rodapé** — ocorrências recentes; clicar leva o mapa até elas.

### Telas

O layout responde a três faixas: no computador o mapa ocupa o centro com a barra
lateral de módulos e o painel à direita; no tablet o painel encolhe; no celular a
barra lateral vira uma linha de ícones sobre o mapa e o painel da ocorrência vira
uma folha que sobe pela parte de baixo. Nada rola na horizontal em nenhuma delas.

### Atalhos

| Tecla | Ação |
|---|---|
| `Esc` | sai da missão → do modo mapa → da gaveta → da seleção |
| arrastar | move o mapa |
| `Shift` + arrastar | orbita a câmera |
| roda do mouse | zoom |

O botão **⛶** expande o mapa para 100% da tela (modo mapa).

---

## Estrutura

```
src/
  data/            dados fictícios (locais, agentes, ocorrências, comunicações, transcrições)
  sim/city.ts      geração procedural da cidade fictícia + rotas decorativas
  sim/store.ts     motor da simulação (relógio, roteiro, fluxo em cenas, acionamento, missão)
  three/           cena 3D do mapa: prédios instanciados, feixes, rotas, radar, partículas, câmera
  data/missions.ts catálogo das missões fictícias (briefing, falas, desfecho)
  game/CityBuilder cidade 3D dirigível: calçadas, faixas, fachadas, postes, árvores
  game/Vehicle     veículos low-poly com rodas, vidros, faróis e suspensão
  game/ChaseGame   motor da missão: física, colisão, câmera cinematográfica, objetivos
  audio/engine.ts  sons sintetizados (nunca usa microfone)
  components/      interface (mapa, painel em cenas, gavetas, alertas, missão, abertura)
```

Para depurar durante a apresentação, o motor fica acessível no console do
navegador como `window.__sim` (e a cena do mapa como `window.__nexus`).

## Desempenho

O minijogo e o mapa medem o próprio quadro e descem de degrau sozinhos quando a
máquina não acompanha: primeiro o bloom e a resolução, depois a chuva e as
sombras. Só descem, nunca sobem, para a imagem não ficar oscilando.

Os prédios do `.glb` entram instanciados, com as peças fundidas por material e
repartidos em regiões de 600 do mapa — assim o que está fora da tela nem é
desenhado — e ficam fora do mapa de sombra. A quantidade se ajusta ao aparelho
(22, 34 ou 48 cópias) olhando núcleos, memória e largura de tela.

O código do minijogo (motor da perseguição, construção da cidade, carregador de
`.glb`) só é baixado quando a primeira missão começa.

## Tecnologias

React · TypeScript · Vite · Tailwind CSS v4 · **GSAP** · **Three.js** · Zustand · Lucide

GSAP controla a abertura, a câmera 3D, o alerta, a transcrição, as barras de análise,
o fluxo de acionamento, o deslocamento, as gavetas, o modo mapa, a transição para a
missão e as trocas de status.
Three.js desenha a cidade fictícia em 3D com `InstancedMesh`, shaders próprios,
bloom e limpeza completa da cena ao desmontar — tanto no mapa quanto na missão.

O mapa tem iluminação real: domo de céu com gradiente, luz direcional com
sombras projetadas de 2048px que acompanham a câmera, hemisférica para o
preenchimento, e um shader de fachada com meia-lambert, especular, oclusão de
contato na base e fresnel na silhueta. O chão recebe as sombras dos prédios.
Na missão, o asfalto fica liso e reflexivo quando chove, e os veículos projetam
sombra sobre a pista.
