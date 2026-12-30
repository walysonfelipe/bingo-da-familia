import { vibrar } from "./vibrar.ts";

/** Onda que nasce debaixo do dedo e um toque de vibração, em todo botão do jogo. O desenho fica no ::after de cada um. */
export function ligarToques(): void {
  document.addEventListener("pointerdown", (e) => {
    const alvo = (e.target as Element | null)?.closest?.<HTMLElement>("button:enabled, summary");
    if (!alvo) return;
    vibrar(8);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = alvo.getBoundingClientRect();
    const onde = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    alvo.animate(
      { clipPath: [`circle(0% at ${onde})`, `circle(150% at ${onde})`], opacity: [0.32, 0] },
      { duration: 480, easing: "ease-out", pseudoElement: "::after" },
    );
  });
}
