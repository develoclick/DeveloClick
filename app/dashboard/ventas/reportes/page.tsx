import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Encabezado, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { fechaEn } from "@/lib/cotizacion";
import { cantidad, dinero, fechaCorta, fechaLarga } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { esFecha, porMoneda, reporteVentas } from "@/modulos/ventas/datos";
import { METODOS } from "@/modulos/ventas/metodos";

export const metadata: Metadata = { title: "Reportes de ventas" };

function Tabla({ titulo, columnas, filas, vacio }: { titulo: string; columnas: string[]; filas: ReactNode[][]; vacio?: string }) {
  return (
    <Panel titulo={titulo}>
      {filas.length ? <div className="max-h-[28rem] overflow-auto" tabIndex={0} role="region" aria-label={titulo}><table className="w-full text-[0.9375rem]">
        <thead className="border-b border-borde"><tr>{columnas.map((c, i) => <th key={c} scope="col" className={clases(th, i > 0 && "text-right")}>{c}</th>)}</tr></thead>
        <tbody>{filas.map((f, i) => <tr key={i} className="border-b border-borde last:border-0">{f.map((x, j) => <td key={j} className={clases(td, j > 0 && "text-right whitespace-nowrap tabular-nums")}>{x}</td>)}</tr>)}</tbody>
      </table></div> : <p className="p-5 text-gris">{vacio ?? "Sin datos en estas fechas."}</p>}
    </Panel>
  );
}

export default async function Reportes({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const { supabase, empresa } = await exigirApp("ventas");
  const p = await searchParams;
  const hoy = fechaEn(empresa.country), mes = `${hoy.slice(0, 8)}01`;
  let desde = esFecha(p.desde) ?? mes, hasta = esFecha(p.hasta) ?? hoy;
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  const r = await reporteVentas(supabase, empresa.id, desde, hasta);
  const rangos = [["Hoy", hoy, hoy], ["7 días", fechaEn(empresa.country, -6), hoy], ["Este mes", mes, hoy]] as const;
  const m = r.margin;
  return (
    <>
      <Encabezado titulo="Reportes de ventas" volver={{ href: "/dashboard/ventas", texto: "Ventas" }} descripcion={desde === hasta ? fechaLarga(desde) : `Del ${fechaLarga(desde)} al ${fechaLarga(hasta)}. No cuenta las ventas anuladas y resta lo devuelto de la venta original.`}>
        {empresa.country === "PE" && <BotonEnlace href="/dashboard/ventas/contador" variante="secundario">Para el contador</BotonEnlace>}
      </Encabezado>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <nav aria-label="Rangos" className="flex gap-1">{rangos.map(([t, a, b]) => <Link key={t} href={`/dashboard/ventas/reportes?desde=${a}&hasta=${b}`} aria-current={a === desde && b === hasta ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] whitespace-nowrap", a === desde && b === hasta ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}</nav>
        <form className="flex flex-wrap items-end gap-2.5">
          <label className="text-sm text-gris">Desde<input type="date" name="desde" defaultValue={desde} key={desde} className={clases(estiloControl, "mt-1")} /></label>
          <label className="text-sm text-gris">Hasta<input type="date" name="hasta" defaultValue={hasta} key={hasta} className={clases(estiloControl, "mt-1")} /></label>
          <Boton variante="secundario">Ver</Boton>
        </form>
      </div>
      {r.totals.length === 0 ? <Panel><Vacio titulo="Sin ventas en estas fechas" texto="Elige otro rango o registra una venta."><BotonEnlace href="/dashboard/ventas/nueva">Registrar venta</BotonEnlace></Vacio></Panel> : (
        <div className="space-y-6">
          <dl className={clases("grid overflow-hidden rounded-panel border border-borde bg-white", m ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3")}>
            {[["Vendido", porMoneda(r.totals, dinero)], ["Ventas", cantidad(r.totals.reduce((t, x) => t + x.sales, 0))], ["No cobrado al vender", porMoneda(r.totals.filter((x) => x.credit > 0).map((x) => ({ currency: x.currency, total: x.credit })), dinero)],
              ...(m ? [["Ganancia bruta", m.cost > 0 ? dinero(m.net - m.cost, empresa.currency) : "—"]] : [])].map(([t, v], i) => <div key={t} className={`px-5 py-4 ${i ? "border-t border-borde sm:border-t-0 sm:border-l" : ""}`}><dt className="text-sm text-gris">{t}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd></div>)}
          </dl>
          {m && <p className="text-sm text-gris">La ganancia bruta es la venta sin impuesto menos el costo del producto el día que se vendió. Solo cuenta productos de tu inventario con costo registrado, en {empresa.currency}.</p>}
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Tabla titulo="Por día" columnas={["Día", "Ventas", "Total"]} filas={r.days.map((x) => [fechaCorta(x.day), cantidad(x.sales), dinero(x.total, x.currency)])} />
            <Tabla titulo="Por producto" columnas={["Producto", "Cantidad", "Total"]} filas={r.products.map((x) => [x.name, `${cantidad(x.quantity)} ${x.unit}`, dinero(x.total, x.currency)])} />
            <Tabla titulo="Por cliente" columnas={["Cliente", "Ventas", "Total"]} filas={r.customers.map((x) => [x.customer_id ? <Link key="c" href={`/dashboard/clientes/${x.customer_id}`} className="hover:text-rojo">{x.name}</Link> : x.name, cantidad(x.sales), dinero(x.total, x.currency)])} />
            <div className="space-y-6">
              <Tabla titulo="Por vendedor" columnas={["Vendedor", "Ventas", "Total"]} filas={r.sellers.map((x) => [<span key="v" className="break-all">{x.name}</span>, cantidad(x.sales), dinero(x.total, x.currency)])} />
              <Tabla titulo="Cómo te pagaron" columnas={["Método", "Recibido al vender"]} vacio="Nada se cobró al momento de vender." filas={r.methods.map((x) => [METODOS[x.method], dinero(x.total, x.currency)])} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
