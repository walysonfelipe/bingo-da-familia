import "@fontsource-variable/fredoka";
import "@fontsource/lilita-one";
import { IconContext } from "@phosphor-icons/react";
import { createRoot } from "react-dom/client";
import { Suspense, lazy } from "react";
import { App } from "./App.tsx";
import { ligarToques } from "./toque.ts";
import "./estilo.css";

ligarToques();

// O globo 3D só é baixado pelo telão; os celulares ficam leves.
const Telao = lazy(() => import("./Telao.tsx"));

const app = document.getElementById("app")!;
createRoot(app, {
  // Um defeito desmonta tudo; sem isto a tela ficaria preta e muda.
  onUncaughtError: (e) => {
    console.error(e);
    (window as { naoAbriu?: () => void }).naoAbriu?.();
  },
}).render(
  <IconContext.Provider value={{ size: "1.3em", weight: "fill", "aria-hidden": true }}>
    {location.pathname === "/telao" ? <Suspense fallback={<p className="aviso">Abrindo o telão…</p>}><Telao /></Suspense> : <App />}
  </IconContext.Provider>,
);
