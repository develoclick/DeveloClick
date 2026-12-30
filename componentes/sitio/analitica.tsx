"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";
import { Boton } from "@/componentes/ui/boton";
import { evento, GA_ID, META_ID, ventana } from "@/lib/analitica";

const CLAVE = "dc_analitica", CAMBIO = "dc-analitica";
/** Con Meta la pregunta incluye publicidad: un «sí» dado solo para medir visitas no alcanza, y se vuelve a preguntar. */
const SI = META_ID ? "todo" : "si", ACTIVA = Boolean(GA_ID || META_ID);
type Permiso = "si" | "no" | "sin-responder" | "servidor";

/** Respaldo cuando el navegador no deja guardar: la respuesta vale para esta visita. */
let enMemoria: Permiso = "sin-responder";
function leer(): Permiso {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === SI || v === "todo" ? "si" : v === "no" ? "no" : enMemoria;
  } catch { return enMemoria; }
}
function guardar(p: Permiso) {
  enMemoria = p;
  try {
    if (p === "sin-responder") localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, p === "si" ? SI : p);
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
    if (/^(_ga(_|$)|_fb[pc]$)/.test(nombre)) for (const d of ["", `; domain=${location.hostname}`, `; domain=.${location.hostname}`]) document.cookie = `${nombre}=; max-age=0; path=/${d}`;
  }
}

/** Cola oficial de Meta: guarda las llamadas hasta que baja fbevents.js. Sin eventos automáticos de clics ni formularios. */
function iniciarMeta() {
  const v = ventana();
  if (!v.fbq) {
    type Cola = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; loaded: boolean; version: string; push: unknown; disablePushState: boolean };
    const q = ((...a: unknown[]) => { if (q.callMethod) q.callMethod(...a); else q.queue.push(a); }) as Cola;
    Object.assign(q, { queue: [], loaded: true, version: "2.0", push: q, disablePushState: true });
    v.fbq = q;
    v._fbq = q;
    q("set", "autoConfig", false, META_ID);
    q("init", META_ID);
  }
  v.fbq?.("consent", "grant");
}

/**
 * Google Analytics y el píxel de Meta, solo en la web pública y solo con permiso. El script sigue
 * vivo al pasar al registro o al panel sin recargar: por eso se apaga al salir.
 */
export function Analitica() {
  const permiso = useSyncExternalStore<Permiso>(escuchar, leer, () => "servidor");

  const ruta = usePathname();

  // Meta no sigue sola los cambios de página (disablePushState): así nunca ve el registro ni el panel.
  useEffect(() => {
    if (META_ID && permiso === "si") { iniciarMeta(); ventana().fbq?.("track", "PageView"); }
  }, [permiso, ruta]);

  useEffect(() => {
    if (!ACTIVA) return;
    ventana()[`ga-disable-${GA_ID}`] = permiso !== "si";
    if (permiso !== "si") ventana().fbq?.("consent", "revoke");
    if (permiso === "no") borrarCookies();
    const alPulsar = (e: MouseEvent) => {
      if (permiso !== "si" || !(e.target instanceof Element)) return;
      if (e.target.closest('a[href^="/registro"]')) evento("ir_a_registro", { desde: location.pathname });
      else if (e.target.closest('a[href^="https://wa.me/"]')) evento("contacto_whatsapp", { desde: location.pathname });
    };
    document.addEventListener("click", alPulsar, true);
    return () => {
      document.removeEventListener("click", alPulsar, true);
      ventana()[`ga-disable-${GA_ID}`] = true;
      ventana().fbq?.("consent", "revoke");
    };
  }, [permiso]);

  if (!ACTIVA || permiso === "servidor" || permiso === "no") return null;
  if (permiso === "si") return (
    <>
      {GA_ID && <Script id="ga-inicio">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config","${GA_ID}",{allow_google_signals:false,allow_ad_personalization_signals:false});`}</Script>}
      {GA_ID && <Script id="ga" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />}
      {META_ID && <Script id="meta" src="https://connect.facebook.net/es_LA/fbevents.js" />}
    </>
  );
  return (
    <section aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-40 rounded-panel border border-borde-fuerte bg-white p-4 shadow-captura sm:left-auto sm:w-96 sm:p-5">
      <p className="text-sm">{META_ID ? "¿Nos permites usar cookies de Google y Meta para saber qué páginas sirven y mostrarte nuestros anuncios en Facebook e Instagram?" : "¿Nos permites usar cookies de Google Analytics para saber qué páginas sirven y cuáles no?"} <Link href="/privacidad" className="underline underline-offset-4">Privacidad</Link></p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Boton variante="secundario" onClick={() => guardar("no")}>Rechazar</Boton>
        <Boton variante="secundario" onClick={() => guardar("si")}>Aceptar</Boton>
      </div>
    </section>
  );
}

/** En el pie: vuelve a preguntar. */
export function PreferenciaCookies() {
  return ACTIVA ? <button type="button" onClick={() => guardar("sin-responder")} className="hover:text-white">Cookies</button> : null;
}
