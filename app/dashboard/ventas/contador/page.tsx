import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { Boton, estiloBoton } from "@/componentes/ui/boton";
import { estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { cantidad, dinero, fechaCorta } from "@/lib/formato";
import { reporteContador } from "@/modulos/contador/datos";
import { meses, neto, nombreMes, type Total } from "@/modulos/contador/reporte";

export const metadata: Metadata = { title: "Reporte para el contador" };
const VISIBLES = 15, num = clases(td, "text-right whitespace-nowrap tabular-nums");

function Totales({ filas, total }: { filas: Total[]; total: boolean }) {
  const una = (x: Total, fuerte: boolean) => (
    <tr key={`${x.concepto}${x.moneda}`} className={clases("border-b border-borde last:border-0", fuerte && "font-semibold")}>
      <th scope="row" className={clases(td, "text-left", fuerte ? "font-semibold" : "font-normal")}>{x.concepto} <span className="font-normal text-gris">({cantidad(x.cantidad)})</span></th>
      <td className={clases(num, "hidden sm:table-cell")}>{dinero(x.gravado, x.moneda)}</td><td className={clases(num, "hidden sm:table-cell")}>{dinero(x.sinIgv, x.moneda)}</td>
      <td className={num}>{dinero(x.igv, x.moneda)}</td><td className={num}>{dinero(x.total, x.moneda)}</td>
    </tr>
  );
  return (
    <table className="w-full text-[0.9375rem]">
      <thead className="border-b border-borde"><tr><th scope="col" className={th}>Concepto</th><th scope="col" className={clases(th, "hidden text-right sm:table-cell")}>Base gravada</th><th scope="col" className={clases(th, "hidden text-right sm:table-cell")}>Sin IGV</th><th scope="col" className={clases(th, "text-right")}>IGV</th><th scope="col" className={clases(th, "text-right")}>Total</th></tr></thead>
      <tbody>{filas.map((x) => una(x, false))}{total && neto(filas).map((x) => una(x, true))}</tbody>
    </table>
  );
}

export default async function Contador({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const r = await reporteContador((await searchParams).mes);
  const vacio = !r.ventas.length && !r.compras.length && !r.revisar.length;
  return (
    <>
      <Encabezado titulo="Reporte para el contador" volver={{ href: "/dashboard/ventas/reportes", texto: "Reportes" }} descripcion="Un Excel con las boletas, facturas, notas de crédito y compras del mes, y lo que falta resolver antes de declarar." />
      <form className="mb-6 flex flex-wrap items-end gap-2.5">
        <label className="text-sm text-gris">Mes<select name="mes" key={r.mes} defaultValue={r.mes} className={clases(estiloControl, "mt-1")}>{meses(r.hoy).map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}</select></label>
        <Boton variante="secundario">Ver</Boton>
        {!vacio && <a href={`/dashboard/ventas/contador/descargar?mes=${r.mes}`} className={estiloBoton()}>Descargar Excel</a>}
      </form>
      {vacio ? <Panel><Vacio titulo={`Sin movimientos en ${nombreMes(r.mes)}`} texto="Elige otro mes. Aparecen tus ventas y tus compras registradas." /></Panel> : (
        <div className="space-y-6">
          {r.abierto && <p className="text-ambar">El mes todavía no termina: descárgalo de nuevo cuando cierre.</p>}
          <Panel titulo={r.revisar.length ? `Antes de enviarlo, revisa ${r.revisar.length === 1 ? "esto" : `estas ${cantidad(r.revisar.length)}`}` : "Antes de enviarlo"}>
            {r.revisar.length === 0 ? <p className="px-5 py-6 text-gris">Nada por revisar en lo que registraste este mes.</p> : <>
              <ul>{r.revisar.slice(0, VISIBLES).map((x, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-borde px-5 py-4 last:border-0">
                  <div className="min-w-0 flex-1 basis-60"><p className="font-medium">{x.tema}</p><p className="mt-0.5 text-[0.9375rem]"><Link href={x.href} className="text-rojo underline underline-offset-4">{x.que}</Link></p><p className="mt-0.5 text-sm text-gris">{x.hacer}</p></div>
                  <p className="whitespace-nowrap tabular-nums sm:text-right">{dinero(x.importe, x.moneda)}<span className="block text-sm text-gris">{fechaCorta(x.fecha)}</span></p>
                </li>
              ))}</ul>
              {r.revisar.length > VISIBLES && <p className="border-t border-borde px-5 py-4 text-sm text-gris">Se muestran {VISIBLES}. El Excel trae la lista completa.</p>}
            </>}
          </Panel>
          <Panel titulo="Ventas con comprobante">{r.ventasTotales.length ? <Totales filas={r.ventasTotales} total /> : <p className="px-5 py-6 text-gris">Ninguna boleta ni factura cuenta en este mes.</p>}</Panel>
          {r.conCompras && <Panel titulo="Compras registradas">{r.comprasTotales.length ? <Totales filas={r.comprasTotales} total={false} /> : <p className="px-5 py-6 text-gris">No anotaste compras en este mes.</p>}</Panel>}
          <p className="max-w-[75ch] text-sm text-gris">Es un resumen de lo registrado en DeveloClick. No es un registro oficial de SUNAT ni reemplaza al SIRE. No incluye lo emitido directamente en el panel de Nubefact ni los comprobantes de prueba.</p>
        </div>
      )}
    </>
  );
}
