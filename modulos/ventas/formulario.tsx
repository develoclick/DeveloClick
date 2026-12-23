"use client";

import { Trash2 } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { dinero } from "@/lib/formato";
import type { ClienteHallado } from "@/modulos/cotizaciones/acciones";
import type { ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import { EditorLineas, ElegirCliente, useLineas, type LineaInicial } from "@/modulos/cotizaciones/partes";
import { deudaDe, registrarVenta } from "./acciones";
import type { PagoEntrada } from "./esquema";
import { listaMetodos } from "./metodos";

export type InicialVenta = { clave: string; cotizacion?: string; cliente: ClienteHallado | null; deuda: string | null; moneda: string; impuesto: string; tasa: string; incluido: boolean; vence: string; lineas: LineaInicial[] };
const opciones = listaMetodos.map(([v, t]) => <option key={v} value={v}>{t}</option>);

export function FormularioVenta({ inicial, pais, monedaEmpresa, fiscal, conInventario, conCredito, hoy }: {
  inicial: InicialVenta; pais: string; monedaEmpresa: string; fiscal: string; conInventario: boolean; conCredito: boolean; hoy: string;
}) {
  const [estado, enviar, enviando] = useActionState(registrarVenta, {});
  const [d, setD] = useState({ moneda: inicial.moneda, impuesto: inicial.impuesto, tasa: inicial.tasa, incluido: inicial.incluido, vence: inicial.vence, nota: "", metodo: "cash", modo: "completo" as "completo" | "partes" });
  const [cliente, setCliente] = useState(inicial.cliente);
  const [deuda, setDeuda] = useState(inicial.deuda);
  const [nuevo, setNuevo] = useState<ClienteNuevo | null>(null);
  const [pagos, setPagos] = useState<(PagoEntrada & { clave: number })[]>([]);
  const [recibe, setRecibe] = useState("");
  const clave = useRef(0);
  const pedido = useRef(0);
  const l = useLineas(inicial.lineas, { pais, moneda: d.moneda, monedaEmpresa, tasa: d.tasa, incluido: d.incluido, conInventario });
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);

  const poner = (cambios: Partial<typeof d>) => setD((x) => ({ ...x, ...cambios }));
  const total = l.totales.total;
  const pagado = pagos.reduce((t, p) => t + l.num(p.importe), 0);
  const falta = Math.round((total - pagado) * 100) / 100;
  const vuelto = Math.round((l.num(recibe) - total) * 100) / 100;

  function elegirCliente(c: ClienteHallado | null) {
    setCliente(c);
    setDeuda(null);
    const mio = ++pedido.current;
    // Si la consulta falla no se bloquea la venta: es solo un aviso.
    if (c) deudaDe(c.id).then((x) => { if (mio === pedido.current) setDeuda(x); }, () => {});
  }
  const nuevoPago = (importe: number) => setPagos((ps) => [...ps, { clave: clave.current++, metodo: "cash", importe: importe > 0 ? String(importe) : "", referencia: "" }]);
  const editarPago = (n: number, cambios: Partial<PagoEntrada>) => setPagos((ps) => ps.map((p) => (p.clave === n ? { ...p, ...cambios } : p)));
  const registrar = () => startTransition(() => enviar({
    clave: inicial.clave, cotizacion: inicial.cotizacion, cliente: nuevo ? undefined : cliente?.id, nuevo: nuevo ?? undefined, ...d,
    pagos: pagos.map(({ metodo, importe, referencia }) => ({ metodo, importe, referencia })), lineas: l.entrada(),
  }));

  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) registrar(); }} className="space-y-6">
      <div ref={aviso}>{estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>
      <Panel titulo="Qué vendes"><EditorLineas l={l} errores={e} impuesto={d.impuesto} avisoStock="Corrige la cantidad o registra la entrada que falta." /></Panel>
      <Panel titulo="Cliente">
        <div className="p-5">
          <ElegirCliente cliente={cliente} alElegir={elegirCliente} nuevo={nuevo} alCrear={setNuevo} errores={e} fiscal={fiscal} etiqueta="Buscar cliente (opcional)" />
          {cliente && !nuevo && deuda && <div className="mt-4"><Aviso tipo="info">{deuda}</Aviso></div>}
        </div>
      </Panel>

      <Panel titulo="Pago">
        <div className="p-5">
          <fieldset>
            <legend className="sr-only">Cómo paga</legend>
            <div className="mb-5 flex flex-wrap gap-2">
              {([["completo", "Paga todo ahora"], ["partes", conCredito ? "Varios métodos o al crédito" : "Varios métodos"]] as const).map(([v, t]) => (
                <label key={v} className={clases("flex min-h-11 cursor-pointer items-center rounded-control border px-4 text-[0.9375rem] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy", d.modo === v ? "border-navy bg-navy text-white" : "border-borde-fuerte hover:border-navy")}>
                  <input type="radio" name="modo" value={v} checked={d.modo === v} onChange={() => poner({ modo: v })} className="sr-only" />{t}
                </label>
              ))}
            </div>
          </fieldset>
          {d.modo === "completo" ? (
            <div className="grid gap-5 sm:grid-cols-3">
              <Selector name="metodo" etiqueta="Método de pago" value={d.metodo} onChange={(ev) => poner({ metodo: ev.target.value })}>{opciones}</Selector>
              {d.metodo === "cash" && <Campo name="recibe" etiqueta="Con cuánto paga" opcional inputMode="decimal" autoComplete="off" value={recibe} onChange={(ev) => setRecibe(ev.target.value)}
                ayuda={l.num(recibe) > 0 ? (vuelto >= 0 ? `Vuelto: ${dinero(vuelto, d.moneda)}` : `Faltan ${dinero(-vuelto, d.moneda)}`) : "Para calcular el vuelto. No se guarda."} />}
            </div>
          ) : (
            <>
              <ul className="space-y-4">
                {pagos.map((p, i) => (
                  <li key={p.clave} className="grid items-start gap-3 sm:grid-cols-[1fr_10rem_1fr_2.75rem]">
                    <Selector name={`pago-${p.clave}-metodo`} etiqueta={`Método del pago ${i + 1}`} value={p.metodo} onChange={(ev) => editarPago(p.clave, { metodo: ev.target.value })}>{opciones}</Selector>
                    <Campo name={`pago-${p.clave}-importe`} etiqueta={`Importe del pago ${i + 1}`} inputMode="decimal" autoComplete="off" value={p.importe} error={e[`pagos.${i}.importe`]} onChange={(ev) => editarPago(p.clave, { importe: ev.target.value })} />
                    <Campo name={`pago-${p.clave}-ref`} etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" value={p.referencia} onChange={(ev) => editarPago(p.clave, { referencia: ev.target.value })} />
                    <button type="button" onClick={() => setPagos((ps) => ps.filter((x) => x.clave !== p.clave))} aria-label={`Quitar el pago ${i + 1}`} className="grid size-11 cursor-pointer place-items-center rounded-control text-gris hover:bg-fondo hover:text-rojo sm:mt-[1.6875rem]"><Trash2 aria-hidden className="size-4" /></button>
                  </li>
                ))}
              </ul>
              {pagos.length < 10 && <Boton type="button" variante="secundario" className={pagos.length ? "mt-4" : ""} onClick={() => nuevoPago(falta)}>Agregar pago</Boton>}
              <div className="mt-5 border-t border-borde pt-4" aria-live="polite">
                {falta < 0 ? <p className="text-rojo">Los pagos superan el total por {dinero(-falta, d.moneda)}.</p>
                  : falta === 0 ? <p className="text-verde">Pagado completo.</p>
                  : conCredito ? <p>Queda debiendo <strong className="font-semibold tabular-nums">{dinero(falta, d.moneda)}</strong>. Pasa a Cuentas por cobrar.</p>
                  : <p className="text-rojo">Faltan {dinero(falta, d.moneda)}. Para vender al crédito necesitas Cuentas por cobrar en tu plan.</p>}
              </div>
              {falta > 0 && conCredito && <Campo name="vence" type="date" min={hoy} etiqueta="Debe pagar hasta" className="mt-4 max-w-56" value={d.vence} error={e.vence} onChange={(ev) => poner({ vence: ev.target.value })} />}
            </>
          )}
        </div>
      </Panel>

      <details className="rounded-panel border border-borde bg-white" open={Boolean(e.impuesto || e.tasa || e.nota) || undefined}>
        <summary className="cursor-pointer px-5 py-4 font-semibold">Moneda, impuesto y nota</summary>
        <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-4">
          <Selector name="moneda" etiqueta="Moneda" value={d.moneda} onChange={(ev) => poner({ moneda: ev.target.value })} ayuda={l.filas.length ? "Al cambiarla, los precios no se convierten." : undefined}>{[...new Set([monedaEmpresa, "USD"])].map((m) => <option key={m}>{m}</option>)}</Selector>
          <Selector name="incluido" etiqueta="Tus precios" value={d.incluido ? "si" : "no"} onChange={(ev) => poner({ incluido: ev.target.value === "si" })}><option value="si">Ya incluyen {d.impuesto || "impuesto"}</option><option value="no">Son más {d.impuesto || "impuesto"}</option></Selector>
          <Campo name="impuesto" etiqueta="Impuesto" maxLength={20} autoComplete="off" value={d.impuesto} error={e.impuesto} onChange={(ev) => poner({ impuesto: ev.target.value })} />
          <Campo name="tasa" etiqueta="Porcentaje" inputMode="decimal" autoComplete="off" value={d.tasa} error={e.tasa} onChange={(ev) => poner({ tasa: ev.target.value })} ayuda="Escribe 0 si no aplica." />
          <Campo name="nota" etiqueta="Nota interna" opcional maxLength={500} autoComplete="off" value={d.nota} error={e.nota} onChange={(ev) => poner({ nota: ev.target.value })} className="sm:col-span-2 lg:col-span-4" />
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-4">
        <Boton disabled={enviando}>{enviando ? "Registrando…" : `Registrar venta de ${dinero(total, d.moneda)}`}</Boton>
        <p className="text-sm text-gris">{conInventario ? "Descuenta el stock de los productos de tu inventario." : "Una venta registrada no se edita: se anula y se hace otra."}</p>
      </div>
    </form>
  );
}
