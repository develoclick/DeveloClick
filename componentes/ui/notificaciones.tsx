"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { leerAvisos, quitar, suscribir, VACIA, type AvisoFlotante } from "@/lib/avisos";
import { clases } from "@/lib/clases";

/** Los errores se quedan más: hay que leerlos y corregir. */
const DURA = { ok: 6_000, error: 10_000 };

export function Notificaciones() {
  const avisos = useSyncExternalStore(suscribir, leerAvisos, () => VACIA);
  return (
    <div className="notificaciones pointer-events-none fixed inset-x-3 z-50 flex flex-col gap-2.5 sm:left-auto sm:w-96 print:hidden">
      {avisos.map((a) => <Notificacion key={a.id} a={a} />)}
    </div>
  );
}

function Notificacion({ a }: { a: AvisoFlotante }) {
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    if (quieto) return;
    const t = setTimeout(() => quitar(a.id), DURA[a.tipo]);
    return () => clearTimeout(t);
  }, [a, quieto]);
  const I = a.tipo === "ok" ? CircleCheck : CircleAlert;
  return (
    <div role={a.tipo === "ok" ? "status" : "alert"}
      onMouseEnter={() => setQuieto(true)} onMouseLeave={() => setQuieto(false)} onFocus={() => setQuieto(true)} onBlur={() => setQuieto(false)}
      className={clases("notificacion sobre-navy pointer-events-auto flex items-start gap-3 rounded-panel py-2 pr-2 pl-4 text-white shadow-captura", a.tipo === "ok" ? "bg-verde" : "bg-rojo")}>
      <I aria-hidden className="mt-2.5 size-6 shrink-0" strokeWidth={2} />
      <p className="min-w-0 flex-1 py-2.5 text-base leading-snug font-medium break-words">{a.texto}</p>
      <button type="button" aria-label="Cerrar aviso" onClick={() => quitar(a.id)} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-control hover:bg-white/15"><X aria-hidden className="size-5" /></button>
    </div>
  );
}
