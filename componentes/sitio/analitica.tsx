"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";
import { Boton } from "@/componentes/ui/boton";
import { evento, GA_ID, ventana } from "@/lib/analitica";

const CLAVE = "dc_analitica", CAMBIO = "dc-analitica";
type Permiso = "si" | "no" | "sin-responder" | "servidor";

/** Respaldo cuando el navegador no deja guardar: la respuesta vale para esta visita. */
let enMemoria: Permiso = "sin-responder";
function leer(): Permiso {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === "si" || v === "no" ? v : enMemoria;
  } catch { return enMemoria; }
}
function guardar(p: Permiso) {
  enMemoria = p;
  try {
    if (p === "sin-responder") localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, p);
  } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event(CAMBIO));
}
function escuchar(avisar: () => void) {
  window.addEventListener(CAMBIO, avisar);
  window.addEventListener("storage", avisar);
  return () => { window.removeEventListener(CAMBIO, avisar); window.removeEventListener("storage", avisar); };
}
function borrarCookies() {
  for (const c of document.cookie.split(";")) {
    const nombre = c.split("=")[0].trim();
    if (/^_ga(_|$)/.test(nombre)) for (const d of ["", `; domain=${location.hostname}`, `; domain=.${location.hostname}`]) document.cookie = `${nombre}=; max-age=0; path=/${d}`;
  }
}

/**
 * Google Analytics, solo en la web pública y solo con permiso. El script sigue
 * vivo al pasar al registro o al panel sin recargar: por eso se apaga al salir.
 */
export function Analitica() {
  const permiso = useSyncExternalStore<Permiso>(escuchar, leer, () => "servidor");

  useEffect(() => {
    if (!GA_ID) return;
    ventana()[`ga-disable-${GA_ID}`] = permiso !== "si";
    if (permiso === "no") borrarCookies();
    const alPulsar = (e: MouseEvent) => {
      if (permiso === "si" && e.target instanceof Element && e.target.closest('a[href^="/registro"]')) evento("ir_a_registro", { desde: location.pathname });
    };
    document.addEventListener("click", alPulsar, true);
    return () => {
      document.removeEventListener("click", alPulsar, true);
      ventana()[`ga-disable-${GA_ID}`] = true;
    };
  }, [permiso]);

  if (!GA_ID || permiso === "servidor" || permiso === "no") return null;
  if (permiso === "si") return (
    <>
      <Script id="ga-inicio">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config","${GA_ID}",{allow_google_signals:false,allow_ad_personalization_signals:false});`}</Script>
      <Script id="ga" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
    </>
  );
  return (
    <section aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-40 rounded-panel border border-borde-fuerte bg-white p-4 shadow-captura sm:left-auto sm:w-96 sm:p-5">
      <p className="text-sm">¿Nos permites usar cookies de Google Analytics para saber qué páginas sirven y cuáles no? <Link href="/privacidad" className="underline underline-offset-4">Privacidad</Link></p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Boton variante="secundario" onClick={() => guardar("no")}>Rechazar</Boton>
        <Boton variante="secundario" onClick={() => guardar("si")}>Aceptar</Boton>
      </div>
    </section>
  );
}

/** En el pie: vuelve a preguntar. */
export function PreferenciaCookies() {
  return GA_ID ? <button type="button" onClick={() => guardar("sin-responder")} className="hover:text-white">Cookies</button> : null;
}
