"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { estiloBoton } from "@/componentes/ui/boton";
import { enlaceWhatsapp } from "@/lib/whatsapp";

/**
 * Abre WhatsApp con el mensaje escrito; lo envía la persona, no la aplicación.
 * Un enlace no puede llevar archivos: donde el equipo sabe compartirlos (los
 * celulares, casi siempre) aparece además «Compartir PDF».
 */
export function Whatsapp({ telefono, pais, texto, archivo, children }: { telefono?: string | null; pais: string; texto: string; archivo?: { url: string; nombre: string }; children: ReactNode }) {
  const [puede, setPuede] = useState(false);
  const [estado, setEstado] = useState<"" | "preparando" | "listo" | "fallo">("");
  const listo = useRef<File | null>(null);
  useEffect(() => {
    // Solo se sabe en el navegador, después de hidratar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPuede(Boolean(navigator.canShare?.({ files: [new File([""], "x.pdf", { type: "application/pdf" })] })));
  }, []);

  async function compartir() {
    if (!archivo) return;
    try {
      if (!listo.current) {
        setEstado("preparando");
        const r = await fetch(archivo.url);
        if (!r.ok || !r.headers.get("content-type")?.includes("pdf")) throw new Error("sin PDF");
        listo.current = new File([await r.blob()], archivo.nombre, { type: "application/pdf" });
      }
      await navigator.share({ files: [listo.current] });
      setEstado("");
    } catch (e) {
      const nombre = e instanceof DOMException ? e.name : "";
      // Cancelar no es un error. Si la descarga tardó, el navegador pide otro toque: el PDF ya está listo.
      setEstado(nombre === "AbortError" ? "" : nombre === "NotAllowedError" ? "listo" : "fallo");
    }
  }
  return (
    <>
      <a href={enlaceWhatsapp(telefono, pais, texto)} target="_blank" rel="noopener noreferrer" className={estiloBoton("secundario")}><MessageCircle aria-hidden className="size-4 text-verde" />{children}</a>
      {archivo && puede && (
        <button type="button" onClick={compartir} disabled={estado === "preparando"} className={estiloBoton("secundario")}>
          {estado === "preparando" ? "Preparando…" : estado === "listo" ? "PDF listo: toca para enviar" : estado === "fallo" ? "No se pudo. Reintentar" : "Compartir PDF"}
        </button>
      )}
    </>
  );
}
