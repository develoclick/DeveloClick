"use client";

import { useState, type ReactNode } from "react";
import { Campo } from "@/componentes/ui/campo";
import { igv, margen, precioPorMargen, puntoReposicion, recargo } from "@/lib/calculos";
import { leerNumero } from "@/lib/validacion/comun";

const f = (n: number, d = 2) => n.toLocaleString("es-PE", { minimumFractionDigits: d, maximumFractionDigits: d });

function useValores<T extends Record<string, string>>(inicial: T) {
  const [v, setV] = useState(inicial);
  const campo = (name: keyof T & string) => ({ name, inputMode: "decimal" as const, value: v[name], onChange: (e: { target: { value: string } }) => setV({ ...v, [name]: e.target.value }) });
  const num = (name: keyof T) => { const n = leerNumero(v[name]); return n !== null && n >= 0 ? n : null; };
  return { campo, num };
}

function Marco({ campos, resultado }: { campos: ReactNode; resultado: ReactNode }) {
  return (
    <div className="grid overflow-hidden rounded-panel border border-borde-fuerte md:grid-cols-2">
      <div className="space-y-5 p-6 sm:p-8">{campos}</div>
      <div aria-live="polite" className="border-t border-borde-fuerte bg-fondo p-6 sm:p-8 md:border-t-0 md:border-l">{resultado}</div>
    </div>
  );
}

const Incompleto = () => <p className="text-gris">Completa los campos con números válidos para ver el resultado.</p>;

export function CalculadoraMargen() {
  const { campo, num } = useValores({ costo: "20", margen: "30" });
  const c = num("costo"), m = num("margen");
  const precio = c !== null && m !== null ? precioPorMargen(c, m) : null;
  return (
    <Marco
      campos={<>
        <Campo {...campo("costo")} etiqueta="Costo del producto" ayuda="Lo que pagas, incluido el flete por unidad." />
        <Campo {...campo("margen")} etiqueta="Margen que quieres ganar (%)" ayuda="Sobre el precio de venta. Menor que 100." />
      </>}
      resultado={precio === null || c === null ? <Incompleto /> : <>
        <p className="text-gris">Precio de venta sin impuestos</p>
        <p className="mt-1 text-4xl font-semibold tracking-[-0.03em] tabular-nums">{f(precio)}</p>
        <dl className="mt-6 space-y-3 border-t border-borde-fuerte pt-5">
          <div className="flex justify-between gap-4"><dt className="text-gris">Ganancia por unidad</dt><dd className="tabular-nums">{f(precio - c)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-gris">Margen sobre la venta</dt><dd className="tabular-nums">{f(margen(c, precio) ?? 0, 1)} %</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-gris">Recargo sobre el costo</dt><dd className="tabular-nums">{c > 0 ? `${f(recargo(c, precio) ?? 0, 1)} %` : "—"}</dd></div>
        </dl>
      </>}
    />
  );
}

export function CalculadoraIgv() {
  const { campo, num } = useValores({ monto: "100", tasa: "18" });
  const [incluido, setIncluido] = useState(false);
  const m = num("monto"), t = num("tasa");
  const r = m !== null && t !== null && t <= 100 ? igv(m, t, incluido) : null;
  return (
    <Marco
      campos={<>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Qué quieres hacer</legend>
          <div className="grid grid-cols-2 gap-2">
            {[[false, "Agregar IGV"], [true, "Quitar IGV"]].map(([v, texto]) => (
              <label key={String(texto)} className="flex cursor-pointer items-center gap-2.5 rounded-control border border-borde-fuerte px-3 py-2.5 has-checked:border-navy has-checked:bg-fondo has-checked:font-medium">
                <input type="radio" name="operacion" checked={incluido === v} onChange={() => setIncluido(v === true)} className="accent-rojo" />{texto}
              </label>
            ))}
          </div>
        </fieldset>
        <Campo {...campo("monto")} etiqueta={incluido ? "Total con IGV" : "Valor sin IGV"} />
        <Campo {...campo("tasa")} etiqueta="Tasa (%)" ayuda="18 es la general. 10.5 en 2026 para restaurantes y hoteles MYPE." />
      </>}
      resultado={r === null ? <Incompleto /> : <>
        <p className="text-gris">{incluido ? "Valor sin IGV" : "Total con IGV"}</p>
        <p className="mt-1 text-4xl font-semibold tracking-[-0.03em] tabular-nums">S/ {f(incluido ? r.valor : r.total)}</p>
        <dl className="mt-6 space-y-3 border-t border-borde-fuerte pt-5">
          <div className="flex justify-between gap-4"><dt className="text-gris">Valor de venta</dt><dd className="tabular-nums">{f(r.valor)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-gris">IGV</dt><dd className="tabular-nums">{f(r.impuesto)}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-gris">Precio de venta</dt><dd className="tabular-nums">{f(r.total)}</dd></div>
        </dl>
      </>}
    />
  );
}

export function CalculadoraReposicion() {
  const { campo, num } = useValores({ venta: "8", entrega: "5", reserva: "3" });
  const v = num("venta"), e = num("entrega"), r = num("reserva");
  return (
    <Marco
      campos={<>
        <Campo {...campo("venta")} etiqueta="Unidades que vendes al día" ayuda="Promedio de las últimas semanas." />
        <Campo {...campo("entrega")} etiqueta="Días que tarda el proveedor" />
        <Campo {...campo("reserva")} etiqueta="Días de reserva" ayuda="Colchón por si el proveedor se atrasa o vendes más." />
      </>}
      resultado={v === null || e === null || r === null ? <Incompleto /> : <>
        <p className="text-gris">Vuelve a comprar cuando te queden</p>
        <p className="mt-1 text-4xl font-semibold tracking-[-0.03em] tabular-nums">{f(puntoReposicion(v, e, r), 0)} unidades</p>
        <p className="mt-6 border-t border-borde-fuerte pt-5 text-gris">{f(v * e, 1)} para cubrir la entrega y {f(v * r, 1)} de reserva.</p>
      </>}
    />
  );
}
