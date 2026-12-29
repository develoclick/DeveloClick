"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { clases } from "@/lib/clases";
import { estiloControl } from "@/componentes/ui/campo";
import { Girando } from "@/componentes/ui/cargador";

/**
 * Campo que busca en el servidor y ofrece hasta ocho opciones.
 * Enter elige si hay una sola: así funciona con un lector de códigos USB.
 */
export function Buscador<T extends { id: string; parecido?: boolean }>({ id, etiqueta, placeholder, buscar, alElegir, opcion, vacio, error }: {
  id: string; etiqueta: string; placeholder?: string; buscar: (q: string) => Promise<T[]>; alElegir: (x: T) => void;
  opcion: (x: T) => ReactNode; vacio: string; error?: string;
}) {
  const [texto, setTexto] = useState("");
  const [hallados, setHallados] = useState<T[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const turno = useRef(0);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => () => clearTimeout(espera.current), []);

  async function pedir(q: string) {
    clearTimeout(espera.current);
    const mio = ++turno.current;
    setBuscando(true);
    try {
      const r = await buscar(q);
      if (mio !== turno.current) return null; // llegó una búsqueda posterior
      setFallo(false);
      setHallados(r);
      setBuscando(false);
      return r;
    } catch {
      if (mio === turno.current) { setFallo(true); setHallados([]); setBuscando(false); }
      return null;
    }
  }
  function cerrar() { turno.current++; clearTimeout(espera.current); setBuscando(false); setHallados(null); }
  function elegir(x: T) { cerrar(); setTexto(""); alElegir(x); campo.current?.focus(); }

  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) cerrar(); }} onKeyDown={(e) => { if (e.key === "Escape") cerrar(); }}>
      <div className="mb-1.5 flex items-center justify-between gap-3"><label htmlFor={id} className="text-sm font-medium">{etiqueta}</label>{buscando && <span aria-hidden className="flex items-center gap-1.5 text-sm text-gris"><Girando />Buscando…</span>}</div>
      <input
        ref={campo} id={id} type="search" autoComplete="off" value={texto} placeholder={placeholder} className={estiloControl}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-nota` : undefined}
        onClick={() => { if (!hallados) void pedir(texto); }}
        onChange={(e) => { const q = e.target.value; setTexto(q); clearTimeout(espera.current); espera.current = setTimeout(() => void pedir(q), 250); }}
        onKeyDown={async (e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          const r = await pedir(texto);
          if (r?.length === 1 && !r[0].parecido) elegir(r[0]);
        }}
      />
      {error && <p id={`${id}-nota`} className="mt-1.5 text-sm text-rojo">{error}</p>}
      <p role="status" className="sr-only">{hallados && (hallados.length ? `${hallados.length} resultados` : vacio)}</p>
      {hallados && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-control border border-borde-fuerte bg-white shadow-captura">
          {hallados.length === 0 ? <p className="px-3 py-3 text-sm text-gris">{fallo ? "No se pudo buscar. Revisa tu conexión." : vacio}</p> : (
            <>{hallados[0].parecido && <p className="border-b border-borde px-3 py-2 text-sm text-gris">No está escrito así. ¿Buscabas esto?</p>}<ul>{hallados.map((x) => <li key={x.id}><button type="button" onClick={() => elegir(x)} className={clases("block min-h-11 w-full cursor-pointer px-3 py-2 text-left hover:bg-fondo focus-visible:bg-fondo")}>{opcion(x)}</button></li>)}</ul></>
          )}
        </div>
      )}
    </div>
  );
}
