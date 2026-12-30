import type { Metadata } from "next";
import Link from "next/link";
import { Columnas } from "@/componentes/interno/columnas";
import { Cifra } from "@/componentes/interno/piezas";
import { Encabezado, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { nombreDePlan } from "@/lib/catalogo";
import { cantidad, dinero, fechaCorta } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { aMeses } from "@/modulos/interno/columnas";
import { METODOS, type Ingresos } from "@/modulos/interno/datos";

export const metadata: Metadata = { title: "Ingresos" };

export default async function PaginaIngresos() {
  const { supabase } = await exigirInterno();
  const { data, error } = await supabase.rpc("admin_income");
  if (error) throw new Error("No se pudieron leer los ingresos");
  const r = data as Ingresos, mes = r.months.at(-1)!, anterior = r.months.at(-2)!, soles = (n: number) => dinero(Number(n), "PEN");
  return (
    <>
      <Encabezado titulo="Ingresos" descripcion="Dinero que las empresas pagaron a DeveloClick, antes de comisiones e impuestos. Solo cuenta pagos confirmados." />
      <dl className="grid gap-3 sm:grid-cols-3">
        <Cifra titulo="Este mes" valor={soles(mes.amount)} nota={`${cantidad(mes.n)} ${mes.n === 1 ? "pago" : "pagos"}`} />
        <Cifra titulo="Mes anterior" valor={soles(anterior.amount)} nota={`${cantidad(anterior.n)} ${anterior.n === 1 ? "pago" : "pagos"}`} />
        <Cifra titulo="Desde el inicio" valor={soles(r.total)} />
      </dl>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <Panel titulo="Cobrado por mes"><Columnas etiqueta="Cobrado por mes" unidad="cobrado" eje="soles" datos={aMeses(r.months, soles)} /></Panel>
        <Panel titulo="Cómo pagan">{r.methods.length ? <ul>{r.methods.map((m) => <li key={m.method} className="flex justify-between gap-4 border-b border-borde px-5 py-3 last:border-0"><span>{METODOS[m.method] ?? m.method}<span className="block text-sm text-gris">{m.n} {m.n === 1 ? "pago" : "pagos"}</span></span><strong className="font-semibold tabular-nums">{soles(m.amount)}</strong></li>)}</ul> : <Vacio titulo="Sin pagos" texto="Aparecerán con el primer cobro confirmado." />}</Panel>
      </div>
      <div className="mt-6"><Panel titulo="Pagos recibidos">
        {r.payments.length === 0 ? <Vacio titulo="Todavía no hay pagos" texto="Los de Mercado Pago entran solos. Los de Yape, Plin o transferencia, cuando los confirmas en el Resumen." /> : (
          <div className="overflow-x-auto" role="region" aria-label="Pagos recibidos" tabIndex={0}><table className="w-full min-w-[40rem] text-[0.9375rem]">
            <thead className="border-b border-borde"><tr><th scope="col" className={th}>Fecha</th><th scope="col" className={th}>Empresa</th><th scope="col" className={th}>Plan</th><th scope="col" className={th}>Medio</th><th scope="col" className={`${th} text-right`}>Importe</th></tr></thead>
            <tbody>{r.payments.map((p) => <tr key={p.key} className="border-b border-borde last:border-0"><td className={`${td} whitespace-nowrap text-gris`}>{fechaCorta(p.at)}</td><td className={td}>{p.deleted ? <>{p.company} <span className="text-sm text-gris">(eliminada)</span></> : <Link href={`/admin/clientes/${p.org_id}`} className="font-medium hover:text-rojo">{p.company}</Link>}</td><td className={td}>{nombreDePlan(p.plan)}, {p.months} {p.months === 1 ? "mes" : "meses"}</td><td className={td}>{METODOS[p.method] ?? p.method}</td><td className={`${td} text-right font-medium tabular-nums`}>{dinero(p.amount, p.currency)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Panel></div>
    </>
  );
}
