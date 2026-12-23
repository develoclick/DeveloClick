"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { clases } from "@/lib/clases";

type Paso = { id: string; nombre: string; resumen: string; icono: ReactNode; panel: ReactNode };

/** Pestañas con las aplicaciones. Los paneles llegan renderizados del servidor y siempre están en el HTML. */
export function Recorrido({ pasos }: { pasos: Paso[] }) {
  const [activo, setActivo] = useState(0);
  const lista = useRef<HTMLDivElement>(null);
  const alTeclear = (e: KeyboardEvent) => {
    const n = pasos.length;
    const a = { ArrowDown: activo + 1, ArrowRight: activo + 1, ArrowUp: activo - 1, ArrowLeft: activo - 1, Home: 0, End: n - 1 }[e.key];
    if (a === undefined) return;
    e.preventDefault();
    const i = (a + n) % n;
    setActivo(i);
    lista.current?.querySelectorAll("button")[i].focus();
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[19rem_1fr] lg:gap-12">
      <div ref={lista} role="tablist" aria-label="Aplicaciones" onKeyDown={alTeclear} className="grid grid-cols-2 gap-2 self-start lg:grid-cols-1 lg:gap-0">
        {pasos.map((p, i) => (
          <button
            key={p.id} type="button" role="tab" id={`tab-${p.id}`} aria-controls={`panel-${p.id}`} aria-selected={i === activo} tabIndex={i === activo ? 0 : -1}
            onClick={() => setActivo(i)}
            className={clases(
              "flex items-start gap-3 rounded-control border p-3 text-left transition-colors lg:rounded-none lg:border-0 lg:border-l-2 lg:px-5 lg:py-5",
              i === activo ? "border-rojo bg-white" : "border-borde-fuerte hover:border-navy",
            )}
          >
            <span className={clases("mt-0.5 hidden transition-colors sm:block", i === activo ? "text-rojo" : "text-gris")}>{p.icono}</span>
            <span>
              <span className="block font-semibold">{p.nombre}</span>
              <span className="mt-1 hidden text-[0.9375rem] text-gris lg:block">{p.resumen}</span>
            </span>
          </button>
        ))}
      </div>
      {pasos.map((p, i) => (
        <div key={p.id} role="tabpanel" id={`panel-${p.id}`} aria-labelledby={`tab-${p.id}`} hidden={i !== activo} className="panel-recorrido min-w-0">{p.panel}</div>
      ))}
    </div>
  );
}
