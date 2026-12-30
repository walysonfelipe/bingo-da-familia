/** Música de fundo da partida. */
export const ARQUIVO = "/musica/bingo-hall-fever.mp3";
/** Trecho que se repete, em segundos: 34 compassos inteiros, sem a contagem do começo nem o silêncio do fim. */
export const VOLTA = { inicio: 1.900, fim: 64.678 };

let pronta: Promise<AudioBuffer> | null = null;
function carregar(ctx: AudioContext): Promise<AudioBuffer> {
  pronta ??= fetch(ARQUIVO).then(async (r) => {
    if (!r.ok) throw new Error(`música: ${r.status}`);
    return ctx.decodeAudioData(await r.arrayBuffer());
  });
  pronta.catch(() => (pronta = null));
  return pronta;
}

/** De onde continuar depois de uma pausa. */
let posicao = 0;

/** Toca em volta, sem fim, até parar. */
export class Musica {
  private ctx: AudioContext;
  private saida: GainNode;
  private som: AudioBufferSourceNode | null = null;
  private comecou = 0;
  private parada = false;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.saida = ctx.createGain();
    this.saida.gain.value = 0;
    this.saida.connect(ctx.destination);
    // Sem a música, o jogo segue normalmente.
    carregar(ctx).then((buffer) => this.tocar(buffer), (erro) => console.warn(erro));
  }

  private tocar(buffer: AudioBuffer): void {
    if (this.parada) return;
    this.som = this.ctx.createBufferSource();
    this.som.buffer = buffer;
    this.som.loop = true;
    this.som.loopStart = VOLTA.inicio;
    this.som.loopEnd = VOLTA.fim;
    this.som.connect(this.saida);
    this.comecou = this.ctx.currentTime - posicao;
    this.som.start(0, posicao);
  }

  volume(v: number): void {
    this.saida.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
  }

  parar(): void {
    this.parada = true;
    if (this.som) {
      const tocado = this.ctx.currentTime - this.comecou;
      posicao = tocado < VOLTA.fim ? tocado : VOLTA.inicio + ((tocado - VOLTA.inicio) % (VOLTA.fim - VOLTA.inicio));
    }
    this.volume(0);
    setTimeout(() => {
      this.som?.stop();
      this.saida.disconnect();
    }, 800);
  }
}
