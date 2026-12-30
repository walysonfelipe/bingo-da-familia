import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FAIXAS, PERSONAGENS, cantarBola, chances, chaveDaCartela, conferir, criarPartida, faltam, gerarCartela,
  gerarCartelas, nomeDaBola, numerosDoL, numerosVencedores, sortearOrdem, vencerEtapa, type Cartela, type Partida,
} from "../src/index.ts";

/** A cartela da imagem de referência. */
const A: Cartela = [
  [14, 20, 32, 52, 71],
  [10, 27, 42, 55, 64],
  [7, 23, null, 58, 69],
  [11, 28, 34, 56, 72],
  [15, 25, 33, 53, 66],
];
const B: Cartela = [
  [14, 20, 32, 52, 75],
  [1, 16, 31, 46, 61],
  [2, 17, null, 47, 62],
  [3, 18, 35, 48, 63],
  [4, 19, 36, 49, 65],
];
const so = (cartela: Cartela) => criarPartida([{ id: "a", cartela }]);
/** Canta e, como jogadores atentos, vence cada etapa assim que alguém fecha. */
const cantarEVencer = (p: Partida, bola: number) => {
  p = cantarBola(p, bola);
  while (p.etapa !== null) {
    const { etapa, sorteadas } = p;
    const ids = p.participantes.filter((x) => conferir(x.cartela, sorteadas, sorteadas, etapa).bateu).map((x) => x.id);
    if (ids.length === 0) break;
    p = vencerEtapa(p, ids);
  }
  return p;
};
const cantar = (p: Partida, bolas: number[]) => bolas.reduce(cantarEVencer, p);
const etapas = (p: Partida) => p.vitorias.map((v) => [v.etapa, v.bola]);

test("as faixas cobrem 1 a 75 sem repetir", () => {
  assert.deepEqual(FAIXAS.flat(), Array.from({ length: 75 }, (_, i) => i + 1));
});

test("cada bola tem a letra certa", () => {
  assert.deepEqual(
    [1, 15, 16, 30, 31, 45, 46, 60, 61, 75].map(nomeDaBola),
    ["B-1", "B-15", "I-16", "I-30", "N-31", "N-45", "G-46", "G-60", "O-61", "O-75"],
  );
});

test("cartelas da sala são únicas", () => {
  assert.equal(new Set(gerarCartelas(500).map(chaveDaCartela)).size, 500);
});

test("cartela repetida é descartada", () => {
  // Repete a mesma sequência aleatória nas duas primeiras cartelas.
  const gravados: number[] = [];
  gerarCartela((max) => (gravados.push(Math.floor(Math.random() * max)), gravados.at(-1)!));
  const fila = [...gravados, ...gravados];
  const cs = gerarCartelas(2, (max) => fila.shift() ?? Math.floor(Math.random() * max));
  assert.equal(fila.length, 0);
  assert.notEqual(chaveDaCartela(cs[0]!), chaveDaCartela(cs[1]!));
});

test("sorteio tem as 75 bolas sem repetir", () => {
  for (let i = 0; i < 1000; i++) {
    const o = sortearOrdem();
    assert.equal(o.length, 75);
    assert.deepEqual([...o].sort((a, b) => a - b), FAIXAS.flat());
  }
});

test("quadra, quina, L e cheia saem em ordem", () => {
  const p = cantar(so(A), [
    14, 20, 32, 52, 71, 10, 7, 11, 15, 25, 33, 53, 66, 27, 42, 55, 64, 23, 58, 69, 28, 34, 56, 72,
  ]);
  assert.deepEqual(etapas(p), [["quadra", 52], ["quina", 71], ["l", 66], ["cheia", 72]]);
  assert.deepEqual(p.vitorias.map((v) => v.pontos), [100, 200, 300, 500]);
  assert.equal(p.etapa, null);
  assert.throws(() => cantarBola(p, 1), /terminou/);
});

test("quina vale na horizontal, na vertical e nas duas diagonais", () => {
  for (const linha of [[14, 20, 32, 52, 71], [20, 27, 23, 28, 25], [14, 27, 56, 66], [71, 55, 28, 15]])
    assert.equal(faltam(A, new Set(linha), "quina"), 0);
});

test("o centro livre conta como marcado", () => {
  assert.deepEqual(etapas(cantar(so(A), [7, 23, 58, 69])), [["quadra", 58], ["quina", 69]]);
});

test("o L é a coluna B mais a linha de baixo", () => {
  assert.deepEqual(numerosDoL(A), [14, 10, 7, 11, 15, 25, 33, 53, 66]);
  assert.equal(faltam(A, new Set([14, 10, 7, 11, 15, 25, 33, 53, 71]), "l"), 1);
});

test("a mesma bola pode vencer quina e L", () => {
  const p = cantar(so(A), [14, 10, 7, 11, 25, 33, 53, 66, 15]);
  assert.deepEqual(etapas(p), [["quadra", 11], ["quina", 15], ["l", 15]]);
  assert.equal(p.etapa, "cheia");
});

test("os números vencedores são os que formaram a etapa", () => {
  assert.deepEqual(numerosVencedores(A, new Set([1, 14, 20, 32, 52]), "quadra"), [14, 20, 32, 52]);
  assert.deepEqual(numerosVencedores(A, new Set([7, 23, 58, 69, 14]), "quina"), [7, 23, 58, 69]);
});

test("números espalhados não formam quadra", () => {
  const p = cantar(so(A), [14, 42, 72, 25]);
  assert.equal(p.vitorias.length, 0);
  assert.equal(faltam(A, new Set(p.sorteadas), "quadra"), 2);
});

test("empate premia todos e divide os pontos", () => {
  const p = cantar(criarPartida([{ id: "a", cartela: A }, { id: "b", cartela: B }]), [14, 20, 32, 52]);
  assert.deepEqual(p.vitorias, [{ etapa: "quadra", bola: 52, jogadorIds: ["a", "b"], pontos: 50 }]);
});

test("a bola sozinha não vence: alguém precisa gritar", () => {
  const p = [14, 20, 32, 52, 71].reduce(cantarBola, so(A));
  assert.equal(p.etapa, "quadra");
  assert.deepEqual(p.vitorias, []);
});

test("a conferência só aceita número marcado e sorteado, na etapa certa", () => {
  const saiu = [14, 20, 32, 52, 1];
  assert.deepEqual(conferir(A, [14, 20, 32, 52], saiu, "quadra"), { bateu: true, faltam: 0, naoSairam: [] });
  assert.deepEqual(conferir(A, [14, 20, 32], saiu, "quadra"), { bateu: false, faltam: 1, naoSairam: [] }, "esqueceu de marcar");
  assert.deepEqual(conferir(A, [14, 20, 32, 71], saiu, "quadra"), { bateu: false, faltam: 1, naoSairam: [71] }, "marcou o que não saiu");
  assert.equal(conferir(A, [14, 20, 32, 52], saiu, "quina").bateu, false, "quadra não vale na rodada da quina");
});

test("bolas repetidas ou inválidas são recusadas", () => {
  const p = cantarBola(so(A), 5);
  assert.throws(() => cantarBola(p, 5), /repetida/);
  for (const b of [0, 76, 1.5, NaN]) assert.throws(() => cantarBola(p, b), /inválida/);
});

test("mil partidas de oito pessoas chegam ao fim", () => {
  for (let i = 0; i < 1000; i++) {
    const cs = gerarCartelas(PERSONAGENS.length);
    let p = criarPartida(PERSONAGENS.map((x, k) => ({ id: x.nome, cartela: cs[k]! })));
    for (const bola of sortearOrdem()) {
      if (p.etapa === null) break;
      p = cantarEVencer(p, bola);
    }
    assert.deepEqual(p.vitorias.map((v) => v.etapa), ["quadra", "quina", "l", "cheia"]);
  }
});

test("as chances dizem o caminho e os números que faltam", () => {
  const de = (marcadas: number[], etapa: "quadra" | "quina" | "l" | "cheia") =>
    chances(A, new Set(marcadas), etapa).map(({ onde, abertos }) => ({ onde, abertos }));
  assert.deepEqual(de([10, 27, 42, 55], "quina"), [{ onde: { tipo: "linha", numero: 2 }, abertos: [64] }]);
  assert.deepEqual(de([52, 55, 58], "quadra"), [{ onde: { tipo: "coluna", numero: 4 }, abertos: [56, 53] }]);
  // O centro livre ajuda nas duas diagonais.
  assert.deepEqual(de([14, 27, 56, 71, 55, 28], "quina"), [
    { onde: { tipo: "diagonal" }, abertos: [66] },
    { onde: { tipo: "diagonal" }, abertos: [15] },
  ]);
  assert.deepEqual(de([14, 10, 7, 11, 15, 25, 33, 53], "l"), [{ onde: null, abertos: [66] }]);
});

test("as chances concordam com quantos números faltam", () => {
  for (let i = 0; i < 200; i++) {
    const cartela = gerarCartela();
    const marcadas = new Set(sortearOrdem().slice(0, 10 + (i % 50)));
    for (const etapa of ["quadra", "quina", "l", "cheia"] as const) {
      const abertos = chances(cartela, marcadas, etapa)[0]!.abertos.length;
      assert.equal(etapa === "quadra" ? Math.max(0, abertos - 1) : abertos, faltam(cartela, marcadas, etapa));
    }
  }
});
