"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { clases } from "@/lib/clases";

/** El símbolo de DeveloClick con los anillos girando alrededor de < >. */
export function LogoCargando() {
  return <><span aria-hidden className="cargador" /><span className="mt-3 text-sm font-medium text-gris">Cargando…</span></>;
}

/** Versión pequeña, del color del texto, para botones. */
export const Girando = () => <span aria-hidden className="cargador-mini" />;

/** Si la página ya está lista antes de esto, el cargador no llega a parpadear. */
const ESPERA = 150;
/** Por si la navegación no cambia la dirección: nunca se queda puesto. */
const LIMITE = 12_000;
/** Enlaces que descargan o abren un documento: la página no cambia. */
const DOCUMENTO = /\/(exportar|descargar|nota|pdf|ticket)$|\.\w+$/;

/** Muestra el logo mientras se abre otra página, se cambia un filtro o se busca en una lista. */
export function Cargador() {
  const ruta = usePathname(), consulta = useSearchParams().toString();
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    let espera: ReturnType<typeof setTimeout>, limite: ReturnType<typeof setTimeout>;
    const apagar = () => { clearTimeout(espera); clearTimeout(limite); setActivo(false); };
    const encender = (sigue: () => boolean = () => true) => {
      clearTimeout(espera); clearTimeout(limite);
      espera = setTimeout(() => { if (sigue()) { setActivo(true); limite = setTimeout(apagar, LIMITE); } }, ESPERA);
    };
    const alPulsar = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a?.href || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const u = new URL(a.href);
      if (u.origin !== location.origin || DOCUMENTO.test(u.pathname) || (u.pathname === location.pathname && u.search === location.search)) return;
      encender();
    };
    // Las búsquedas recargan la página; los demás formularios cancelan el envío y avisan en su botón.
    const alEnviar = (e: SubmitEvent) => { if (e.target instanceof HTMLFormElement && e.target.method === "get") encender(() => !e.defaultPrevented); };
    const alVolver = (e: PageTransitionEvent) => { if (e.persisted) apagar(); };
    document.addEventListener("click", alPulsar, true);
    document.addEventListener("submit", alEnviar, true);
    window.addEventListener("pageshow", alVolver);
    return () => {
      apagar();
      document.removeEventListener("click", alPulsar, true);
      document.removeEventListener("submit", alEnviar, true);
      window.removeEventListener("pageshow", alVolver);
    };
  }, [ruta, consulta]);
  // Siempre montado, para que la imagen ya esté descargada cuando haga falta.
  return <div role="status" className={clases("velo", ruta.startsWith("/dashboard") && "lg:left-60", !activo && "invisible")}><LogoCargando /></div>;
}
