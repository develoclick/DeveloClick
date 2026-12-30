import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Encabezado, Panel, td, th } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import guia from "@/lib/guia-nubefact.json";
import { exigirApp } from "@/lib/sesion";
import { FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";

export const metadata: Metadata = { title: "Cómo configurar boletas y facturas" };

const cifras: Record<string, string> = { mes: String(guia.nubefact.mes), anio: String(guia.nubefact.anio), documentos: String(guia.nubefact.documentos) };
/** El texto se comparte con el manual: **negrita** y {cifras}. */
const T = ({ x }: { x: string }) => x.replace(/\{(\w+)\}/g, (_, k) => cifras[k]).split("**").map((t, i) => (i % 2 ? <strong key={i} className="font-semibold">{t}</strong> : t));
const enlace = "text-rojo underline underline-offset-4";

function Tabla({ titulo, cab, filas }: { titulo: string; cab?: string[]; filas: string[][] }) {
  return (
    <div className="overflow-x-auto" role="region" aria-label={titulo} tabIndex={0}>
      <table className="w-full text-[0.9375rem]">
        {cab && <thead className="border-b border-borde"><tr>{cab.map((c) => <th key={c} scope="col" className={th}>{c}</th>)}</tr></thead>}
        <tbody>{filas.map(([a, ...resto]) => (
          <tr key={a} className="border-b border-borde last:border-0">
            <th scope="row" className={`${td} text-left font-medium`}>{a}</th>
            {resto.map((r, i) => <td key={i} className={`${td} [overflow-wrap:anywhere]`}><T x={r} /></td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export default async function GuiaFacturacion() {
  const { empresa, puedeGestionar } = await exigirApp("ventas");
  if (!FACTURACION_ACTIVA || empresa.country !== "PE") redirect("/dashboard/ventas");
  const indice = [["cuentas", "DEMO y real: qué cambia"], ["pagos", "Cuánto se paga a Nubefact"], ...guia.partes.map((p) => [p.id, p.titulo]), ["problemas", "Si algo no sale"]];
  return (
    <div className="max-w-3xl space-y-6">
      <Encabezado titulo="Cómo configurar boletas y facturas" volver={puedeGestionar ? { href: "/dashboard/ventas/facturacion", texto: "Facturación electrónica" } : { href: "/dashboard/ventas/comprobantes", texto: "Comprobantes" }} descripcion="Primero pruebas gratis con una cuenta DEMO. Cuando todo salga bien, contratas Nubefact y pasas a la cuenta real.">
        {puedeGestionar && <BotonEnlace href="/dashboard/ventas/facturacion">Ir a la configuración</BotonEnlace>}
      </Encabezado>
      <Panel titulo="En esta guía"><ul className="grid gap-x-6 px-5 py-3 sm:grid-cols-2">{indice.map(([id, t]) => <li key={id}><a href={`#${id}`} className={`flex min-h-11 items-center ${enlace}`}>{t}</a></li>)}</ul></Panel>
      <Panel titulo="Ten a la mano"><ul className="list-disc space-y-1.5 py-4 pr-5 pl-10">{guia.antes.map((x) => <li key={x}>{x}</li>)}</ul></Panel>
      <div id="cuentas" className="scroll-mt-24"><Panel titulo="DEMO y real: qué cambia"><Tabla titulo="DEMO y real: qué cambia" cab={["", "Cuenta DEMO", "Cuenta real"]} filas={guia.comparacion} /></Panel></div>
      <div id="pagos" className="scroll-mt-24">
        <Panel titulo="Cuánto se paga a Nubefact">
          <Tabla titulo="Cuánto se paga a Nubefact" filas={guia.pagos} />
          <ul className="list-disc space-y-1.5 border-t border-borde py-4 pr-5 pl-10">{guia.contrato.map((x) => <li key={x}><T x={x} /></li>)}</ul>
          <p className="border-t border-borde px-5 py-4 text-sm text-gris">Según la web y la ayuda de Nubefact, revisadas el {guia.revisado}. Pueden cambiar: confirma en <a href={guia.nubefact.url} target="_blank" rel="noopener" className={enlace}>nubefact.com/precios</a> antes de pagar.</p>
        </Panel>
      </div>
      {guia.partes.map((p) => (
        <div key={p.id} id={p.id} className="scroll-mt-24">
          <Panel titulo={p.titulo}>
            <p className="px-5 pt-4 text-gris">{p.intro}</p>
            {p.id === "real" && <p className="mx-5 mt-4 rounded-control border border-rojo/40 bg-rojo/5 p-4 text-[0.9375rem]">{guia.nunca}</p>}
            <ol className="space-y-3.5 p-5">{p.pasos.map((x, i) => (
              <li key={x} className="flex gap-3.5"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-navy text-sm font-semibold text-white tabular-nums">{i + 1}</span><span className="min-w-0 pt-0.5 [overflow-wrap:anywhere]"><T x={x} /></span></li>
            ))}</ol>
          </Panel>
        </div>
      ))}
      <div id="problemas" className="scroll-mt-24"><Panel titulo="Si algo no sale"><dl>{guia.problemas.map(([ves, porque, hacer]) => (
        <div key={ves} className="border-b border-borde px-5 py-3.5 last:border-0"><dt className="font-medium">{ves}</dt><dd className="mt-0.5 text-gris">{porque}.</dd><dd className="mt-0.5 [overflow-wrap:anywhere]">{hacer}.</dd></div>
      ))}</dl></Panel></div>
      <p className="text-sm text-gris">{guia.token}</p>
      <p className="text-sm text-gris">{guia.ayuda}</p>
    </div>
  );
}
