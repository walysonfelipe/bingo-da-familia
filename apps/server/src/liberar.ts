import { spawn } from "node:child_process";
import { join } from "node:path";

const ROTEIRO = join(import.meta.dirname, "../../../scripts/liberar.ps1");

/** Pede ao Windows para deixar os celulares entrarem. Quem decide é a pessoa, na janela do Windows. */
export const liberarNoWindows = (): Promise<boolean> =>
  new Promise((ok) => {
    spawn("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ROTEIRO, "-Node", process.execPath], { stdio: "ignore", windowsHide: true })
      .on("error", () => ok(false))
      .on("exit", (codigo) => ok(codigo === 0));
  });
