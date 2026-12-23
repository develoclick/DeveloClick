"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/** Carrusel sobre el desplazamiento nativo: se arrastra con el dedo, sin avance automático. */
export function Carrusel({ etiqueta, titulo, children }: { etiqueta: string; titulo: ReactNode; children: ReactNode }) {
  const pista = useRef<HTMLUListElement>(null);
  const [borde, setBorde] = useState({ inicio: true, fin: false });

  useEffect(() => {
    const p = pista.current;
    if (!p) return;
    // Un observador en vez de medir: leer anchos al cargar obligaba a calcular toda la página.
    const [primera, ultima] = [p.firstElementChild!, p.lastElementChild!];
    const o = new IntersectionObserver((e) => e.forEach((x) => setBorde((b) => (x.target === primera ? { ...b, inicio: x.isIntersecting } : { ...b, fin: x.isIntersecting }))), { root: p, threshold: 0.95 });
    o.observe(primera);
    o.observe(ultima);
    return () => o.disconnect();
  }, []);

  const mover = (sentido: number) => {
    const p = pista.current;
    const ancho = p?.firstElementChild?.getBoundingClientRect().width;
    if (p && ancho) p.scrollBy({ left: sentido * (ancho + 20), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  // aria-disabled y no disabled: al llegar al final, el foco del teclado no se pierde.
  const boton = "grid size-12 place-items-center rounded-full border border-borde-fuerte bg-white transition-[color,background-color,border-color] hover:border-navy hover:bg-navy hover:text-white aria-disabled:pointer-events-none aria-disabled:opacity-35";
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        {titulo}
        <div className="flex gap-3">
          <button type="button" aria-label="Anterior" aria-disabled={borde.inicio} onClick={() => mover(-1)} className={boton}><ArrowLeft aria-hidden className="size-5" /></button>
          <button type="button" aria-label="Siguiente" aria-disabled={borde.fin} onClick={() => mover(1)} className={boton}><ArrowRight aria-hidden className="size-5" /></button>
        </div>
      </div>
      <div className="mt-10">
        <ul ref={pista} tabIndex={0} aria-label={etiqueta} className="carrusel flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4">
          {Children.map(children, (c) => <li className="flex w-[84%] shrink-0 snap-start sm:w-[22rem]">{c}</li>)}
        </ul>
      </div>
    </div>
  );
}
