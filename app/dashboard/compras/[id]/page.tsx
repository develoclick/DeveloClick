import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel, td, th } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaEn } from "@/lib/cotizacion";
import { cantidad, dinero, fechaCorta, fechaHora, fechaLarga, precioUnitario } from "@/lib/formato";
import { estadoCaja } from "@/modulos/caja/datos";
import { anularCompra, anularPago, pagarCompra } from "@/modulos/compras/acciones";
import { exigirCompras, leerCompra } from "@/modulos/compras/datos";
import { PAISES } from "@/modulos/organizacion/paises";
import { listaMetodos, METODOS } from "@/modulos/ventas/metodos";

export const metadata: Metadata = { title: "Compra" };

export default async function PaginaCompra({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ registrada?: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, puedeGestionar } = await exigirCompras();
  const [{ id }, { registrada }] = await Promise.all([params, searchParams]);
  const x = await leerCompra(supabase, empresa.id, id);
  if (!x) notFound();
  const { compra: c, lineas, pagos } = x;
  const caja = c.pending && puedeEscribir && apps.includes("ventas") ? await estadoCaja(supabase, empresa.id) : null;
  const vigente = c.status === "completed", hoy = fechaEn(empresa.country), impuesto = PAISES.find((p) => p.codigo === empresa.country)?.impuesto ?? "Impuesto";
  const oculto = <input type="hidden" name="id" value={id} />;
  return (
    <>
      {vigente && (registrada === "si" || registrada === "antes") && <div className="mb-6"><Aviso tipo="ok"><strong className="font-semibold">Compra registrada.</strong> {registrada === "si" ? "Subió el stock y quedó actualizado el costo." : "Ya había llegado en el intento anterior. Revisa que esté como la querías: lo que cambiaste después no se guardó."}</Aviso></div>}
      <Encabezado titulo={c.code} volver={{ href: "/dashboard/compras", texto: "Compras" }} descripcion={`${fechaLarga(c.bought_on)}${c.document ? `, ${c.document}` : ""}. Registrada el ${fechaHora(c.created_at)} por ${c.created_by_email ?? "una cuenta eliminada"}.`}>
        {puedeEscribir && <BotonEnlace href="/dashboard/compras/nueva" variante="secundario">Nueva compra</BotonEnlace>}
      </Encabezado>
      {!vigente && <div className="mb-5"><Aviso>Anulada el {fechaLarga(c.voided_at!)} por {c.voided_by_email ?? "una cuenta eliminada"}. Motivo: {c.void_reason}</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel>
            <div className="overflow-x-auto"><table className="w-full text-[0.9375rem]">
              <thead className="border-b border-borde"><tr><th scope="col" className={th}>Producto</th><th scope="col" className={`${th} text-right`}>Cantidad</th><th scope="col" className={`${th} hidden text-right sm:table-cell`}>Precio</th><th scope="col" className={`${th} hidden text-right md:table-cell`}>Costo que dejó</th><th scope="col" className={`${th} text-right`}>Importe</th></tr></thead>
              <tbody>{lineas.map((l, i) => (
                <tr key={i} className="border-b border-borde last:border-0">
                  <td className={td}><Link href={`/dashboard/inventario/${l.product_id}`} className="font-medium hover:text-rojo">{l.description}</Link></td>
                  <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{cantidad(l.quantity)} <span className="text-sm text-gris">{l.unit}</span>{l.factor !== 1 && <span className="block text-sm text-gris">{cantidad(l.quantity * l.factor)} en stock</span>}</td>
                  <td className={`${td} hidden text-right tabular-nums sm:table-cell`}>{precioUnitario(l.unit_price, c.currency)}</td>
                  <td className={`${td} hidden text-right tabular-nums md:table-cell`}>{precioUnitario(l.unit_cost, c.currency)}{l.prev_cost > 0 && l.prev_cost !== l.unit_cost && <span className="block text-sm text-gris">Antes {precioUnitario(l.prev_cost, c.currency)}</span>}</td>
                  <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(l.total, c.currency)}</td>
                </tr>
              ))}</tbody>
            </table></div>
            <dl aria-label="Totales" className="ml-auto max-w-xs space-y-1.5 px-5 py-4 tabular-nums">
              {c.tax_rate > 0 && <><div className="flex justify-between text-gris"><dt>Subtotal</dt><dd>{dinero(c.subtotal, c.currency)}</dd></div><div className="flex justify-between text-gris"><dt>{impuesto} ({cantidad(c.tax_rate)} %)</dt><dd>{dinero(c.tax, c.currency)}</dd></div></>}
              <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{dinero(c.total, c.currency)}</dd></div>
            </dl>
          </Panel>
          <Panel titulo="Pagos">
            {pagos.length ? <ul>{pagos.map((p) => (
              <li key={p.id} className="border-b border-borde px-5 py-3.5 last:border-0">
                <div className="flex justify-between gap-4"><span>{fechaCorta(p.paid_on)}, {METODOS[p.method]}{p.cash_movement_id && ", de la caja"}<span className="block text-sm text-gris">{[p.reference, p.created_by_email].filter(Boolean).join(" · ")}</span></span><span className={`whitespace-nowrap tabular-nums ${p.voided_at ? "text-gris line-through" : "font-medium"}`}>{dinero(p.amount, c.currency)}</span></div>
                {p.voided_at ? <p className="text-sm text-rojo">Anulado: {p.void_reason}</p> : puedeGestionar && vigente && c.supplier_id && (
                  <details><summary className="cursor-pointer py-1 text-sm text-gris underline underline-offset-4">Anular pago</summary>
                    <Formulario accion={anularPago} className="mt-2 max-w-sm"><input type="hidden" name="id" value={p.id} /><CampoF id={`motivo-${p.id}`} name="motivo" etiqueta="Motivo" maxLength={300} autoComplete="off" /><Enviar variante="peligro" enviando="Anulando…">Anular este pago</Enviar></Formulario></details>
                )}
              </li>
            ))}</ul> : <p className="p-5 text-gris">Todavía no le pagaste nada.</p>}
          </Panel>
          {c.note && <Panel titulo="Nota"><p className="px-5 py-4 whitespace-pre-line">{c.note}</p></Panel>}
        </div>
        <div className="space-y-6">
          <Panel titulo="Proveedor"><div className="p-5">{c.supplier_id ? <Link href={`/dashboard/compras/proveedores/${c.supplier_id}`} className="font-semibold hover:text-rojo">{c.supplier_name}</Link> : <p className="text-gris">Compra sin proveedor.</p>}
            {c.pending && <p className={`mt-3 ${c.overdue ? "text-rojo" : "text-ambar"}`}>Le debes <strong className="font-semibold tabular-nums">{dinero(c.balance, c.currency)}</strong>. {c.overdue ? "Venció" : "Vence"} el {fechaLarga(c.due_on!)}.</p>}</div></Panel>
          {c.pending && puedeEscribir && (
            <Panel titulo="Registrar pago">
              <Formulario key={c.balance} accion={pagarCompra} className="p-5">{oculto}<input type="hidden" name="clave" value={randomUUID()} />
                <CampoF name="importe" etiqueta={`Importe en ${c.currency}`} inputMode="decimal" autoComplete="off" defaultValue={String(c.balance)} />
                <SelectorF name="metodo" etiqueta="Método de pago" defaultValue="transfer">{listaMetodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</SelectorF>
                {caja?.session && <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem]"><input type="checkbox" name="caja" value="si" className="size-5 shrink-0 accent-navy" />Si es efectivo, salió de la caja abierta</label>}
                <CampoF name="referencia" etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" />
                <CampoF name="fecha" type="date" etiqueta="Cuándo pagaste" min={c.bought_on} max={hoy} defaultValue={hoy} />
                <Enviar className="w-full">Registrar pago</Enviar>
              </Formulario>
            </Panel>
          )}
          {puedeGestionar && vigente && (
            <details className="rounded-panel border border-borde bg-white">
              <summary className="cursor-pointer px-5 py-4 font-medium">Anular la compra</summary>
              <Formulario accion={anularCompra} className="px-5 pb-5">{oculto}
                <p className="text-sm text-gris">Saca del stock lo que entró, devuelve el costo anterior y anula sus pagos. El precio de venta no cambia. No se puede deshacer.</p>
                <CampoF name="motivo" etiqueta="Motivo" maxLength={300} autoComplete="off" /><Enviar variante="peligro" enviando="Anulando…">Anular compra</Enviar>
              </Formulario>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
