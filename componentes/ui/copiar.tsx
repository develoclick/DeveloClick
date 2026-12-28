"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { estiloBoton, type Variante } from "./boton";

/** Copia un texto y lo confirma. Sin permiso para copiar lo dice, y el texto sigue a la vista. */
export function Copiar({ texto, children, nombre, variante = "secundario" }: { texto: string; children: string; /** Qué se copia, para lectores de pantalla. */ nombre?: string; variante?: Variante }) {
  const [estado, setEstado] = useState<"" | "si" | "no">("");
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setEstado("si"); } catch { setEstado("no"); }
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setEstado(""), 2500);
  };
  const I = estado === "si" ? Check : Copy;
  return (
    <button type="button" onClick={copiar} className={estiloBoton(variante)}>
      <I aria-hidden className={estado === "si" ? "size-4 text-verde" : "size-4"} />
      <span aria-live="polite">{estado === "si" ? "Copiado" : estado === "no" ? "Cópialo a mano" : children}</span>{nombre && <span className="sr-only"> {nombre}</span>}
    </button>
  );
}
