import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import type { Server } from "node:http";
import { join } from "node:path";
import QRCode from "qrcode";
import { redesDoComputador } from "./redes.ts";
import { criarServidor } from "./servidor.ts";

const PORTA = Number(process.env.PORTA ?? 7575);
const ritmo = Number(process.env.RITMO ?? 1);
/** Se a porta estiver ocupada por outro programa, tenta as seguintes. */
const TENTATIVAS = 10;

if (!existsSync(join(import.meta.dirname, "../../web/dist/index.html"))) {
  console.error("As telas ainda não foram montadas. Use: npm run jogar");
  process.exit(1);
}

const redes = redesDoComputador();
const ip = process.env.IP ?? redes[0]?.endereco;
const telaoEm = (porta: number) => `http://localhost:${porta}/telao`;

function abrirNavegador(url: string): void {
  if (process.env.ABRIR === "0") return;
  const [programa, ...antes] = { darwin: ["open"], win32: ["cmd", "/c", "start", ""], linux: ["xdg-open"] }[process.platform as string] ?? [];
  if (programa) spawn(programa, [...antes, url], { stdio: "ignore" }).on("error", () => {});
}

const jaEhOBingo = (porta: number) =>
  fetch(telaoEm(porta), { signal: AbortSignal.timeout(1500) }).then(async (r) => (await r.text()).includes("<title>Bingo da Família</title>"), () => false);

/** Devolve null se a porta estiver ocupada. */
function ligar(porta: number): Promise<Server | null> {
  const { http, wss } = criarServidor({ link: `http://${ip ?? "localhost"}:${porta}`, ritmo, outros: redes.filter((r) => r.endereco !== ip).map((r) => `http://${r.endereco}:${porta}`) });
  return new Promise((ok, falha) => {
    const erro = (e: NodeJS.ErrnoException) => (e.code === "EADDRINUSE" ? ok(null) : falha(e));
    // O WebSocketServer repassa os erros do http; sem alguém ouvindo, o processo cairia.
    wss.on("error", () => {});
    http.once("error", erro);
    http.listen(porta, "0.0.0.0", () => {
      http.off("error", erro);
      ok(http);
    });
  });
}

let porta = PORTA;
while (!(await ligar(porta))) {
  if (await jaEhOBingo(porta)) {
    console.log(`\n  O bingo já está aberto neste computador: ${telaoEm(porta)}\n`);
    abrirNavegador(telaoEm(porta));
    process.exit(0);
  }
  if (++porta >= PORTA + TENTATIVAS) {
    console.error(`As portas ${PORTA} a ${porta - 1} estão ocupadas. Escolha outra com PORTA=8080.`);
    process.exit(1);
  }
}

const risco = "=".repeat(60);
console.log(`\n${risco}\n  BINGO DA FAMÍLIA: tudo pronto!\n${risco}\n`);
console.log(`  TELÃO, neste computador:  ${telaoEm(porta)}`);
if (ip) {
  const link = `http://${ip}:${porta}`;
  console.log(`  CELULARES, no mesmo Wi-Fi: ${link}\n`);
  console.log(await QRCode.toString(link, { type: "terminal", small: true }));
  const outras = redes.filter((r) => r.endereco !== ip);
  if (outras.length) {
    console.log("  Os celulares não abrem? Este computador tem outras redes. Tente:");
    for (const r of outras) console.log(`    http://${r.endereco}:${porta}  (${r.nome})`);
  }
} else {
  console.log("\n  Nenhuma rede encontrada: os celulares não vão conseguir entrar.\n  Conecte este computador ao Wi-Fi e abra o jogo de novo.");
}
console.log("\n  Deixe esta janela aberta durante o jogo. Para fechar: Ctrl+C\n");
abrirNavegador(telaoEm(porta));
