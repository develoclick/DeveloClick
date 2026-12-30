import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Encabezado, Paginas, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { clases } from "@/lib/clases";
import { dinero, fechaCorta } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { TIPOS } from "@/modulos/facturacion/comprobante";
import { FACTURACION_ACTIVA, listarDocumentos } from "@/modulos/facturacion/datos";
import { EstadoDocumentoEtiqueta, numeroDe } from "@/modulos/facturacion/panel";

export const metadata: Metadata = { title: "Comprobantes" };

export default async function Comprobantes({ searchParams }: { searchParams: Promise<{ ver?: string; pagina?: string }> }) {
  const { supabase, empresa, puedeGestionar } = await exigirApp("ventas");
  if (empresa.country !== "PE") redirect("/dashboard/ventas");
  const f = await searchParams, ver = f.ver === "pendientes" ? "pendientes" : "";
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const { documentos, total } = await listarDocumentos(supabase, empresa.id, ver, pagina);
  return (
    <>
      <Encabezado titulo="Comprobantes" descripcion="Facturas, boletas y notas emitidas desde DeveloClick. Cada mañana consultamos a SUNAT las que siguen sin respuesta. Las hechas en el panel de Nubefact no aparecen aquí.">
        {FACTURACION_ACTIVA && <BotonEnlace href="/dashboard/ventas/facturacion/guia" variante="secundario">Cómo configurar</BotonEnlace>}
        {puedeGestionar && FACTURACION_ACTIVA && <BotonEnlace href="/dashboard/ventas/facturacion" variante="secundario">Configuración</BotonEnlace>}
      </Encabezado>
      <Panel>
        <nav aria-label="Vistas" className="flex gap-1 border-b border-borde p-4">{[["", "Todos"], ["pendientes", "Por resolver"]].map(([v, t]) => <Link key={v} href={`/dashboard/ventas/comprobantes${v ? `?ver=${v}` : ""}`} aria-current={ver === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem]", ver === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}</nav>
        {documentos.length ? <div className="overflow-x-auto"><table className="w-full text-[0.9375rem]">
          <thead className="border-b border-borde"><tr><th scope="col" className={th}>Comprobante</th><th scope="col" className={th}>Estado</th><th scope="col" className={`${th} hidden md:table-cell`}>Fecha</th><th scope="col" className={`${th} text-right`}>Total</th></tr></thead>
          <tbody>{documentos.map((d) => <tr key={d.id} className="border-b border-borde last:border-0 hover:bg-fondo">
            <td className={td}><Link href={`/dashboard/ventas/${d.sale_id}`} className="font-medium whitespace-nowrap hover:text-rojo">{numeroDe(d)}</Link><span className="block text-sm text-gris">{TIPOS[d.type]}{d.is_demo && ", de prueba"}</span></td>
            <td className={td}><EstadoDocumentoEtiqueta d={d} /></td><td className={`${td} hidden whitespace-nowrap text-gris tabular-nums md:table-cell`}>{fechaCorta(d.issued_on)}</td><td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(d.total, d.currency)}</td>
          </tr>)}</tbody>
        </table></div> : <Vacio titulo={ver ? "Nada por resolver" : "Todavía no hay comprobantes"} texto={ver ? "Todos los comprobantes están aceptados o anulados." : "Abre una venta y emite su boleta o factura."} />}
        <Paginas pagina={pagina} hayMas={pagina * 50 < total} enlace={(p) => `/dashboard/ventas/comprobantes?${new URLSearchParams({ ...(ver && { ver }), pagina: String(p) })}`} />
      </Panel>
    </>
  );
}
