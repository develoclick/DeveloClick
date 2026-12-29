"use client";

import { startTransition, useActionState, useState } from "react";
import { conAviso } from "@/lib/avisos";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo, estiloControl, Selector } from "@/componentes/ui/campo";
import { cantidad, dinero } from "@/lib/formato";
import { leerNumero } from "@/lib/validacion/comun";
import { registrarDevolucion } from "./acciones";
import { valorDevuelto } from "./devuelto";
import { listaMetodos } from "./metodos";

const registrar = conAviso(registrarDevolucion);

export type LineaDevolver = { id: number; descripcion: string; unidad: string; vendida: number; devuelta: number; total: number; devueltoTotal: number; vuelveAlStock: boolean };

/** Devolver una parte o todo. La cuenta que vale la hace la base; aquí se adelanta para saber cuánto entregar. */
export function FormularioDevolucion({ venta, clave, pais, moneda, lineas, tasa, incluido, totalVenta, devuelto, deuda, recibido, cajaCerrada }: {
  venta: string; clave: string; pais: string; moneda: string; lineas: LineaDevolver[]; tasa: number; incluido: boolean; totalVenta: number; devuelto: number;
  /** Lo que todavía debe de esta venta. Nulo si no se puede ver. */ deuda: number | null; /** Lo que ya pagó y no se le devolvió: nunca se entrega más. Nulo si no se puede ver. */ recibido: number | null; cajaCerrada: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(registrar, {});
  const [d, setD] = useState<Record<number, { cantidad: string; stock: boolean }>>({});
  const [metodo, setMetodo] = useState("cash");
  const [referencia, setReferencia] = useState("");
  const [motivo, setMotivo] = useState("");
  const e = estado.errores ?? {};
  const de = (l: LineaDevolver) => d[l.id] ?? { cantidad: "", stock: true };
  const num = (l: LineaDevolver) => Math.max(0, leerNumero(de(l).cantidad, pais) ?? 0);
  const poner = (l: LineaDevolver, cambios: Partial<{ cantidad: string; stock: boolean }>) => setD((x) => ({ ...x, [l.id]: { ...de(l), ...cambios } }));
  const valor = Math.max(0, valorDevuelto(lineas.map((l) => ({ ...l, ahora: num(l) })), { tasa, incluido, moneda, totalVenta }) - devuelto);
  const baja = deuda === null ? 0 : Math.min(deuda, valor), entrega = Math.round(Math.min(valor - baja, recibido ?? Infinity) * 100) / 100;
  const sabe = recibido !== null;
  const guardar = () => startTransition(() => enviar({ venta, clave, motivo, metodo, referencia, lineas: lineas.filter((l) => de(l).cantidad.trim()).map((l) => ({ id: l.id, cantidad: de(l).cantidad, stock: l.vuelveAlStock && de(l).stock })) }));
  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) guardar(); }} className="space-y-5 px-5 pb-5">
      {estado.mensaje && !estado.ok && <Aviso>{estado.mensaje}</Aviso>}
      <ul>{lineas.filter((l) => l.vendida > l.devuelta).map((l) => {
        const queda = Math.round((l.vendida - l.devuelta) * 1000) / 1000, id = `dev-${l.id}`, malo = e[String(l.id)] ?? (num(l) > queda ? `Quedan ${cantidad(queda)}` : undefined);
        return (
          <li key={l.id} className="border-b border-borde py-3.5 first:pt-0">
            <div className="flex items-start justify-between gap-4">
              <label htmlFor={id} className="pt-2">{l.descripcion}<span className="block text-sm text-gris">Puede devolver {cantidad(queda)} {l.unidad}</span></label>
              <div className="w-28 shrink-0"><input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={de(l).cantidad} onChange={(ev) => poner(l, { cantidad: ev.target.value })} aria-invalid={malo ? true : undefined} aria-describedby={malo ? `${id}-nota` : undefined} className={`${estiloControl} text-right tabular-nums`} />
                {malo && <p id={`${id}-nota`} className="mt-1 text-right text-sm text-rojo">{malo}</p>}</div>
            </div>
            {l.vuelveAlStock && num(l) > 0 && <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]"><input type="checkbox" checked={de(l).stock} onChange={(ev) => poner(l, { stock: ev.target.checked })} className="size-5 accent-navy" />Está en buen estado: vuelve al stock</label>}
          </li>
        );
      })}</ul>
      {valor > 0 && (
        <dl role="status" className="space-y-1.5 tabular-nums">
          <div className="flex justify-between gap-4"><dt>Vale lo que devuelve</dt><dd className="font-semibold">{dinero(valor, moneda)}</dd></div>
          {baja > 0 && <div className="flex justify-between gap-4 text-gris"><dt>Baja lo que te debe</dt><dd>{dinero(baja, moneda)}</dd></div>}
          {sabe && <div className="flex justify-between gap-4 text-lg font-semibold"><dt>Le entregas</dt><dd>{dinero(entrega, moneda)}</dd></div>}
          {!sabe && <p className="text-sm text-gris">Primero baja lo que te debe; solo lo ya pagado se le entrega.</p>}
        </dl>
      )}
      {(!sabe || entrega > 0) && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Selector name="metodo-devolucion" etiqueta="Cómo le devuelves el dinero" value={metodo} onChange={(ev) => setMetodo(ev.target.value)}
            ayuda={metodo === "cash" ? (cajaCerrada ? "La caja está cerrada: esta salida no aparecerá en ningún cierre." : "Se descuenta de la caja abierta.") : undefined}>{listaMetodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Selector>
          {metodo !== "cash" && <Campo name="referencia-devolucion" etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" value={referencia} onChange={(ev) => setReferencia(ev.target.value)} />}
        </div>
      )}
      <Campo name="motivo-devolucion" etiqueta="Por qué lo devuelve" maxLength={300} autoComplete="off" value={motivo} error={e.motivo} onChange={(ev) => setMotivo(ev.target.value)} />
      <p className="text-sm text-gris">La venta original se conserva y la devolución queda registrada aparte. No se puede deshacer.</p>
      <Boton ocupado={enviando}>{enviando ? "Registrando…" : "Registrar devolución"}</Boton>
    </form>
  );
}
