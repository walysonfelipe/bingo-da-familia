import type { DoCliente, Estado } from "@bingo/regras";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { GANHOU, falaDe, falaDoBordao, falaDoNumero, type Fala } from "./frases.ts";
import { Musica } from "./musica.ts";
import gravadas from "./vozes.json" with { type: "json" };

/** Prefere uma voz brasileira instalada no computador, que funciona sem internet. */
function vozBrasileira(): SpeechSynthesisVoice | null {
  const vozes = speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").toLowerCase() === "pt-br");
  return vozes.find((v) => /luciana/i.test(v.name)) ?? vozes.find((v) => v.localService) ?? vozes[0] ?? null;
}

let falando = false;
const ouvintes = new Set<() => void>();
function ouvirFala(aviso: () => void): () => void {
  ouvintes.add(aviso);
  return () => void ouvintes.delete(aviso);
}
function avisar(agora: boolean): void {
  if (falando === agora) return;
  falando = agora;
  ouvintes.forEach((aviso) => aviso());
}
/** Verdadeiro enquanto o telão fala. */
export const useFalando = () => useSyncExternalStore(ouvirFala, () => falando);

const GRAVADAS: Record<string, { voz: string; texto: string }> = gravadas;
const gravacoes = new Map<string, Promise<AudioBuffer>>();
/** Baixa a gravação uma vez só. Se o texto mudou depois de gravado, ela não vale mais. */
function gravacao({ clipe, texto }: Fala): Promise<AudioBuffer> {
  if (GRAVADAS[clipe]?.texto !== texto) return Promise.reject(new Error(`sem gravação: ${clipe}`));
  let pronta = gravacoes.get(clipe);
  if (!pronta) {
    pronta = fetch(`/vozes/${clipe}.mp3`).then(async (r) => {
      if (!r.ok) throw new Error(`${clipe}: ${r.status}`);
      return contexto().decodeAudioData(await r.arrayBuffer());
    });
    pronta.catch(() => gravacoes.delete(clipe));
    gravacoes.set(clipe, pronta);
  }
  return pronta;
}

const PAUSA_ENTRE_VOZES = 0.12;
let vez = 0;
let tocando: AudioBufferSourceNode[] = [];
let limite: ReturnType<typeof setTimeout> | undefined;

/** Interrompe o que estiver sendo dito. Sem falas, só cala. */
function falar(falas: Fala[] = [], ritmo = 1): void {
  const minha = ++vez;
  clearTimeout(limite);
  tocando.forEach((som) => som.stop());
  tocando = [];
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  if (falas.length === 0) return avisar(false);
  const fim = () => {
    if (vez !== minha) return;
    clearTimeout(limite);
    avisar(false);
  };
  // Se o navegador não avisar que terminou, o jogo não pode ficar preso.
  limite = setTimeout(fim, 11_000);
  avisar(true);
  tocarGravadas(falas, ritmo, () => vez === minha, fim).catch(() => {
    if (vez === minha) falarComputador(falas.map((f) => f.texto).join(" "), ritmo * 1.1, fim);
  });
}

async function tocarGravadas(falas: Fala[], ritmo: number, vale: () => boolean, fim: () => void): Promise<void> {
  const audio = contexto();
  const sons = await Promise.all(falas.map(gravacao));
  // Página recarregada: o navegador só libera o som no primeiro toque.
  if (audio.state !== "running") await Promise.race([audio.resume(), new Promise((_, nao) => setTimeout(nao, 300))]);
  if (!vale()) return;
  let inicio = audio.currentTime + 0.05;
  tocando = sons.map((buffer) => {
    const som = audio.createBufferSource();
    som.buffer = buffer;
    som.playbackRate.value = ritmo;
    som.connect(audio.destination);
    som.start(inicio);
    inicio += buffer.duration / ritmo + PAUSA_ENTRE_VOZES;
    return som;
  });
  tocando.at(-1)!.onended = fim;
}

/** Reserva para fala sem gravação: a voz do próprio computador. */
function falarComputador(frase: string, ritmo: number, fim: () => void): void {
  if (!("speechSynthesis" in window)) return fim();
  const fala = new SpeechSynthesisUtterance(frase);
  fala.lang = "pt-BR";
  fala.voice = vozBrasileira();
  fala.rate = ritmo;
  fala.onend = fala.onerror = fim;
  speechSynthesis.speak(fala);
}

let audio: AudioContext | null = null;
function contexto(): AudioContext {
  audio ??= new AudioContext();
  void audio.resume();
  return audio;
}
function tocar(notas: number[], duracao: number): void {
  const audio = contexto();
  notas.forEach((hz, i) => {
    const inicio = audio.currentTime + i * duracao;
    const som = audio.createOscillator();
    const volume = audio.createGain();
    som.type = "triangle";
    som.frequency.value = hz;
    volume.gain.setValueAtTime(0.18, inicio);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + duracao * 2);
    som.connect(volume).connect(audio.destination);
    som.start(inicio);
    som.stop(inicio + duracao * 2);
  });
}

/** Volume da música: baixa enquanto alguém fala, para o número ser sempre ouvido. */
const VOLUME = { jogo: 0.2, festa: 0.32, analise: 0.07, fala: 0.045 };

/** Fundo musical do começo ao fim da partida; para na pausa. */
export function useMusica(estado: Estado | null, ligada: boolean): void {
  const fase = estado?.fase;
  const toca = ligada && !estado?.pausada && (fase === "sorteando" || fase === "conferindo" || fase === "comemorando");
  const musica = useRef<Musica | null>(null);
  useEffect(() => {
    if (!toca) return;
    const m = new Musica(contexto());
    musica.current = m;
    // Se a página foi recarregada, o navegador só libera o som no primeiro toque.
    const liberar = () => void contexto().resume();
    document.addEventListener("pointerdown", liberar);
    return () => {
      document.removeEventListener("pointerdown", liberar);
      musica.current = null;
      m.parar();
    };
  }, [toca]);
  useEffect(() => {
    if (!toca) return;
    const ajustar = () => {
      const base = fase === "comemorando" ? VOLUME.festa : fase === "conferindo" ? VOLUME.analise : VOLUME.jogo;
      musica.current?.volume(falando ? Math.min(base, VOLUME.fala) : base);
    };
    ajustar();
    return ouvirFala(ajustar);
  }, [toca, fase]);
}

/** Narra só o que é novo; ao recarregar a página, não repete o que já passou. */
export function useCantador(estado: Estado | null, ligado: boolean, enviar: (m: DoCliente) => void): void {
  const antes = useRef<Estado | null>(null);
  const avisados = useRef("");
  const comanda = estado?.comando === true;

  // O servidor segura a próxima bola até a fala terminar.
  useEffect(() => {
    if (comanda) return ouvirFala(() => enviar({ tipo: "fala", falando }));
  }, [comanda, enviar]);

  useEffect(() => {
    const velho = antes.current;
    antes.current = estado;
    if (!estado || !velho || !ligado) return;
    const { fase, etapa } = estado;
    const mudou = fase !== velho.fase;

    if (mudou && fase === "espera") return falar();
    if (mudou && fase === "fim") return falar([falaDe("fim")]);
    if (mudou && fase === "sorteando" && velho.fase !== "conferindo" && etapa) return falar([falaDe(etapa)]);
    if (estado.pausada !== velho.pausada && fase === "sorteando") return falar([falaDe(estado.pausada ? "pausa" : "volta")]);
    if (fase === "conferindo") {
      if (mudou) {
        tocar([880, 660, 880, 660], 0.12);
        return falar([falaDe("grito")]);
      }
      const saiuResultado = velho.pedidos.some((p) => p.veredito === null) && estado.pedidos.every((p) => p.veredito !== null);
      if (saiuResultado && !estado.pedidos.some((p) => p.veredito!.bateu)) falar([falaDe("naoBateu")]);
      return;
    }
    if (mudou && fase === "comemorando") {
      tocar([523, 659, 784, 1047, 784, 1047], 0.13);
      return falar([falaDe(GANHOU[estado.vitorias.at(-1)!.etapa])]);
    }
    if (estado.sorteadas.length !== velho.sorteadas.length + 1) return;

    tocar([740], 0.09);
    const bola = estado.sorteadas.at(-1)!;
    let brincadeira = falaDoBordao(bola);
    const chave = `${etapa}:${estado.jogadores.filter((j) => j.faltam === 1).map((j) => j.id).join()}`;
    if ((etapa === "l" || etapa === "cheia") && !chave.endsWith(":") && chave !== avisados.current) {
      // O suspense entra no lugar da brincadeira, para caber antes da próxima bola.
      brincadeira = falaDe("suspense");
      avisados.current = chave;
    }
    falar([falaDoNumero(bola), brincadeira], estado.velocidade === "rapido" ? 1.12 : 1);
  }, [estado, ligado]);

  useEffect(() => {
    if (!ligado) falar();
  }, [ligado]);
}
