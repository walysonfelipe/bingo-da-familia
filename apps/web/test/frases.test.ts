import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { PERSONAGENS } from "@bingo/regras";
import { documento } from "../falas.ts";
import { BORDOES, FALAS, falaDe, falaDoBordao, falaDoNumero, fraseDaBola, juntar, motivo, type Momento, oQueFalta } from "../src/frases.ts";
import { ARQUIVO, VOLTA } from "../src/musica.ts";
import vozes from "../src/vozes.json" with { type: "json" };

test("cada uma das 75 bolas tem a sua brincadeira, sem repetir", () => {
  assert.equal(BORDOES.length, 75);
  assert.equal(new Set(BORDOES).size, 75);
  assert.equal(fraseDaBola(22), "Letra I. 22. Dois patinhos na lagoa!");
  assert.equal(fraseDaBola(67), "Letra O. 67. Six seven!");
});

test("todo personagem tem a sua imagem", () => {
  for (const { arquivo } of PERSONAGENS) assert.ok(existsSync(new URL(`../public/personagens/${arquivo}.webp`, import.meta.url)), arquivo);
});

test("nenhuma fala cita um personagem", () => {
  const tudo = [...BORDOES, ...Object.values(FALAS).flat()].join(" ");
  for (const { nome } of PERSONAGENS) assert.ok(!tudo.includes(nome), nome);
});

test("as opções de uma fala se revezam", () => {
  const [a, b] = [falaDe("quina"), falaDe("quina")];
  assert.notEqual(a.texto, b.texto);
  assert.deepEqual(falaDe("quina"), a);
});

test("toda fala tem a sua gravação, com o texto em dia", () => {
  const gravadas: Record<string, { texto: string }> = vozes;
  const bolas = BORDOES.flatMap((_, i) => [falaDoNumero(i + 1), falaDoBordao(i + 1)]);
  const momentos = (Object.keys(FALAS) as Momento[]).flatMap((m) => FALAS[m].map((texto, i) => ({ clipe: `${m}-${i + 1}`, texto })));
  for (const { clipe, texto } of [...bolas, ...momentos]) {
    assert.equal(gravadas[clipe]?.texto, texto, clipe);
    assert.ok(existsSync(new URL(`../public/vozes/${clipe}.mp3`, import.meta.url)), clipe);
  }
});

test("a lista em docs/falas.md está em dia", () => {
  assert.equal(readFileSync(new URL("../../../docs/falas.md", import.meta.url), "utf8"), documento, "rode npm run falas");
});

test("a música de fundo existe e tem um trecho para repetir", () => {
  assert.ok(existsSync(new URL(`../public${ARQUIVO}`, import.meta.url)));
  assert.ok(VOLTA.fim > VOLTA.inicio);
});

test("os nomes são juntados em português", () => {
  assert.equal(juntar(["Ana"]), "Ana");
  assert.equal(juntar(["Ana", "Beto", "Caio"]), "Ana, Beto e Caio");
});

test("o motivo diz por que a cartela não bateu", () => {
  assert.equal(motivo({ bateu: false, faltam: 1, naoSairam: [] }), "Falta 1 número");
  assert.equal(motivo({ bateu: false, faltam: 2, naoSairam: [12] }), "Faltam 2 números. O 12 ainda não saiu");
  assert.equal(motivo({ bateu: false, faltam: 2, naoSairam: [12, 40] }), "Faltam 2 números. 12 e 40 ainda não saíram");
});

test("o que falta diz o número e o lugar", () => {
  const c = (onde: any, ...abertos: number[]) => ({ onde, abertos, caminho: abertos });
  const linha = { tipo: "linha", numero: 2 }, coluna = { tipo: "coluna", numero: 4 }, diagonal = { tipo: "diagonal" };
  assert.equal(oQueFalta([c(linha, 48)], 1, "quina"), "Só falta G-48 na 2ª linha!");
  assert.equal(oQueFalta([c(coluna, 48, 50)], 1, "quadra"), "Só falta G-48 ou G-50 na coluna G!");
  assert.equal(oQueFalta([c(coluna, 48), c(diagonal, 5)], 1, "quina"), "Só falta G-48 na coluna G ou B-5 na diagonal!");
  assert.equal(oQueFalta([c(linha, 1, 2), c(diagonal, 3, 4)], 1, "quadra"), "Só falta 1 na 2ª linha ou na diagonal!");
  assert.equal(oQueFalta([c(diagonal, 1, 2), c(diagonal, 3, 4)], 1, "quadra"), "Só falta 1 em uma das diagonais!");
  assert.equal(oQueFalta([c(linha, 1), c(coluna, 2), c(diagonal, 3)], 1, "quina"), "Só falta 1! Serve qualquer um dos 3 que piscam");
  assert.equal(oQueFalta([c(linha, 70), c(coluna, 70), c(diagonal, 55)], 1, "quina"), "Só falta O-70 ou G-55!");
  assert.equal(oQueFalta([c(linha, 70), c(coluna, 70)], 1, "quina"), "Só falta O-70: fecha na 2ª linha e na coluna G!");
  assert.equal(oQueFalta([c(null, 34)], 1, "l"), "Só falta N-34 para o L!");
  assert.equal(oQueFalta([c(linha, 1, 2)], 2, "quina"), "Faltam 2 para a quina na 2ª linha");
  assert.equal(oQueFalta([c(linha, 1, 2), c(coluna, 3, 4)], 2, "quina"), "Faltam 2 para a quina");
});
