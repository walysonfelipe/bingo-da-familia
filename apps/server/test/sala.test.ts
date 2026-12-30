import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { PERSONAGENS, chaveDaCartela } from "@bingo/regras";
import { ErroDeJogo, Sala, TELAO } from "../src/sala.ts";

let sala: Sala;
beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  sala = new Sala({ aoMudar: () => {} });
  sala.ligarTelao();
});
afterEach(() => mock.timers.reset());

function chegar({ personagemId, nome = `Pessoa ${personagemId}` }: { personagemId: number; nome?: string }) {
  const { id, token } = sala.entrar({ nome, personagemId });
  sala.conectar(id);
  return { id, token };
}
const ver = (id: string | null = null) => sala.estadoPara(id);
/** Em passos, para que os timers criados no caminho também disparem. */
const passar = (ms: number) => {
  for (let t = 0; t < ms; t += 500) mock.timers.tick(500);
};
function ate(condicao: () => boolean, limite = 3000) {
  for (let i = 0; i < limite && !condicao(); i++) passar(500);
  assert.ok(condicao(), "não chegou ao ponto esperado");
}

/** Todos marcam o que saiu e gritam assim que fecham. */
function jogarAteOFim() {
  ate(() => {
    const { fase, sorteadas, jogadores } = ver();
    if (fase === "sorteando") for (const { id, jogando } of jogadores) {
      if (!jogando) continue;
      const { cartela, marcadas } = ver(id);
      for (const n of cartela!.flat()) if (n !== null && sorteadas.includes(n) && !marcadas.includes(n)) sala.marcar(id, n, true);
    }
    for (const j of ver().jogadores) if (j.faltam === 0 && ver().fase !== "comemorando" && ver().pedidos.every((p) => p.veredito === null)) sala.gritarBingo(j.id);
    return ver().fase === "fim";
  });
}

test("os oito personagens jogam até o fim e pode repetir", () => {
  const ids = PERSONAGENS.map((p) => chegar({ personagemId: p.id }).id);
  assert.equal(new Set(ids.map((id) => chaveDaCartela(ver(id).cartela!))).size, 8);
  sala.iniciar(TELAO);
  jogarAteOFim();
  const fim = ver(ids[0]!);
  assert.deepEqual(fim.vitorias.map((v) => v.etapa), ["quadra", "quina", "l", "cheia"]);
  const total = fim.vitorias.reduce((s, v) => s + v.pontos * v.ganhadores.length, 0);
  assert.equal(fim.jogadores.reduce((s, j) => s + j.pontos, 0), total);
  for (const v of fim.vitorias) assert.ok(v.ganhadores.length > 0);

  sala.novaPartida(TELAO);
  assert.equal(ver().fase, "espera");
  assert.equal(ver().jogadores.reduce((s, j) => s + j.pontos, 0), total, "o placar geral continua");
});

/** Uma quadra pronta: as 4 primeiras bolas são a linha de cima de cada um. */
function comQuadra(...ids: string[]) {
  const linhas = new Set(ids.flatMap((id) => ver(id).cartela![0]!.slice(0, 4) as number[]));
  const resto = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !linhas.has(n));
  Object.assign(sala, { ordem: [...linhas, ...resto] });
  ate(() => ver().sorteadas.length === linhas.size);
  for (const id of ids) for (const n of ver(id).cartela![0]!.slice(0, 4)) sala.marcar(id, n!, true);
}

test("ninguém ganha sem gritar, e quem grita primeiro leva sozinho", () => {
  const [a, b] = [1, 2].map((personagemId) => chegar({ personagemId }).id) as [string, string];
  sala.iniciar(TELAO);
  comQuadra(a, b);
  assert.equal(ver().vitorias.length, 0);
  sala.gritarBingo(b);
  assert.equal(ver().fase, "conferindo");
  assert.equal(ver().pedidos[0]!.veredito, null);
  passar(1500);
  assert.throws(() => sala.gritarBingo(a), /gritou primeiro/);
  passar(2500);
  assert.equal(ver().pedidos[0]!.veredito!.bateu, true);
  passar(2000);
  assert.equal(ver().fase, "comemorando");
  assert.deepEqual(ver().vitorias[0]!.ganhadores.map((g) => g.id), [b]);
  const bolas = ver().sorteadas.length;
  passar(6500);
  assert.equal(ver().sorteadas.length, bolas, "nenhuma bola sai antes de mostrar quem ganhou");
  assert.equal(ver().fase, "comemorando");
  passar(500);
  assert.equal(ver().fase, "sorteando");
  assert.equal(ver().etapa, "quina");
});

test("gritos quase juntos dividem o prêmio, e só vale quem bateu", () => {
  const [a, b, c] = [1, 2, 3].map((personagemId) => chegar({ personagemId }).id) as [string, string, string];
  sala.iniciar(TELAO);
  comQuadra(a, b);
  sala.gritarBingo(a);
  passar(1000);
  sala.gritarBingo(b);
  sala.gritarBingo(c);
  sala.gritarBingo(a);
  assert.equal(ver().pedidos.length, 3);
  ate(() => ver().fase === "comemorando");
  assert.deepEqual(ver().vitorias[0]!.ganhadores.map((g) => g.id), [a, b]);
  assert.deepEqual(ver().jogadores.map((j) => j.pontos), [50, 50, 0]);
});

test("grito errado explica o motivo, e a pessoa espera a próxima bola", () => {
  const a = chegar({ personagemId: 1 }).id;
  sala.iniciar(TELAO);
  assert.throws(() => sala.gritarBingo(a), /primeira bola/);
  passar(3000);
  const falso = ver(a).cartela!.flat().find((n) => n !== null && n !== ver().sorteadas[0])!;
  sala.marcar(a, falso, true);
  sala.gritarBingo(a);
  passar(4000);
  assert.equal(ver().pedidos[0]!.veredito!.bateu, false);
  assert.deepEqual(ver().pedidos[0]!.veredito!.naoSairam, [falso]);
  passar(5000);
  assert.equal(ver().fase, "sorteando");
  assert.equal(ver().vitorias.length, 0);
  assert.throws(() => sala.gritarBingo(a), /próxima bola/);
  passar(3000);
  assert.equal(ver(a).bloqueado, false);
  sala.marcar(a, falso, false);
  assert.deepEqual(ver(a).marcadas, []);
  assert.throws(() => sala.marcar(a, 99, true), ErroDeJogo);
});

test("se quem gritou sai no meio da análise, o sorteio volta", () => {
  const [a, b] = [1, 2].map((personagemId) => chegar({ personagemId }).id) as [string, string];
  sala.iniciar(TELAO);
  passar(3000);
  sala.gritarBingo(b);
  assert.throws(() => sala.pausar(TELAO, true), ErroDeJogo);
  sala.sair(b);
  assert.equal(ver().fase, "sorteando");
  passar(3000);
  assert.equal(ver().sorteadas.length, 2);
});

test("com as 75 bolas fora, a partida espera alguém gritar", () => {
  const a = chegar({ personagemId: 1 }).id;
  sala.iniciar(TELAO);
  ate(() => ver().sorteadas.length === 75);
  passar(60_000);
  assert.equal(ver().fase, "sorteando");
  jogarAteOFim();
});

test("ninguém vem cadastrado: a sala começa vazia", () => {
  assert.deepEqual(ver().jogadores, []);
  assert.deepEqual(ver().ocupados, []);
});

test("quem caiu volta pelo nome, com o mesmo lugar", () => {
  const a = chegar({ nome: "Ana", personagemId: 1 });
  assert.throws(() => sala.entrar({ nome: "ana", personagemId: 2 }), ErroDeJogo);
  sala.desconectar(a.id);
  const volta = sala.entrar({ nome: "ana", personagemId: 2 });
  assert.equal(volta.id, a.id);
  assert.equal(ver().jogadores[0]!.personagemId, 2);
  assert.equal(sala.idDoToken(a.token), null, "o token antigo deixa de valer");
});

test("personagem não se repete até os 8 estarem em uso, e quem caiu solta o seu", () => {
  const a = chegar({ personagemId: 1 });
  assert.deepEqual(ver().ocupados, [1]);
  assert.throws(() => sala.entrar({ nome: "Bia", personagemId: 1 }), ErroDeJogo);
  sala.desconectar(a.id);
  chegar({ nome: "Bia", personagemId: 1 });
  for (let id = 2; id <= PERSONAGENS.length; id++) chegar({ personagemId: id });
  assert.deepEqual(ver().ocupados, []);
  chegar({ nome: "Caio", personagemId: 1 });
});

test("nome e personagem são conferidos", () => {
  chegar({ nome: "  Tia   Ana ", personagemId: 1 });
  assert.equal(ver().jogadores[0]!.nome, "Tia Ana");
  for (const nome of ["a", " ", "x".repeat(17), "tia ana"])
    assert.throws(() => sala.entrar({ nome, personagemId: 2 }), ErroDeJogo, nome);
  for (const personagemId of [0, 9, 1.5, NaN])
    assert.throws(() => sala.entrar({ nome: "Beto", personagemId }), ErroDeJogo);
});

test("cair e voltar mantém a cartela e o histórico", () => {
  const a = chegar({ personagemId: 1 });
  const b = chegar({ personagemId: 2 });
  sala.iniciar(TELAO);
  const cartela = ver(b.id).cartela;
  sala.desconectar(b.id);
  passar(12_000);
  assert.equal(sala.idDoToken(b.token), b.id);
  sala.conectar(b.id);
  assert.deepEqual(ver(b.id).cartela, cartela);
  assert.ok(ver(b.id).sorteadas.length >= 2);
});

test("a partida espera o telão voltar", () => {
  const a = chegar({ personagemId: 1 });
  sala.iniciar(TELAO);
  passar(7000);
  sala.desligarTelao();
  assert.equal(ver(a.id).temTelao, false);
  const antes = ver().sorteadas.length;
  passar(60_000);
  assert.equal(ver().sorteadas.length, antes);
  assert.throws(() => sala.gritarBingo(a.id), /telão/);
  sala.ligarTelao();
  passar(2000);
  assert.equal(ver().sorteadas.length, antes + 1);
});

test("nenhum jogador comanda, com ou sem telão aberto", () => {
  const a = chegar({ personagemId: 1 }).id;
  const b = chegar({ personagemId: 2 }).id;
  const recusa = (...comandos: (() => void)[]) => comandos.forEach((c) => assert.throws(c, /Só o telão/));
  const tudo = () => {
    recusa(
      () => sala.iniciar(a), () => sala.pausar(a, true), () => sala.pausar(a, false), () => sala.encerrar(a), () => sala.novaPartida(a),
      () => sala.proximaBola(a), () => sala.definirVelocidade(a, "rapido"), () => sala.remover(a, b),
    );
    assert.equal(ver(a).comando, false);
  };
  tudo();
  sala.iniciar(TELAO);
  passar(5000);
  tudo();
  sala.desligarTelao();
  sala.desconectar(b);
  passar(120_000);
  tudo();
  assert.equal(ver(TELAO).comando, true);
});

test("pausar para o sorteio", () => {
  const a = chegar({ personagemId: 1 });
  sala.iniciar(TELAO);
  passar(3000);
  sala.pausar(TELAO, true);
  const antes = ver().sorteadas.length;
  passar(60_000);
  assert.equal(ver().sorteadas.length, antes);
  sala.pausar(TELAO, false);
  passar(1500);
  assert.equal(ver().sorteadas.length, antes + 1);
});

test("quem chega no meio espera a próxima partida", () => {
  const a = chegar({ personagemId: 1 });
  sala.iniciar(TELAO);
  const b = chegar({ nome: "Atrasado", personagemId: 3 });
  assert.equal(ver(b.id).cartela, null);
  jogarAteOFim();
  sala.novaPartida(TELAO);
  assert.ok(ver(b.id).cartela);
});

test("trocas de cartela têm limite e param no Pronto", () => {
  const a = chegar({ personagemId: 1 });
  for (let i = 0; i < 3; i++) sala.trocarCartela(a.id);
  assert.throws(() => sala.trocarCartela(a.id), /todas as trocas/);
  const b = chegar({ personagemId: 2 });
  sala.marcarPronto(b.id, true);
  assert.throws(() => sala.trocarCartela(b.id), /Desmarque/);
});

test("sair no meio não trava a partida", () => {
  const a = chegar({ personagemId: 1 });
  const b = chegar({ personagemId: 2 });
  sala.iniciar(TELAO);
  passar(10_000);
  sala.sair(a.id);
  jogarAteOFim();
  assert.ok(ver().vitorias.at(-1)!.ganhadores.every((g) => g.id === b.id));
});

test("o estado não revela cartelas alheias, tokens nem bolas futuras", () => {
  const a = chegar({ personagemId: 1 });
  const b = chegar({ personagemId: 2 });
  sala.iniciar(TELAO);
  passar(3000);
  const texto = JSON.stringify(ver(a.id));
  assert.equal(ver(a.id).sorteadas.length, 1);
  assert.ok(!texto.includes(a.token) && !texto.includes(b.token) && !texto.includes("ordem"));
  assert.ok(!texto.includes(JSON.stringify(ver(b.id).cartela)));
});

test("o telão não começa sem jogadores", () => {
  assert.throws(() => sala.iniciar(TELAO), /Ninguém entrou/);
});

test("com o telão aberto, a partida segue mesmo se os celulares apagarem", () => {
  const a = chegar({ personagemId: 1 });
  sala.iniciar(TELAO);
  sala.desconectar(a.id);
  passar(60_000);
  assert.ok(ver().sorteadas.length > 5);
  sala.conectar(a.id);
  jogarAteOFim();
  assert.ok(ver().vitorias.every((v) => v.ganhadores[0]!.id === a.id));
});

test("no manual, a bola só sai quando o admin manda", () => {
  chegar({ personagemId: 1 });
  sala.definirVelocidade(TELAO, "manual");
  sala.iniciar(TELAO);
  passar(60_000);
  assert.equal(ver().sorteadas.length, 0);
  sala.proximaBola(TELAO);
  sala.proximaBola(TELAO);
  assert.equal(ver().sorteadas.length, 1, "toque duplo solta uma bola só");
  passar(1500);
  sala.proximaBola(TELAO);
  assert.equal(ver().sorteadas.length, 2);
  sala.definirVelocidade(TELAO, "normal");
  passar(1500);
  assert.equal(ver().sorteadas.length, 3);
});

test("a velocidade muda o intervalo das bolas", () => {
  const a = chegar({ personagemId: 1 });
  sala.definirVelocidade(TELAO, "devagar");
  sala.iniciar(TELAO);
  passar(3000 + 6500);
  assert.equal(ver().sorteadas.length, 1);
  passar(500);
  assert.equal(ver().sorteadas.length, 2);
});

test("o admin encerra a partida e remove quem está conectado", () => {
  const a = chegar({ personagemId: 1 });
  const b = chegar({ personagemId: 2 });
  sala.iniciar(TELAO);
  passar(5000);
  sala.remover(TELAO, b.id);
  assert.equal(ver().jogadores.length, 1);
  sala.encerrar(TELAO);
  assert.equal(ver(a.id).fase, "espera");
  passar(30_000);
  assert.equal(ver().sorteadas.length, 0);
});

test("a próxima bola espera a fala terminar e dá uma folga para gritar", () => {
  const a = chegar({ personagemId: 1 }).id;
  assert.throws(() => sala.definirFala(a, true), /Só o telão/);
  sala.iniciar(TELAO);
  sala.definirFala(TELAO, true);
  passar(8000);
  assert.equal(ver().sorteadas.length, 0, "a explicação da rodada vem antes da primeira bola");
  sala.definirFala(TELAO, false);
  passar(3000);
  assert.equal(ver().sorteadas.length, 1);
  sala.definirFala(TELAO, true);
  passar(6000);
  assert.equal(ver().sorteadas.length, 1);
  sala.definirFala(TELAO, false);
  passar(2500);
  assert.equal(ver().sorteadas.length, 1, "ainda na folga");
  sala.gritarBingo(a);
  passar(4000);
  assert.equal(ver().sorteadas.length, 1, "o grito na folga segura a bola");
});

test("fala curta não apressa a bola, e fala sem fim não prende o jogo", () => {
  chegar({ personagemId: 1 });
  sala.iniciar(TELAO);
  passar(3000);
  sala.definirFala(TELAO, true);
  passar(500);
  sala.definirFala(TELAO, false);
  passar(3500);
  assert.equal(ver().sorteadas.length, 1);
  passar(500);
  assert.equal(ver().sorteadas.length, 2);
  sala.definirFala(TELAO, true);
  passar(12_000);
  assert.equal(ver().sorteadas.length, 3);
});
