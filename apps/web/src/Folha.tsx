import { X } from "@phosphor-icons/react";
import { AnimatePresence, useDragControls } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, type ReactNode } from "react";
import { Animado } from "./Vivo.tsx";

/** Folha que sobe de baixo. Fecha no X, tocando fora, com Esc ou puxando para baixo. */
export function Folha({ aberta, titulo, aoFechar, children }: { aberta: boolean; titulo: ReactNode; aoFechar: () => void; children: ReactNode }) {
  const puxar = useDragControls();
  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberta]);
  return (
    <Animado>
      <AnimatePresence>
        {aberta && (
          <m.div key="fundo" className="folha-fundo" onClick={aoFechar} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
        )}
        {aberta && (
          <m.section
            key="folha" className="folha" role="dialog" aria-modal="true" aria-labelledby="titulo-folha"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: { duration: 0.22, ease: "easeIn" } }} transition={{ type: "spring", stiffness: 340, damping: 32 }}
            drag="y" dragControls={puxar} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.8 }}
            onDragEnd={(_, { offset, velocity }) => (offset.y > 90 || velocity.y > 500) && aoFechar()}
          >
            <header onPointerDown={(e) => puxar.start(e)}>
              <h2 id="titulo-folha">{titulo}</h2>
              <button className="discreto" data-som="fechar" aria-label="Fechar" autoFocus onPointerDown={(e) => e.stopPropagation()} onClick={aoFechar}><X weight="bold" /></button>
            </header>
            <div className="folha-corpo">{children}</div>
          </m.section>
        )}
      </AnimatePresence>
    </Animado>
  );
}
