import * as THREE from 'three';

/**
 * POLICIAL — figurante fictício que entra no veículo antes da missão.
 *
 * Modelo procedural, sem textura externa: só geometria e materiais. A
 * construção é hierárquica e cada articulação é um Group vazio servindo de
 * pivô, então o mesmo modelo caminha, estende o braço e senta sem precisar de
 * esqueleto com pesos.
 *
 *   raiz
 *   └ quadril                (sobe e desce no passo)
 *     ├ tronco               (inclina)
 *     │ ├ ombro.E/D → braco → cotovelo → antebraco → mao
 *     │ └ pescoco → cabeca → boné, aba, rosto
 *     └ perna.E/D → coxa → joelho → canela → pé
 *
 * As medidas estão em metros e o modelo inteiro é escalado na hora de entrar
 * na cena, que trabalha numa unidade bem maior.
 *
 * Ele é um figurante inventado: sem rosto reconhecível, sem nome, sem
 * insígnia de nenhuma corporação real.
 */

const ALTURA = 1.80;
/**
 * Marcos de uma figura de ~7,5 cabeças, em metros a partir do chão:
 * quadril 0,95 · joelho 0,48 · tornozelo 0,06 · ombro 1,40 · queixo 1,55.
 * Errar isso é o que fazia a perna atravessar o chão e o ombro sentar baixo.
 */
const QUADRIL = 0.95;

/* ------------------------------------------------------------------ */
/* materiais                                                           */
/* ------------------------------------------------------------------ */
function criarMateriais() {
  const m = {
    // camisa de manga curta, tecido fosco
    camisa: new THREE.MeshStandardMaterial({ color: 0x24354f, roughness: 0.78, metalness: 0.02 }),
    // calça e boné puxam para o preto azulado
    calca: new THREE.MeshStandardMaterial({ color: 0x171a21, roughness: 0.86, metalness: 0.02 }),
    // couro do cinto e do coturno: mais liso que o tecido
    couro: new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.52, metalness: 0.08 }),
    pele: new THREE.MeshStandardMaterial({ color: 0xb98a68, roughness: 0.68, metalness: 0 }),
    // o distintivo é a única peça que reflete de verdade
    metal: new THREE.MeshStandardMaterial({ color: 0xd9b25e, roughness: 0.24, metalness: 0.9 }),
    fivela: new THREE.MeshStandardMaterial({ color: 0x9aa2ad, roughness: 0.35, metalness: 0.8 }),
    escuro: new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.6, metalness: 0.05 }),
  };
  return m;
}
type Materiais = ReturnType<typeof criarMateriais>;

/** Cria uma malha nomeada, já com sombra ligada. */
function peca(nome: string, geo: THREE.BufferGeometry, mat: THREE.Material) {
  const m = new THREE.Mesh(geo, mat);
  m.name = nome;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Membro cônico: mais grosso na raiz, mais fino na ponta. */
function membro(raio1: number, raio2: number, comprimento: number, lados = 8) {
  const g = new THREE.CylinderGeometry(raio2, raio1, comprimento, lados, 1);
  // desce a origem para o topo: o pivô fica na articulação, não no meio
  g.translate(0, -comprimento / 2, 0);
  return g;
}

/* ------------------------------------------------------------------ */
/* modelo                                                              */
/* ------------------------------------------------------------------ */
export class Policial {
  readonly raiz = new THREE.Group();

  /* pivôs — é por eles que a animação passa */
  private quadril = new THREE.Group();
  private tronco = new THREE.Group();
  private pescoco = new THREE.Group();
  private ombro: Record<'E' | 'D', THREE.Group> = { E: new THREE.Group(), D: new THREE.Group() };
  private cotovelo: Record<'E' | 'D', THREE.Group> = { E: new THREE.Group(), D: new THREE.Group() };
  private perna: Record<'E' | 'D', THREE.Group> = { E: new THREE.Group(), D: new THREE.Group() };
  private joelho: Record<'E' | 'D', THREE.Group> = { E: new THREE.Group(), D: new THREE.Group() };

  private mats: Materiais;
  private fase = 0;

  constructor(escala = 1) {
    this.mats = criarMateriais();
    this.montar();
    this.raiz.scale.setScalar(escala);
    this.raiz.name = 'policial';
  }

  private montar() {
    const M = this.mats;

    /* ---------------- quadril ---------------- */
    this.quadril.position.y = QUADRIL;
    this.raiz.add(this.quadril);

    const bacia = peca('bacia', new THREE.CylinderGeometry(0.152, 0.132, 0.19, 10), M.calca);
    bacia.geometry.scale(1, 1, 0.86);
    bacia.position.y = -0.05;
    this.quadril.add(bacia);

    /* ---------------- tronco ---------------- */
    this.quadril.add(this.tronco);

    // caixa torácica: cilindro de 10 lados achatado, mais largo em cima
    const peito = peca('peito', new THREE.CylinderGeometry(0.192, 0.138, 0.5, 10), M.camisa);
    peito.geometry.scale(1, 1, 0.7);
    peito.position.y = 0.27;
    this.tronco.add(peito);

    // ombreiras arredondam a silhueta, que num cilindro puro fica seca
    for (const [lado, s] of [['E', 1], ['D', -1]] as const) {
      const o = peca(`ombreira.${lado}`, new THREE.SphereGeometry(0.088, 10, 8), M.camisa);
      o.position.set(s * 0.19, 0.45, 0);
      o.scale.set(1, 0.86, 0.9);
      this.tronco.add(o);
    }

    const gola = peca('gola', new THREE.CylinderGeometry(0.078, 0.1, 0.05, 10), M.camisa);
    gola.position.y = 0.5;
    this.tronco.add(gola);

    // cinto tático e fivela
    const cinto = peca('cinto', new THREE.CylinderGeometry(0.163, 0.163, 0.075, 12), M.couro);
    cinto.geometry.scale(1, 1, 0.78);
    cinto.position.y = 0.045;
    this.tronco.add(cinto);
    const fivela = peca('fivela', new THREE.BoxGeometry(0.055, 0.045, 0.02), M.fivela);
    fivela.position.set(0, 0.045, 0.128);
    this.tronco.add(fivela);
    // bolsa no cinto, do lado direito
    const bolsa = peca('bolsa', new THREE.BoxGeometry(0.075, 0.1, 0.055), M.couro);
    bolsa.position.set(-0.145, 0.02, 0.02);
    this.tronco.add(bolsa);

    // distintivo no peito, à esquerda de quem olha
    const distintivo = peca('distintivo', new THREE.CylinderGeometry(0.032, 0.032, 0.008, 6), M.metal);
    distintivo.rotation.x = Math.PI / 2;
    distintivo.position.set(0.075, 0.335, 0.118);
    this.tronco.add(distintivo);
    // plaqueta de identificação do outro lado
    const placa = peca('placa', new THREE.BoxGeometry(0.07, 0.018, 0.006), M.fivela);
    placa.position.set(-0.075, 0.33, 0.118);
    this.tronco.add(placa);

    /* ---------------- braços ---------------- */
    for (const [lado, s] of [['E', 1], ['D', -1]] as const) {
      const ombro = this.ombro[lado];
      ombro.position.set(s * 0.2, 0.45, 0);
      this.tronco.add(ombro);

      const braco = peca(`braco.${lado}`, membro(0.062, 0.052, 0.29), M.camisa);
      ombro.add(braco);

      // a manga curta termina aqui: daqui para baixo é pele
      const punhoManga = peca(`manga.${lado}`, new THREE.CylinderGeometry(0.058, 0.055, 0.03, 8), M.camisa);
      punhoManga.position.y = -0.28;
      ombro.add(punhoManga);

      const cotovelo = this.cotovelo[lado];
      cotovelo.position.y = -0.29;
      ombro.add(cotovelo);

      const antebraco = peca(`antebraco.${lado}`, membro(0.05, 0.04, 0.26), M.pele);
      cotovelo.add(antebraco);

      const punho = peca(`punho.${lado}`, new THREE.CylinderGeometry(0.036, 0.04, 0.03, 8), M.escuro);
      punho.position.y = -0.262;
      cotovelo.add(punho);
      const mao = peca(`mao.${lado}`, new THREE.BoxGeometry(0.048, 0.105, 0.075), M.pele);
      mao.position.y = -0.33;
      cotovelo.add(mao);
    }

    /* ---------------- pernas ---------------- */
    for (const [lado, s] of [['E', 1], ['D', -1]] as const) {
      const perna = this.perna[lado];
      perna.position.set(s * 0.095, -0.03, 0);
      this.quadril.add(perna);

      const coxa = peca(`coxa.${lado}`, membro(0.079, 0.062, 0.44), M.calca);
      perna.add(coxa);

      const joelho = this.joelho[lado];
      joelho.position.y = -0.44;
      perna.add(joelho);

      const canela = peca(`canela.${lado}`, membro(0.059, 0.046, 0.42), M.calca);
      joelho.add(canela);

      // coturno: cano por cima do tornozelo e sola avançando para a frente
      const cano = peca(`coturno.${lado}`, new THREE.CylinderGeometry(0.064, 0.058, 0.17, 8), M.couro);
      cano.position.y = -0.375;
      joelho.add(cano);
      // o pé fica com a sola em y=0 quando a perna está esticada
      const pe = peca(`pe.${lado}`, new THREE.BoxGeometry(0.098, 0.068, 0.24), M.couro);
      pe.position.set(0, -0.454, 0.05);
      joelho.add(pe);
    }

    /* ---------------- cabeça ---------------- */
    this.pescoco.position.y = 0.52;
    this.tronco.add(this.pescoco);

    const colo = peca('pescoco', new THREE.CylinderGeometry(0.05, 0.056, 0.06, 8), M.pele);
    colo.position.y = 0.022;
    this.pescoco.add(colo);

    const cabeca = new THREE.Group();
    cabeca.name = 'cabeca';
    cabeca.position.y = 0.058;
    this.pescoco.add(cabeca);

    const cranio = peca('cranio', new THREE.SphereGeometry(0.106, 12, 10), M.pele);
    cranio.scale.set(0.93, 1.06, 1);
    cranio.position.y = 0.085;
    cabeca.add(cranio);

    // maxilar: dá queixo à esfera, que sozinha fica com cara de bola
    const maxilar = peca('maxilar', new THREE.BoxGeometry(0.132, 0.08, 0.138), M.pele);
    maxilar.position.set(0, 0.028, 0.012);
    cabeca.add(maxilar);

    const nariz = peca('nariz', new THREE.ConeGeometry(0.02, 0.045, 5), M.pele);
    nariz.rotation.set(Math.PI / 2, 0, 0);
    nariz.position.set(0, 0.075, 0.098);
    cabeca.add(nariz);

    // olhos: só duas manchas escuras, o suficiente na escala do jogo
    for (const s of [1, -1]) {
      const olho = peca(`olho.${s > 0 ? 'E' : 'D'}`, new THREE.SphereGeometry(0.017, 6, 5), M.escuro);
      olho.scale.set(1, 0.72, 0.5);
      olho.position.set(s * 0.038, 0.1, 0.086);
      cabeca.add(olho);
    }

    // boné com aba — é o que identifica o personagem de longe
    const copa = peca('bone', new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.calca);
    copa.scale.set(1.04, 0.78, 1.04);
    copa.position.y = 0.13;
    cabeca.add(copa);
    const aro = peca('bone.aro', new THREE.CylinderGeometry(0.109, 0.109, 0.028, 12), M.calca);
    aro.position.y = 0.128;
    cabeca.add(aro);
    const aba = peca('bone.aba', new THREE.CylinderGeometry(0.12, 0.12, 0.016, 12, 1, false, -0.9, 1.8), M.escuro);
    aba.scale.set(1, 1, 1.25);
    aba.position.set(0, 0.126, 0.045);
    cabeca.add(aba);
    const emblema = peca('bone.emblema', new THREE.CylinderGeometry(0.019, 0.019, 0.006, 6), M.metal);
    emblema.rotation.x = Math.PI / 2;
    emblema.position.set(0, 0.155, 0.09);
    cabeca.add(emblema);

    this.pose(0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* animação                                                            */
  /* ------------------------------------------------------------------ */

  /**
   * Ciclo de caminhada.
   * @param t        tempo em segundos
   * @param andando  0 = parado, 1 = passo completo
   */
  private pose(t: number, andando: number) {
    const p = t * 7.4;
    const balanco = Math.sin(p) * andando;
    const contra = Math.sin(p + Math.PI) * andando;

    // pernas: coxa balança, joelho só dobra na fase de recuo
    this.perna.E.rotation.x = balanco * 0.62;
    this.perna.D.rotation.x = contra * 0.62;
    this.joelho.E.rotation.x = Math.max(0, -Math.sin(p - 0.6)) * andando * 1.15;
    this.joelho.D.rotation.x = Math.max(0, -Math.sin(p - 0.6 + Math.PI)) * andando * 1.15;

    // braços na contramão das pernas, com o cotovelo sempre um pouco dobrado
    this.ombro.E.rotation.x = contra * 0.52;
    this.ombro.D.rotation.x = balanco * 0.52;
    this.cotovelo.E.rotation.x = -0.25 - Math.abs(contra) * 0.4 * andando;
    this.cotovelo.D.rotation.x = -0.25 - Math.abs(balanco) * 0.4 * andando;
    this.ombro.E.rotation.z = 0.13;
    this.ombro.D.rotation.z = -0.13;

    // o corpo sobe duas vezes por passo e o tronco gira de leve
    this.quadril.position.y = QUADRIL + Math.abs(Math.sin(p)) * 0.035 * andando;
    this.quadril.rotation.y = Math.sin(p) * 0.07 * andando;
    this.tronco.rotation.y = -Math.sin(p) * 0.1 * andando;
    this.tronco.rotation.x = 0.04 * andando;
    this.pescoco.rotation.y = Math.sin(p) * 0.05 * andando;
    this.fase = p;
  }

  /** Caminhando: some com o tempo que passa. */
  andar(t: number) {
    this.pose(t, 1);
  }

  /** Parado em pé, respiração leve. */
  parado(t: number) {
    this.pose(0, 0);
    this.quadril.position.y = QUADRIL + Math.sin(t * 1.6) * 0.006;
    this.ombro.E.rotation.x = 0.06;
    this.ombro.D.rotation.x = 0.06;
  }

  /**
   * Estende o braço direito para a maçaneta.
   * @param k 0 = braço ao lado, 1 = mão na porta
   */
  abrirPorta(k: number) {
    const s = Math.max(0, Math.min(1, k));
    this.pose(0, 0);
    this.ombro.D.rotation.x = -0.15 - s * 0.85;
    this.ombro.D.rotation.z = -0.13 - s * 0.5;
    this.cotovelo.D.rotation.x = -0.25 + s * 0.1;
    this.tronco.rotation.y = -s * 0.35;
    this.pescoco.rotation.y = -s * 0.25;
  }

  /**
   * Senta: gira o quadril, dobra joelhos e recolhe os braços.
   * @param k 0 = em pé, 1 = sentado
   */
  sentar(k: number) {
    const s = Math.max(0, Math.min(1, k));
    this.pose(0, 0);
    this.quadril.position.y = QUADRIL - s * 0.36;
    this.perna.E.rotation.x = -s * 1.5;
    this.perna.D.rotation.x = -s * 1.5;
    this.joelho.E.rotation.x = s * 1.6;
    this.joelho.D.rotation.x = s * 1.6;
    this.tronco.rotation.x = 0.04 + s * 0.12;
    this.ombro.E.rotation.x = -s * 0.55;
    this.ombro.D.rotation.x = -s * 0.55;
    this.cotovelo.E.rotation.x = -0.25 - s * 0.7;
    this.cotovelo.D.rotation.x = -0.25 - s * 0.7;
  }

  /** Vira o corpo inteiro para uma direção do mundo. */
  olharPara(x: number, z: number) {
    this.raiz.rotation.y = Math.atan2(x - this.raiz.position.x, z - this.raiz.position.z);
  }

  dispose() {
    this.raiz.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    for (const mat of Object.values(this.mats)) mat.dispose();
  }
}
