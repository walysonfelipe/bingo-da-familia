import { test } from "node:test";
import { verificarCartelas } from "./verificar-cartelas.ts";

test("25 mil cartelas respeitam as regras (parte 3 de 4)", () => verificarCartelas(25_000));
