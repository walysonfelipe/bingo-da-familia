/** Prepara e abre o jogo. É chamado pelos arquivos "Jogar" e só usa o que já vem com o Node.js. */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, delimiter, join } from "node:path";
import { atualizar } from "./atualizar.mjs";

const RAIZ = join(import.meta.dirname, "..");
const MARCA = join(RAIZ, ".preparado");
// O npm precisa usar este mesmo Node.js, que pode ser o portátil.
const chavePath = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
const env = { ...process.env, [chavePath]: dirname(process.execPath) + delimiter + (process.env[chavePath] ?? "") };

const colorido = process.stdout.isTTY && process.stdout.hasColors(256);
const cor = (n, s) => (colorido ? `\x1b[1;38;5;${n}m${s}\x1b[0m` : s);
const feito = (s) => console.log(`  ${cor(34, "●")} ${s}`);
const fazendo = (s) => console.log(`  ${cor(220, "●")} ${s}`);

function parar(mensagem, detalhe = "") {
  console.error(`\n  ${cor(203, "Não deu certo:")} ${mensagem}\n`);
  if (detalhe) console.error(detalhe.trim().split("\n").slice(-25).join("\n"));
  process.exit(1);
}

function rodar(comando, erro) {
  const r = spawnSync(comando, { cwd: RAIZ, env, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) parar(erro, `${r.stdout ?? ""}\n${r.stderr ?? ""}\n${r.error ?? ""}`);
}

if (colorido) process.stdout.write("\x1b]0;Bingo da Família\x07\x1b[2J\x1b[3J\x1b[H");
const bolas = [["B", 27], ["I", 198], ["N", 93], ["G", 34], ["O", 202]].map(([l, n]) => (colorido ? `\x1b[1;48;5;${n};38;5;231m ${l} \x1b[0m` : l)).join(colorido ? " " : "");
const LOGO = join(import.meta.dirname, "logo.txt");
const cabeLogo = colorido && process.stdout.columns >= 68 && process.stdout.rows >= 28 && existsSync(LOGO);
console.log(cabeLogo ? readFileSync(LOGO, "utf8") : `\n  ${bolas} ${cor(220, "da Família")}\n`);
feito("Computador pronto");

// O zip de Releases já traz tudo montado neste arquivo; quem baixa o código monta aqui.
const PRONTO = join(RAIZ, "apps/server/src/index.mjs");
const jaVemPronto = existsSync(PRONTO);

// Com o jogo já aberto, não mexe nos arquivos que ele está usando.
const aberto = () => fetch(`http://localhost:${process.env.PORTA ?? 7575}/telao`, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false);

if (jaVemPronto && process.env.ATUALIZAR !== "0" && !(await aberto()) && (await atualizar({ raiz: RAIZ, avisar: (s) => fazendo(s.trim()) }))) {
  // Recomeça com o iniciador novo.
  const { status } = spawnSync(process.execPath, [join(RAIZ, "scripts/jogar.mjs")], { cwd: RAIZ, env: { ...env, ATUALIZAR: "0" }, stdio: "inherit" });
  process.exit(status ?? 0);
}

if (jaVemPronto) {
  feito("Cartelas e bolas no lugar");
} else {
  // Instala de novo só quando as dependências ou o Node.js mudam.
  const agora = createHash("sha256").update(readFileSync(join(RAIZ, "package-lock.json"))).update(`${process.version} ${process.platform} ${process.arch}`).digest("hex");
  const antes = existsSync(MARCA) && existsSync(join(RAIZ, "node_modules")) ? readFileSync(MARCA, "utf8") : "";
  if (agora === antes) {
    feito("Peças do jogo no lugar");
  } else {
    fazendo("Baixando as peças do jogo. É só na primeira vez e precisa de internet...");
    rodar("npm ci --include=dev --no-audit --no-fund", "não consegui baixar as peças. Confira a internet e tente de novo.");
    writeFileSync(MARCA, agora);
  }

  fazendo("Montando as telas...");
  rodar("npm run build", "não consegui montar as telas.");
}

fazendo("Abrindo o jogo...");
const jogo = spawn(process.execPath, [jaVemPronto ? PRONTO : join(RAIZ, "apps/server/src/index.ts")], { cwd: RAIZ, env: { ...env, JANELA_DO_JOGO: "1" }, stdio: "inherit" });
// O Ctrl+C chega aos dois; este espera o jogo fechar.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => jogo.kill());
jogo.on("exit", (codigo) => process.exit(codigo ?? 0));
