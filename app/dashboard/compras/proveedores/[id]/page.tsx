import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Paginas, Panel } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { cantidad, dinero } from "@/lib/formato";
import { archivarProveedor, guardarProveedor } from "@/modulos/compras/acciones";
import { CamposProveedor } from "@/modulos/compras/campos-proveedor";
import { exigirCompras, leerProveedor, listarCompras, resumenCompras } from "@/modulos/compras/datos";
import { TablaCompras } from "@/modulos/compras/tabla";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Proveedor" };
const TANDA = 20;

export default async function PaginaProveedor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pagina?: string }> }) {
  const { supabase, empresa, puedeEscribir } = await exigirCompras();
  const { id } = await params;
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt((await searchParams).pagina ?? "1", 10) || 1));
  const p = await leerProveedor(supabase, empresa.id, id);
  if (!p) notFound();
  const [{ compras, total }, r] = await Promise.all([listarCompras(supabase, empresa.id, { proveedor: id }, pagina, TANDA), resumenCompras(supabase, empresa.id, id)]);
  return (
    <>
      <Encabezado titulo={p.name} volver={{ href: "/dashboard/compras/proveedores", texto: "Proveedores" }} descripcion={[p.tax_id, p.contact, p.phone, p.email].filter(Boolean).join(" · ")}>
        {puedeEscribir && !p.archived_at && <BotonEnlace href={`/dashboard/compras/nueva?proveedor=${id}`}>Registrar compra</BotonEnlace>}
      </Encabezado>
      {p.archived_at && <div className="mb-5"><Aviso tipo="info">Este proveedor está archivado: no aparece al registrar compras.</Aviso></div>}
      <dl className="mb-6 grid grid-cols-3 rounded-panel border border-borde bg-white">
        {[["Compras", cantidad(r.purchases), false], ["Le debes", dinero(r.pending, empresa.currency), false], ["Ya venció", dinero(r.overdue, empresa.currency), r.overdue > 0]].map(([t, v, rojo]) => <div key={String(t)} className="px-5 py-3.5"><dt className="text-sm text-gris">{t}</dt><dd className={`mt-0.5 text-lg font-semibold tabular-nums ${rojo ? "text-rojo" : ""}`}>{v}</dd></div>)}
      </dl>
      <Panel titulo="Compras">
        {compras.length ? <TablaCompras compras={compras} sinProveedor /> : <p className="p-5 text-gris">Todavía no le compraste nada.</p>}
        <Paginas pagina={pagina} hayMas={pagina * TANDA < total} enlace={(n) => `/dashboard/compras/proveedores/${id}?pagina=${n}`} />
      </Panel>
      {p.notes && <div className="mt-6"><Panel titulo="Notas internas"><p className="px-5 py-4 whitespace-pre-line">{p.notes}</p></Panel></div>}
      {puedeEscribir && (
        <details className="mt-6 rounded-panel border border-borde bg-white">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Editar datos</summary>
          <Formulario accion={guardarProveedor} className="max-w-3xl px-5 pb-6"><input type="hidden" name="id" value={id} /><CamposProveedor p={p} fiscal={PAISES.find((x) => x.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} /><Enviar>Guardar cambios</Enviar></Formulario>
          <Formulario accion={archivarProveedor} className="border-t border-borde px-5 py-5"><input type="hidden" name="id" value={id} /><Enviar variante="secundario" name="archivar" value={p.archived_at ? "no" : "si"}>{p.archived_at ? "Reactivar proveedor" : "Archivar proveedor"}</Enviar></Formulario>
        </details>
      )}
    </>
  );
}
