import assert from "node:assert/strict";
import { test } from "node:test";
import { ordenar } from "../src/redes.ts";

const primeira = (...redes: [string, string][]) => ordenar(redes.map(([nome, endereco]) => ({ nome, endereco })))[0]!.nome;

test("o Wi-Fi vem antes de VPN e máquina virtual, em cada sistema", () => {
  assert.equal(primeira(["utun4", "10.8.0.2"], ["en0", "192.168.0.10"]), "en0");
  assert.equal(primeira(["vEthernet (WSL)", "172.20.0.1"], ["VirtualBox Host-Only", "192.168.56.1"], ["Wi-Fi", "10.0.0.5"]), "Wi-Fi");
  assert.equal(primeira(["docker0", "172.17.0.1"], ["wlp3s0", "192.168.1.7"]), "wlp3s0");
});
