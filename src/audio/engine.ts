/**
 * Motor de áudio da SIMULAÇÃO.
 *
 * IMPORTANTE / LIMITAÇÃO DELIBERADA:
 *  - NÃO usa o microfone. Nenhuma chamada a getUserMedia existe neste projeto.
 *  - NÃO capta, grava, decodifica ou intercepta qualquer comunicação real.
 *  - Todo som é SINTETIZADO na hora pela Web Audio API (osciladores + ruído),
 *    ou lido por síntese de voz do próprio navegador a partir de textos
 *    fictícios definidos em /data/transcripts.ts.
 *
 * SILÊNCIO TOTAL: a simulação foi para uma apresentação sem som nenhum, então
 * SOM_LIGADO está desligado. A chave corta o áudio na raiz — nenhum contexto é
 * criado e nenhuma fala é disparada — e todas as chamadas espalhadas pelo
 * projeto viram operações vazias. Basta virar a chave para o som voltar.
 */
const SOM_LIGADO = false;

type Ctx = AudioContext & { __nexus?: boolean };

class NexusAudio {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private bedGain: GainNode | null = null;
  private bedSource: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  enabled = false;
  volume = 0.7;
  /** Ritmo da fala fictícia — acelerado no modo demonstração. */
  rate = 1.06;
  /** Enquanto verdadeiro, a voz da central não fala por cima da chamada. */
  chamadaEmCurso = false;
  private speaking: SpeechSynthesisUtterance | null = null;

  /* motor do minijogo de direção — sintetizado, nada de arquivo de áudio */
  private motor: {
    osc1: OscillatorNode;
    osc2: OscillatorNode;
    sub: OscillatorNode;
    filtro: BiquadFilterNode;
    ganho: GainNode;
    vento: AudioBufferSourceNode;
    ganhoVento: GainNode;
    ganhoPneu: GainNode;
    pneu: AudioBufferSourceNode;
  } | null = null;

  private sirene: {
    osc: OscillatorNode;
    osc2: OscillatorNode;
    lfo: OscillatorNode;
    ganho: GainNode;
  } | null = null;

  private vozes: SpeechSynthesisVoice[] = [];
  private vozesProntas = false;

  /**
   * As vozes do navegador carregam de forma assíncrona: sem esperar pelo
   * evento `voiceschanged`, a primeira fala sai sem voz em português.
   */
  prepararVozes() {
    if (!SOM_LIGADO) return;
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const carregar = () => {
      const v = window.speechSynthesis.getVoices();
      if (v.length) {
        this.vozes = v;
        this.vozesProntas = true;
      }
    };
    carregar();
    window.speechSynthesis.addEventListener?.('voiceschanged', carregar);
  }

  private escolherVoz(preferirGrave: boolean) {
    if (!this.vozesProntas) this.prepararVozes();
    const pt = this.vozes.filter((v) => /^pt/i.test(v.lang));
    const lista = pt.length ? pt : this.vozes;
    if (!lista.length) return null;
    // alterna entre vozes disponíveis para as duas "vozes" da comunicação
    const idx = preferirGrave ? 0 : Math.min(1, lista.length - 1);
    return lista[idx];
  }

  private ensure(): Ctx | null {
    if (!SOM_LIGADO) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC() as Ctx;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);

      // buffer de ruído reutilizável (2s)
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setEnabled(v: boolean) {
    this.enabled = SOM_LIGADO && v;
    if (!v) {
      this.stopBed();
      this.stopVoice();
      this.motorParar();
      this.sireneDesligar();
    } else {
      this.ensure();
    }
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx!.currentTime, 0.05);
  }

  /* ---------------- primitivas ---------------- */

  private noiseNode(ctx: Ctx) {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer!;
    src.loop = true;
    return src;
  }

  private beep(freq: number, dur: number, type: OscillatorType = 'square', gain = 0.14, delay = 0) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Estalo de "squelch" de rádio fictício. */
  private squelch(delay = 0, gain = 0.12) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const src = this.noiseNode(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 0.2);
  }

  /* ---------------- sons de interface ---------------- */

  uiTick() {
    this.beep(1400, 0.035, 'square', 0.035);
  }
  uiClick() {
    this.beep(760, 0.05, 'square', 0.06);
    this.beep(1180, 0.04, 'square', 0.035, 0.035);
  }
  uiOpen() {
    this.beep(420, 0.07, 'triangle', 0.07);
    this.beep(680, 0.09, 'triangle', 0.055, 0.06);
  }
  uiClose() {
    this.beep(560, 0.06, 'triangle', 0.05);
    this.beep(320, 0.09, 'triangle', 0.05, 0.05);
  }
  boot() {
    this.beep(220, 0.4, 'sine', 0.09);
    this.beep(330, 0.5, 'sine', 0.06, 0.12);
    this.beep(440, 0.7, 'sine', 0.05, 0.26);
  }
  alert() {
    this.beep(880, 0.11, 'square', 0.13);
    this.beep(660, 0.11, 'square', 0.13, 0.14);
    this.beep(880, 0.16, 'square', 0.13, 0.28);
  }
  dispatchConfirm() {
    this.squelch(0, 0.09);
    this.beep(520, 0.08, 'square', 0.09, 0.08);
    this.beep(780, 0.08, 'square', 0.09, 0.16);
    this.beep(1040, 0.18, 'square', 0.09, 0.24);
  }
  arrival() {
    this.beep(660, 0.1, 'triangle', 0.1);
    this.beep(990, 0.1, 'triangle', 0.1, 0.1);
    this.beep(1320, 0.26, 'triangle', 0.1, 0.2);
  }
  radarPing() {
    this.beep(1760, 0.05, 'sine', 0.045);
  }
  detect() {
    this.beep(1200, 0.05, 'sine', 0.06);
    this.beep(1600, 0.05, 'sine', 0.05, 0.06);
  }
  /** Início da missão fictícia. */
  missaoInicio() {
    this.beep(180, 0.5, 'sawtooth', 0.07);
    this.beep(240, 0.4, 'sine', 0.06, 0.18);
    this.beep(360, 0.6, 'sine', 0.055, 0.36);
  }
  /** Missão fictícia concluída. */
  missaoFim() {
    this.beep(523, 0.14, 'triangle', 0.1);
    this.beep(659, 0.14, 'triangle', 0.1, 0.14);
    this.beep(784, 0.14, 'triangle', 0.1, 0.28);
    this.beep(1046, 0.4, 'triangle', 0.11, 0.42);
  }
  /** Marcador de aproximação durante a perseguição fictícia. */
  aproximacao(intensidade: number) {
    this.beep(700 + intensidade * 700, 0.05, 'square', 0.04);
  }

  /* ---------------- leito de rádio simulado ---------------- */

  startBed() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master || this.bedSource) return;
    const src = this.noiseNode(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 380;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.05, ctx.currentTime, 0.4);

    // leve modulação de interferência
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.23;
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start();

    src.connect(hp).connect(bp).connect(g).connect(this.master);
    src.start();
    this.bedSource = src;
    this.bedGain = g;
    this.squelch(0.05, 0.1);
  }

  /* ---------------- motor do veículo fictício ---------------- */

  /**
   * Liga o motor: duas serras levemente desafinadas passando por um
   * passa-baixa, mais um sub para o peso e um ruído de vento. A altura
   * acompanha o giro, então a marcha se ouve.
   */
  motorLigar() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master || this.motor) return;

    const ganho = ctx.createGain();
    ganho.gain.value = 0;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 700;
    filtro.Q.value = 3.2;
    filtro.connect(ganho).connect(this.master);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 60;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 60.7;
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 30;
    const gSub = ctx.createGain();
    gSub.gain.value = 0.5;
    osc1.connect(filtro);
    osc2.connect(filtro);
    sub.connect(gSub).connect(filtro);
    osc1.start();
    osc2.start();
    sub.start();

    // vento: ruído filtrado que cresce com a velocidade
    const vento = this.noiseNode(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const ganhoVento = ctx.createGain();
    ganhoVento.gain.value = 0;
    vento.connect(hp).connect(ganhoVento).connect(this.master);
    vento.start();

    // pneu cantando na derrapagem
    const pneu = this.noiseNode(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 5;
    const ganhoPneu = ctx.createGain();
    ganhoPneu.gain.value = 0;
    pneu.connect(bp).connect(ganhoPneu).connect(this.master);
    pneu.start();

    this.motor = { osc1, osc2, sub, filtro, ganho, vento, ganhoVento, pneu, ganhoPneu };
    ganho.gain.setTargetAtTime(0.05, ctx.currentTime, 0.4);
  }

  /** giro e carga vão de 0 a 1; `derrapando` acende o rangido do pneu. */
  motorAtualizar(giro: number, marcha: number, carga: number, derrapando: boolean) {
    if (!this.motor || !this.ctx) return;
    const agora = this.ctx.currentTime;
    const m = this.motor;
    // cada marcha sobe um degrau de altura; o giro varre dentro da marcha
    const base = 46 + marcha * 8;
    const f = base + giro * 118;
    m.osc1.frequency.setTargetAtTime(f, agora, 0.06);
    m.osc2.frequency.setTargetAtTime(f * 1.012, agora, 0.06);
    m.sub.frequency.setTargetAtTime(f * 0.5, agora, 0.06);
    m.filtro.frequency.setTargetAtTime(420 + giro * 1500 + carga * 500, agora, 0.08);
    m.ganho.gain.setTargetAtTime(0.035 + carga * 0.05, agora, 0.12);
    m.ganhoVento.gain.setTargetAtTime(giro * 0.035, agora, 0.2);
    m.ganhoPneu.gain.setTargetAtTime(derrapando ? 0.05 : 0, agora, derrapando ? 0.04 : 0.18);
  }

  /* ---------------- sirene ---------------- */

  /**
   * Sirene de duas vozes: um oscilador principal cuja altura é varrida por um
   * LFO triangular lento (o "uó-uó" contínuo) e um segundo desafinado por
   * cima, para o som ter corpo. Passa por um passa-banda para não estourar.
   */
  sireneLigar() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master || this.sirene) return;

    const ganho = ctx.createGain();
    ganho.gain.value = 0;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 1100;
    banda.Q.value = 0.9;
    banda.connect(ganho).connect(this.master);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 700;
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 700;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    osc.connect(banda);
    osc2.connect(g2).connect(banda);

    // a varredura de altura: é ela que faz o desenho da sirene
    const lfo = ctx.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.value = 0.62;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 330;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    lfoG.connect(osc2.frequency);

    osc.start();
    osc2.start();
    lfo.start();
    this.sirene = { osc, osc2, lfo, ganho };
    ganho.gain.setTargetAtTime(0.055, ctx.currentTime, 0.25);
  }

  sireneDesligar() {
    const s = this.sirene;
    if (!s || !this.ctx) return;
    this.sirene = null;
    s.ganho.gain.setTargetAtTime(0, this.ctx.currentTime, 0.18);
    setTimeout(() => {
      try {
        s.osc.stop();
        s.osc2.stop();
        s.lfo.stop();
      } catch {
        /* já parou */
      }
    }, 500);
  }

  motorParar() {
    const m = this.motor;
    if (!m || !this.ctx) return;
    this.motor = null;
    m.ganho.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    m.ganhoVento.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    m.ganhoPneu.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    setTimeout(() => {
      try {
        m.osc1.stop();
        m.osc2.stop();
        m.sub.stop();
        m.vento.stop();
        m.pneu.stop();
      } catch {
        /* já parou */
      }
    }, 400);
  }

  stopBed() {
    if (this.bedSource && this.ctx && this.bedGain) {
      this.bedGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
      const src = this.bedSource;
      setTimeout(() => {
        try {
          src.stop();
        } catch {
          /* já parado */
        }
      }, 400);
      this.squelch(0, 0.07);
    }
    this.bedSource = null;
    this.bedGain = null;
  }

  /**
   * "Voz" da comunicação FICTÍCIA.
   * Usa a síntese de voz do navegador (texto fictício → fala). Se não houver
   * vozes disponíveis, cai para um mumble sintetizado com envelope de sílabas.
   */
  speak(texto: string, onEnd?: () => void, opts: { grave?: boolean; pitch?: number; rate?: number } = {}) {
    if (!SOM_LIGADO) {
      onEnd?.();
      return;
    }
    if (!this.enabled) {
      onEnd?.();
      return;
    }
    this.squelch(0, 0.08);
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    if (synth) {
      try {
        const u = new SpeechSynthesisUtterance(texto);
        const voz = this.escolherVoz(opts.grave ?? true);
        if (voz) u.voice = voz;
        u.lang = 'pt-BR';
        u.rate = opts.rate ?? this.rate;
        u.pitch = opts.pitch ?? 0.82;
        u.volume = Math.min(1, this.volume);
        u.onend = () => {
          this.speaking = null;
          this.squelch(0, 0.05);
          onEnd?.();
        };
        u.onerror = () => {
          this.speaking = null;
          onEnd?.();
        };
        this.speaking = u;
        synth.speak(u);
        return;
      } catch {
        /* fallback abaixo */
      }
    }
    this.mumble(texto.length);
    onEnd?.();
  }

  /**
   * Voz da CENTRAL — usada nas transições da narrativa (nova ocorrência,
   * início e fim de missão). Texto fictício, sintetizado pelo navegador.
   */
  narrar(texto: string, opts: { comBip?: boolean } = {}) {
    if (!SOM_LIGADO) return;
    // durante uma comunicação simulada só se ouve a chamada: a central cala
    if (!this.enabled || this.chamadaEmCurso) return;
    if (opts.comBip !== false) {
      this.beep(1180, 0.05, 'sine', 0.05);
      this.beep(1560, 0.05, 'sine', 0.045, 0.06);
    }
    // fala da central: mais firme e um pouco mais aguda que as vozes do rádio
    window.setTimeout(() => this.speak(texto, undefined, { grave: false, pitch: 1.0, rate: this.rate * 1.02 }), 160);
  }

  stopVoice() {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    this.speaking = null;
  }

  /** Fallback: rajadas filtradas que lembram voz em rádio, sem conteúdo algum. */
  private mumble(chars: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const silabas = Math.max(3, Math.round(chars / 4));
    let t = ctx.currentTime;
    for (let i = 0; i < silabas; i++) {
      const dur = 0.07 + Math.random() * 0.09;
      const src = this.noiseNode(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 320 + Math.random() * 900;
      bp.Q.value = 5 + Math.random() * 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
      t += dur + 0.02 + Math.random() * 0.05;
    }
  }
}

export const audio = new NexusAudio();

/** Acesso pelo console do navegador, como o __sim — útil para depurar o som. */
if (typeof window !== 'undefined') {
  (window as unknown as { __audio?: NexusAudio }).__audio = audio;
}
