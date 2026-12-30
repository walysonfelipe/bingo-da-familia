/** Devolve um inteiro de 0 até max - 1. */
export type Aleatorio = (max: number) => number;

/** Aleatório seguro. Rejeita a sobra do intervalo para não favorecer números. */
export const aleatorioSeguro: Aleatorio = (max) => {
  const limite = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0]! >= limite);
  return buffer[0]! % max;
};

/** Fisher-Yates; não altera a lista original. */
export function embaralhar<T>(lista: readonly T[], aleatorio: Aleatorio = aleatorioSeguro): T[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = aleatorio(i + 1);
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}
