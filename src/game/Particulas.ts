import * as THREE from 'three';

/**
 * PARTÍCULAS DO MINIJOGO
 *
 * Um único THREE.Points com um número fixo de partículas reaproveitadas em
 * círculo. Nada é criado nem destruído durante a partida: emitir é só reciclar
 * a partícula mais velha. A simulação roda na CPU porque são poucas centenas —
 * o custo é irrelevante perto de desenhá-las.
 *
 * O shader desenha um disco macio e apaga a partícula conforme a vida acaba,
 * o que evita depender de textura.
 */
export type ModoParticula = 'fumaca' | 'faisca';

const VERT = /* glsl */ `
  attribute float aVida;
  attribute float aTam;
  attribute vec3 aCor;
  varying float vVida;
  varying vec3 vCor;

  void main() {
    vVida = aVida;
    vCor = aCor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    // partícula morta sai de cena em vez de encolher até virar ponto sujo
    float tam = aVida > 0.0 ? aTam : 0.0;
    gl_PointSize = clamp(tam * (260.0 / -mv.z), 0.0, 190.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  varying float vVida;
  varying vec3 vCor;
  uniform float uOpacidade;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5 || vVida <= 0.0) discard;
    // borda macia: o disco some suavemente na circunferência
    float borda = smoothstep(0.5, 0.12, d);
    gl_FragColor = vec4(vCor, borda * vVida * uOpacidade);
  }
`;

export class Particulas {
  readonly pontos: THREE.Points;
  private readonly n: number;
  private readonly pos: Float32Array;
  private readonly vida: Float32Array;
  private readonly tam: Float32Array;
  private readonly cor: Float32Array;
  private readonly vel: Float32Array;
  /** quanto a partícula cresce por segundo */
  private readonly cresc: Float32Array;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.ShaderMaterial;
  private prox = 0;
  private vivas = 0;

  constructor(quantidade: number, modo: ModoParticula) {
    this.n = quantidade;
    this.pos = new Float32Array(quantidade * 3);
    this.vel = new Float32Array(quantidade * 3);
    this.cor = new Float32Array(quantidade * 3);
    this.vida = new Float32Array(quantidade);
    this.tam = new Float32Array(quantidade);
    this.cresc = new Float32Array(quantidade);
    // tudo começa morto e fora de cena
    this.pos.fill(-9999);

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('aVida', new THREE.BufferAttribute(this.vida, 1));
    this.geo.setAttribute('aTam', new THREE.BufferAttribute(this.tam, 1));
    this.geo.setAttribute('aCor', new THREE.BufferAttribute(this.cor, 3));
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

    this.mat = new THREE.ShaderMaterial({
      uniforms: { uOpacidade: { value: modo === 'faisca' ? 1 : 0.5 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: modo === 'faisca' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.pontos = new THREE.Points(this.geo, this.mat);
    this.pontos.frustumCulled = false;
    this.pontos.renderOrder = 3;
  }

  /** Acende uma partícula, reciclando a mais antiga da fila. */
  emitir(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    cor: THREE.Color,
    tamanho: number,
    crescimento = 0,
  ) {
    const i = this.prox;
    this.prox = (this.prox + 1) % this.n;
    if (this.vida[i] <= 0) this.vivas++;

    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    this.cor[i * 3] = cor.r;
    this.cor[i * 3 + 1] = cor.g;
    this.cor[i * 3 + 2] = cor.b;
    this.vida[i] = 1;
    this.tam[i] = tamanho;
    this.cresc[i] = crescimento;
  }

  /**
   * @param dt      segundos do quadro
   * @param queda   aceleração vertical (negativa puxa para baixo)
   * @param arrasto quanto a velocidade se perde por segundo
   * @param duracao segundos de vida de cada partícula
   */
  atualizar(dt: number, queda: number, arrasto: number, duracao: number) {
    if (!this.vivas) return;
    const perda = Math.max(0, 1 - arrasto * dt);
    const gasto = dt / duracao;
    let vivas = 0;

    for (let i = 0; i < this.n; i++) {
      if (this.vida[i] <= 0) continue;
      this.vida[i] -= gasto;
      if (this.vida[i] <= 0) {
        this.vida[i] = 0;
        this.pos[i * 3 + 1] = -9999;
        continue;
      }
      vivas++;
      const k = i * 3;
      this.vel[k] *= perda;
      this.vel[k + 1] = this.vel[k + 1] * perda + queda * dt;
      this.vel[k + 2] *= perda;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      this.tam[i] += this.cresc[i] * dt;
    }

    this.vivas = vivas;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aVida.needsUpdate = true;
    this.geo.attributes.aTam.needsUpdate = true;
    this.geo.attributes.aCor.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}
