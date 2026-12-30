import { useSyncExternalStore } from "react";

/** Efeitos do celular do jogador. O telão nunca chama `prepararSons`, então ali tudo isto fica mudo. */
const ARQUIVOS = import.meta.glob<string>("./sons/*.{mp3,wav}", { eager: true, query: "?url", import: "default" });
const ENDERECOS = new Map(Object.entries(ARQUIVOS).map(([caminho, url]) => [caminho.replace(/^.*\/|\.\w+$/g, ""), url]));

export type Som =
  | "toque" | "escolher" | "marcar" | "desmarcar" | "abrir" | "fechar" | "sugar" | "bola" | "cartela" | "pronto" | "voltar"
  | "chegou" | "saiu" | "alguem-pronto" | "todos" | "comecou" | "quase" | "fechou" | "grito" | "gritaram" | "lupa"
  | "bateu" | "nao-bateu" | "venci" | "venceram" | "placar" | "erro" | "ligado";

/** Passado este tempo, o som já não combina com o que está na tela e é descartado. */
const VALIDADE = 400;
const GUARDADO = "bingo-som";

/** null: ainda não respondeu. */
let escolha: boolean | null = null;
let audio: AudioContext | null = null;
const prontos = new Map<string, Promise<AudioBuffer>>();
const ouvintes = new Set<() => void>();

function abrir(): AudioContext {
  if (audio) return audio;
  // No iPhone, sem isto a chave de silencioso do lado do aparelho cala o jogo.
  const sessao = (navigator as { audioSession?: { type: string } }).audioSession;
  if (sessao) sessao.type = "playback";
  const novo = (audio = new AudioContext({ latencyHint: "interactive" }));
  for (const [nome, url] of ENDERECOS) {
    const som = fetch(url).then((r) => r.arrayBuffer()).then((dados) => novo.decodeAudioData(dados));
    som.catch(() => {});
    prontos.set(nome, som);
  }
  return novo;
}

export function som(nome: Som, { tom = 1, validade = VALIDADE } = {}): void {
  if (!escolha) return;
  const saida = abrir();
  const pedido = performance.now();
  // Fora de um toque, o iPhone segura o resume até o próximo: aí o som já venceu.
  void Promise.all([prontos.get(nome), saida.state === "running" ? null : saida.resume()]).then(([dados]) => {
    if (!dados || !escolha || performance.now() - pedido > validade) return;
    const fonte = saida.createBufferSource();
    fonte.buffer = dados;
    fonte.playbackRate.value = tom;
    fonte.connect(saida.destination);
    fonte.start();
  }).catch(() => {});
}

export function escolherSom(ligar: boolean): void {
  escolha = ligar;
  try { localStorage.setItem(GUARDADO, ligar ? "sim" : "nao"); } catch { /* aba privada: pergunta de novo na próxima vez */ }
  // Chamado dentro do toque da pessoa: é o que libera o áudio no iPhone.
  if (ligar) som("ligado", { validade: 3000 });
  ouvintes.forEach((f) => f());
}

/** O botão de som. Depois de recarregar a página, o áudio ainda está preso: o primeiro toque solta, em vez de desligar. */
export const alternarSom = () => escolherSom(!escolha || audio?.state !== "running");

export const useSom = () => useSyncExternalStore((f) => (ouvintes.add(f), () => ouvintes.delete(f)), () => escolha);

/** Liga os sons dos toques. Cada botão pode escolher o seu com data-som; vazio é silêncio, porque a ação já tem um. */
export function prepararSons(): void {
  try {
    const guardado = localStorage.getItem(GUARDADO);
    if (guardado) escolha = guardado === "sim";
  } catch { /* sem armazenamento: vai perguntar */ }
  if (escolha) abrir();
  // Na descida, antes de o React mudar o botão. "click" vale como toque no iPhone; "pointerdown" não.
  document.addEventListener("click", (e) => {
    if (!escolha) return;
    if (audio && audio.state !== "running") void audio.resume();
    const alvo = (e.target as Element | null)?.closest?.<HTMLElement>("button:enabled, summary");
    const nome = alvo && (alvo.dataset.som ?? "toque");
    // Uma pequena variação deixa os toques seguidos menos mecânicos.
    if (nome) som(nome as Som, { tom: nome === "marcar" ? 0.94 + Math.random() * 0.14 : 1 });
  }, true);
}
