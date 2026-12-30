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

function parar(mensagem, detalhe = "") {
  console.error(`\n  Não deu certo: ${mensagem}\n`);
  if (detalhe) console.error(detalhe.trim().split("\n").slice(-25).join("\n"));
  process.exit(1);
}

function rodar(comando, erro) {
  const r = spawnSync(comando, { cwd: RAIZ, env, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) parar(erro, `${r.stdout ?? ""}\n${r.stderr ?? ""}\n${r.error ?? ""}`);
}

console.log("\n  BINGO DA FAMÍLIA (versão instável)\n");
console.log(`  [1/4] Node.js ${process.version}: certo`);

// O zip de Releases já traz tudo montado neste arquivo; quem baixa o código monta aqui.
const PRONTO = join(RAIZ, "apps/server/src/index.mjs");
const jaVemPronto = existsSync(PRONTO);

// Com o jogo já aberto, não mexe nos arquivos que ele está usando.
const aberto = () => fetch(`http://localhost:${process.env.PORTA ?? 7575}/telao`, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false);

if (jaVemPronto && process.env.ATUALIZAR !== "0" && !(await aberto()) && (await atualizar({ raiz: RAIZ }))) {
  // Recomeça com o iniciador novo.
  const { status } = spawnSync(process.execPath, [join(RAIZ, "scripts/jogar.mjs")], { cwd: RAIZ, env: { ...env, ATUALIZAR: "0" }, stdio: "inherit" });
  process.exit(status ?? 0);
}

if (jaVemPronto) {
  console.log("  [2/4] Peças do jogo: já vêm no zip");
  console.log("  [3/4] Telas: já vêm no zip");
} else {
  // Instala de novo só quando as dependências ou o Node.js mudam.
  const agora = createHash("sha256").update(readFileSync(join(RAIZ, "package-lock.json"))).update(`${process.version} ${process.platform} ${process.arch}`).digest("hex");
  const antes = existsSync(MARCA) && existsSync(join(RAIZ, "node_modules")) ? readFileSync(MARCA, "utf8") : "";
  if (agora === antes) {
    console.log("  [2/4] Peças do jogo: já instaladas");
  } else {
    console.log("  [2/4] Baixando as peças do jogo (só na primeira vez; precisa de internet)...");
    rodar("npm ci --include=dev --no-audit --no-fund", "não consegui baixar as peças. Confira a internet e tente de novo.");
    writeFileSync(MARCA, agora);
  }

  console.log("  [3/4] Montando as telas...");
  rodar("npm run build", "não consegui montar as telas.");
}

console.log("  [4/4] Abrindo o jogo...");
const jogo = spawn(process.execPath, [jaVemPronto ? PRONTO : join(RAIZ, "apps/server/src/index.ts")], { cwd: RAIZ, env, stdio: "inherit" });
// O Ctrl+C chega aos dois; este espera o jogo fechar.
process.on("SIGINT", () => {});
process.on("SIGTERM", () => jogo.kill());
jogo.on("exit", (codigo) => process.exit(codigo ?? 0));
