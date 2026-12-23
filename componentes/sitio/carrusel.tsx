"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/** Carrusel sobre fondo azul y desplazamiento nativo: se arrastra con el dedo, sin avance automático. Llega hasta el borde derecho de la pantalla. */
export function Carrusel({ etiqueta, titulo, children }: { etiqueta: string; titulo: ReactNode; children: ReactNode }) {
  const pista = useRef<HTMLUListElement>(null);
  const avance = useRef<HTMLSpanElement>(null);
  const parte = 1 / Children.count(children);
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
  /** La barra se mueve sin volver a dibujar el componente. */
  const alDesplazar = () => {
    const p = pista.current;
    if (p && avance.current) avance.current.style.transform = `scaleX(${parte + (1 - parte) * (p.scrollLeft / Math.max(1, p.scrollWidth - p.clientWidth))})`;
  };
  // aria-disabled y no disabled: al llegar al final, el foco del teclado no se pierde.
  const boton = "grid size-12 place-items-center rounded-full border border-white/35 text-white transition-[color,background-color,border-color] hover:border-white hover:bg-white hover:text-navy aria-disabled:pointer-events-none aria-disabled:opacity-35";
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        {titulo}
        <div className="flex gap-3">
          <button type="button" aria-label="Anterior" aria-disabled={borde.inicio} onClick={() => mover(-1)} className={boton}><ArrowLeft aria-hidden className="size-5" /></button>
          <button type="button" aria-label="Siguiente" aria-disabled={borde.fin} onClick={() => mover(1)} className={boton}><ArrowRight aria-hidden className="size-5" /></button>
        </div>
      </div>
      <div className="mt-12 -mr-[max(1.25rem,calc((100vw-74rem)/2+2rem))] md:-mr-[max(2rem,calc((100vw-74rem)/2+2rem))]">
        <ul ref={pista} tabIndex={0} onScroll={alDesplazar} aria-label={etiqueta} className="carrusel flex snap-x snap-mandatory gap-5 overflow-x-auto pt-1 pr-[max(1.25rem,calc((100vw-74rem)/2+2rem))] pb-2">
          {Children.map(children, (c) => <li className="flex w-[84%] shrink-0 snap-start sm:w-[23rem]">{c}</li>)}
        </ul>
      </div>
      <div aria-hidden className="mt-8 h-0.5 overflow-hidden rounded-full bg-white/20"><span ref={avance} className="block h-full origin-left bg-rojo" style={{ transform: `scaleX(${parte})` }} /></div>
    </div>
  );
}
