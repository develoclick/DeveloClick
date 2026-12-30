"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clases } from "@/lib/clases";

export type Columna = { id: string; corto: string; largo: string; valor: number; texto: string; extra?: string };

/** Tope redondo para el eje: 1, 2, 5, 10, 20, 50… */
function tope(max: number) {
  if (max <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((x) => x * base).find((x) => x >= max)!;
}

/** Columnas por fecha. Se recorre con el puntero o con las flechas; la tabla de abajo tiene los mismos datos. */
export function Columnas({ datos, etiqueta, unidad, eje }: { datos: Columna[]; etiqueta: string; unidad: string; eje?: "soles" }) {
  const [i, setI] = useState<number | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const max = tope(Math.max(...datos.map((d) => d.valor)));
  const n = datos.length, foco = i ?? n - 1, d = datos[foco];
  const rotulo = (v: number) => (eje ? "S/ " : "") + v.toLocaleString("es-PE");
  function apuntar(e: PointerEvent) {
    const r = caja.current!.getBoundingClientRect();
    setI(Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n))));
  }
  function tecla(e: KeyboardEvent) {
    const a = { ArrowLeft: foco - 1, ArrowRight: foco + 1, Home: 0, End: n - 1 }[e.key];
    if (a === undefined) return;
    e.preventDefault();
    setI(Math.min(n - 1, Math.max(0, a)));
  }
  const cada = Math.ceil(n / 6);
  return (
    <div className="p-5">
      <div className="flex gap-3">
        <div aria-hidden className="flex h-48 shrink-0 flex-col justify-between text-right text-xs leading-none text-gris tabular-nums"><span>{rotulo(max)}</span><span>{rotulo(max / 2)}</span><span>0</span></div>
        <div className="min-w-0 flex-1">
          <div ref={caja} role="slider" tabIndex={0} aria-label={etiqueta} aria-valuemin={1} aria-valuemax={n} aria-valuenow={foco + 1} aria-valuetext={`${d.largo}: ${d.texto} ${unidad}${d.extra ? `, ${d.extra}` : ""}`}
            onPointerMove={apuntar} onPointerDown={apuntar} onPointerLeave={() => setI(null)} onKeyDown={tecla} onFocus={() => setI(foco)} onBlur={() => setI(null)}
            className="relative h-48 border-b border-borde-fuerte">
            <span aria-hidden className="absolute inset-x-0 top-0 border-t border-borde" /><span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-borde" />
            <div aria-hidden className="relative flex h-full items-end">
              {datos.map((x, k) => (
                <div key={x.id} className={clases("flex h-full flex-1 items-end justify-center px-px", i === k && "bg-navy/5")}>
                  {x.valor > 0 && <div className={clases("w-full max-w-6 rounded-t-[4px]", i === null || i === k ? "bg-dato" : "bg-dato/55")} style={{ height: `${Math.max(1.5, (x.valor / max) * 100)}%` }} />}
                </div>
              ))}
            </div>
            {i !== null && (
              <div aria-hidden className="pointer-events-none absolute top-1 z-10 w-max max-w-52 rounded-control border border-borde-fuerte bg-white px-3 py-2 text-sm shadow-captura"
                style={i < n / 2 ? { left: `calc(${((i + 1) / n) * 100}% + 6px)` } : { right: `calc(${((n - i) / n) * 100}% + 6px)` }}>
                <strong className="font-semibold tabular-nums">{d.texto}</strong> <span className="text-gris">{unidad}</span>
                <span className="block text-gris">{d.largo}</span>{d.extra && <span className="block text-gris">{d.extra}</span>}
              </div>
            )}
          </div>
          <div aria-hidden className="mt-2 flex text-xs text-gris">{datos.map((x, k) => <span key={x.id} className="relative h-4 flex-1">{k % cada === 0 && <span className="absolute left-0 whitespace-nowrap">{x.corto}</span>}</span>)}</div>
        </div>
      </div>
      <details className="mt-4"><summary className="cursor-pointer py-1 text-sm text-gris">Ver como tabla</summary>
        <div className="mt-2 max-h-72 overflow-y-auto" role="region" aria-label={`Tabla: ${etiqueta}`} tabIndex={0}>
          <table className="w-full text-sm"><thead><tr className="border-b border-borde text-left text-gris"><th scope="col" className="py-2 font-medium">Fecha</th><th scope="col" className="py-2 text-right font-medium capitalize">{unidad}</th></tr></thead>
            <tbody>{datos.toReversed().map((x) => <tr key={x.id} className="border-b border-borde last:border-0"><td className="py-2">{x.largo}</td><td className="py-2 text-right tabular-nums">{x.texto}</td></tr>)}</tbody></table>
        </div>
      </details>
    </div>
  );
}
