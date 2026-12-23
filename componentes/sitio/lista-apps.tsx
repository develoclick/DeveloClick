"use client";

import { useState, type ReactNode } from "react";
import { clases } from "@/lib/clases";

/** Filtro del catálogo. Las filas llegan ya renderizadas desde el servidor. */
export function ListaApps({ filas, categorias }: { filas: { slug: string; categorias: string[]; fila: ReactNode }[]; categorias: string[] }) {
  const [activa, setActiva] = useState<string | null>(null);
  return (
    <>
      <div role="group" aria-label="Filtrar por área" className="flex flex-wrap gap-2">
        {[null, ...categorias].map((c) => (
          <button
            key={c ?? "todas"} type="button" aria-pressed={activa === c} onClick={() => setActiva(c)}
            className={clases("min-h-11 rounded-control border px-4 text-[0.9375rem]", activa === c ? "border-navy bg-navy text-white" : "border-borde-fuerte hover:border-navy")}
          >
            {c ?? "Todas"}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {filas.map((f) => <div key={f.slug} hidden={activa !== null && !f.categorias.includes(activa)}>{f.fila}</div>)}
      </div>
    </>
  );
}
