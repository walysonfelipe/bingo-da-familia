import { aleatorioSeguro, embaralhar, type Aleatorio } from "./aleatorio.ts";

export const LETRAS = ["B", "I", "N", "G", "O"] as const;
export type Letra = (typeof LETRAS)[number];

export const TOTAL_BOLAS = 75;

/** 5 linhas por 5 colunas (B, I, N, G, O); null é o centro livre. */
export type Cartela = (number | null)[][];

/** Números de cada coluna: B 1-15, I 16-30, N 31-45, G 46-60, O 61-75. */
export const FAIXAS: readonly number[][] = LETRAS.map((_, c) =>
  Array.from({ length: 15 }, (_, i) => c * 15 + i + 1),
);

export const letraDaBola = (bola: number): Letra => LETRAS[Math.floor((bola - 1) / 15)]!;

/** Ex.: 14 vira "B-14". */
export const nomeDaBola = (bola: number): string => `${letraDaBola(bola)}-${bola}`;

export function gerarCartela(aleatorio: Aleatorio = aleatorioSeguro): Cartela {
  const colunas = FAIXAS.map((faixa) => embaralhar(faixa, aleatorio).slice(0, 5));
  return [0, 1, 2, 3, 4].map((l) =>
    colunas.map((coluna, c) => (l === 2 && c === 2 ? null : coluna[l]!)),
  );
}

/** Os 24 números da cartela, sem o centro livre. */
export const numerosDaCartela = (cartela: Cartela): number[] =>
  cartela.flat().filter((n): n is number => n !== null);

/** Mesma chave = mesmos 24 números. */
export const chaveDaCartela = (cartela: Cartela): string =>
  numerosDaCartela(cartela).sort((a, b) => a - b).join("-");

/** Gera uma cartela por jogador, sem repetição. */
export function gerarCartelas(quantidade: number, aleatorio: Aleatorio = aleatorioSeguro): Cartela[] {
  const porChave = new Map<string, Cartela>();
  while (porChave.size < quantidade) {
    const cartela = gerarCartela(aleatorio);
    porChave.set(chaveDaCartela(cartela), cartela);
  }
  return [...porChave.values()];
}
