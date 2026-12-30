import assert from "node:assert/strict";
import { FAIXAS, gerarCartela, numerosDaCartela } from "../src/index.ts";

/** Os arquivos cartelas-1 a 4 rodam em paralelo e somam 100 mil cartelas. */
export function verificarCartelas(quantidade: number): void {
  for (let i = 0; i < quantidade; i++) {
    const c = gerarCartela();
    const ok =
      c.length === 5 &&
      new Set(numerosDaCartela(c)).size === 24 &&
      c.every(
        (linha, l) =>
          linha.length === 5 &&
          linha.every((n, col) => (l === 2 && col === 2 ? n === null : n !== null && FAIXAS[col]!.includes(n))),
      );
    if (!ok) assert.fail(JSON.stringify(c));
  }
}
