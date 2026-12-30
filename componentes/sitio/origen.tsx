"use client";

import { useEffect } from "react";

/** Guarda la primera página y campaña de la visita, solo en esta pestaña. */
export function Origen() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("dc_origen")) return;
      const q = new URLSearchParams(location.search);
      const utm = [q.get("utm_source"), q.get("utm_medium"), q.get("utm_campaign")].filter(Boolean).join(" / ");
      // Facebook e Instagram suelen abrir la web sin decir de dónde: su identificador de clic los delata.
      const meta = q.get("fbclid") ? "Facebook o Instagram" : "";
      const ref = document.referrer && new URL(document.referrer).host !== location.host ? new URL(document.referrer).host : "";
      sessionStorage.setItem("dc_origen", JSON.stringify({ fuente: (utm || meta || ref || "directo").slice(0, 120), entrada: location.pathname.slice(0, 300) }));
    } catch {
      // Navegación privada sin almacenamiento: el lead llega sin origen.
    }
  }, []);
  return null;
}
