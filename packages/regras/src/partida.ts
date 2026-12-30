import { aleatorioSeguro, embaralhar, type Aleatorio } from "./aleatorio.ts";
import { TOTAL_BOLAS, numerosDaCartela, type Cartela } from "./cartela.ts";

export const ETAPAS = ["quadra", "quina", "l", "cheia"] as const;
export type Etapa = (typeof ETAPAS)[number];

export const PONTOS: Record<Etapa, number> = { quadra: 100, quina: 200, l: 300, cheia: 500 };

export interface Participante {
  id: string;
  cartela: Cartela;
}

export interface Vitoria {
  etapa: Etapa;
  bola: number;
  jogadorIds: string[];
  /** Pontos que cada ganhador recebe. */
  pontos: number;
}

export interface Partida {
  participantes: Participante[];
  sorteadas: number[];
  /** null quando a partida terminou. */
  etapa: Etapa | null;
  vitorias: Vitoria[];
}

export const sortearOrdem = (aleatorio: Aleatorio = aleatorioSeguro): number[] =>
  embaralhar(Array.from({ length: TOTAL_BOLAS }, (_, i) => i + 1), aleatorio);

const CINCO = [0, 1, 2, 3, 4];

/** As 12 linhas possíveis: 5 horizontais, 5 verticais e 2 diagonais. */
export const linhasDaCartela = (cartela: Cartela): (number | null)[][] => [
  ...cartela,
  ...CINCO.map((c) => cartela.map((linha) => linha[c]!)),
  CINCO.map((i) => cartela[i]![i]!),
  CINCO.map((i) => cartela[i]![4 - i]!),
];

/** O L: a coluna B inteira mais a linha de baixo inteira (9 números). */
export const numerosDoL = (cartela: Cartela): number[] => [
  ...cartela.map((linha) => linha[0]!),
  ...cartela[4]!.slice(1).map((n) => n!),
];

/** Quantas bolas faltam para a cartela completar a etapa. O centro livre já vale como marcado. */
export function faltam(cartela: Cartela, sorteadas: ReadonlySet<number>, etapa: Etapa): number {
  const abertas = (numeros: (number | null)[]) =>
    numeros.filter((n) => n !== null && !sorteadas.has(n)).length;
  if (etapa === "cheia") return abertas(numerosDaCartela(cartela));
  if (etapa === "l") return abertas(numerosDoL(cartela));
  const melhor = Math.min(...linhasDaCartela(cartela).map(abertas));
  return etapa === "quina" ? melhor : Math.max(0, melhor - 1);
}

/** Onde a pessoa está mais perto de fechar. */
export interface Chance {
  /** null no L e na cartela cheia, que não são uma linha só. */
  onde: { tipo: "linha" | "coluna"; numero: number } | { tipo: "diagonal" } | null;
  /** Os números do caminho; null é o centro livre. */
  caminho: (number | null)[];
  /** Os que ainda não foram marcados. Na quadra, sobra um: qualquer um deles serve. */
  abertos: number[];
}

/** Os caminhos empatados com o menor número de bolas faltando (ver `faltam`). */
export function chances(cartela: Cartela, marcadas: ReadonlySet<number>, etapa: Etapa): Chance[] {
  const chance = (caminho: (number | null)[], onde: Chance["onde"]): Chance =>
    ({ onde, caminho, abertos: caminho.filter((n): n is number => n !== null && !marcadas.has(n)) });
  if (etapa === "cheia") return [chance(cartela.flat(), null)];
  if (etapa === "l") return [chance(numerosDoL(cartela), null)];
  const todas = linhasDaCartela(cartela).map((linha, i) =>
    chance(linha, i < 5 ? { tipo: "linha", numero: i + 1 } : i < 10 ? { tipo: "coluna", numero: i - 4 } : { tipo: "diagonal" }));
  const melhor = Math.min(...todas.map((x) => x.abertos.length));
  return todas.filter((x) => x.abertos.length === melhor);
}

export function criarPartida(participantes: Participante[]): Partida {
  if (participantes.length === 0) throw new Error("A partida precisa de jogadores");
  if (new Set(participantes.map((p) => p.id)).size !== participantes.length)
    throw new Error("Há jogadores com o mesmo id");
  return { participantes, sorteadas: [], etapa: "quadra", vitorias: [] };
}

/** Aplica uma bola. Ninguém vence sozinho: é preciso gritar bingo e a cartela ser conferida. */
export function cantarBola(partida: Partida, bola: number): Partida {
  if (partida.etapa === null) throw new Error("A partida já terminou");
  if (!Number.isInteger(bola) || bola < 1 || bola > TOTAL_BOLAS) throw new Error(`Bola inválida: ${bola}`);
  if (partida.sorteadas.includes(bola)) throw new Error(`Bola repetida: ${bola}`);
  return { ...partida, sorteadas: [...partida.sorteadas, bola] };
}

export interface Veredito {
  bateu: boolean;
  /** Quantos números faltavam para a etapa. */
  faltam: number;
  /** Marcados na cartela sem terem sido sorteados. */
  naoSairam: number[];
}

/** Só vale o número que o jogador marcou e que já saiu. */
export const marcasValidas = (marcadas: Iterable<number>, sorteadas: readonly number[]): Set<number> => {
  const saiu = new Set(sorteadas);
  return new Set([...marcadas].filter((n) => saiu.has(n)));
};

/** Confere um grito de bingo contra a etapa que está valendo. */
export function conferir(cartela: Cartela, marcadas: Iterable<number>, sorteadas: readonly number[], etapa: Etapa): Veredito {
  const todas = [...marcadas];
  const validas = marcasValidas(todas, sorteadas);
  const falta = faltam(cartela, validas, etapa);
  return { bateu: falta === 0, faltam: falta, naoSairam: todas.filter((n) => !validas.has(n)).sort((a, b) => a - b) };
}

/** Fecha a etapa atual com os ganhadores e abre a seguinte. */
export function vencerEtapa(partida: Partida, jogadorIds: string[]): Partida {
  const { etapa } = partida;
  if (etapa === null) throw new Error("A partida já terminou");
  const bola = partida.sorteadas.at(-1);
  if (bola === undefined || jogadorIds.length === 0) throw new Error("A etapa precisa de bola e de ganhador");
  const vitoria: Vitoria = { etapa, bola, jogadorIds, pontos: Math.ceil(PONTOS[etapa] / jogadorIds.length) };
  return { ...partida, etapa: ETAPAS[ETAPAS.indexOf(etapa) + 1] ?? null, vitorias: [...partida.vitorias, vitoria] };
}

/** Os números que formaram a vitória, para destacar na cartela. */
export function numerosVencedores(cartela: Cartela, sorteadas: ReadonlySet<number>, etapa: Etapa): number[] {
  if (etapa === "cheia") return numerosDaCartela(cartela);
  if (etapa === "l") return numerosDoL(cartela);
  const permitidas = etapa === "quina" ? 0 : 1;
  const marcados = (linha: (number | null)[]) => linha.filter((n): n is number => n !== null && sorteadas.has(n));
  const linha = linhasDaCartela(cartela).find(
    (l) => l.filter((n) => n !== null).length - marcados(l).length <= permitidas,
  );
  return linha ? marcados(linha) : [];
}
