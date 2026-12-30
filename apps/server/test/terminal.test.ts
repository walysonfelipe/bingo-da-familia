import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { largura, painel } from "../src/terminal.ts";

const base = { telao: "http://localhost:7575/telao", celular: "http://192.168.100.100:7575", outras: [], versao: "v0.2.2", linhas: 30, logo: readFileSync(new URL("../../../scripts/logo.txt", import.meta.url), "utf8").trimEnd().split("\n") };
const limpo = (s: string) => s.replace(/\x1b\[[\d;]*m/g, "");

test("a janela do jogo cabe em 80 colunas por 30 linhas, com o código ao lado das instruções", () => {
  const linhas = painel({ ...base, colunas: 80 }).split("\n");
  assert.ok(Math.max(...linhas.map(largura)) <= 80, String(Math.max(...linhas.map(largura))));
  assert.ok(linhas.length <= 30, String(linhas.length));
  assert.ok(linhas.some((l) => limpo(l).includes("▀") && l.includes(base.celular)));
});

test("na janela comum do Windows, a logo aparece com o código ao lado, sem rolar", () => {
  const linhas = painel({ ...base, colunas: 120 }).split("\n");
  assert.ok(Math.max(...linhas.map(largura)) <= 120);
  assert.ok(linhas.length < 30, String(linhas.length));
  assert.ok(linhas.length > base.logo.length && linhas[0] === base.logo[0]);
});

test("em janela estreita, as instruções vão para baixo do código", () => {
  const linhas = painel({ ...base, colunas: 60 }).split("\n");
  assert.ok(Math.max(...linhas.map(largura)) <= 60);
  assert.ok(!linhas.some((l) => limpo(l).includes("▀") && l.includes(base.celular)));
});

test("sem rede, explica o que fazer e não mostra código", () => {
  const texto = limpo(painel({ ...base, celular: null, colunas: 80 }));
  assert.match(texto, /Ligue o computador ao Wi-Fi/);
  assert.ok(!texto.includes("▀"));
});
