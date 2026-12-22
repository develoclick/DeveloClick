import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { exigirApp } from "@/lib/sesion";
import { archivarCliente, guardarCliente } from "@/modulos/cotizaciones/acciones";
import { CamposCliente } from "@/modulos/cotizaciones/campos-cliente";
import { leerCliente, listarCotizaciones } from "@/modulos/cotizaciones/datos";
import { TablaCotizaciones } from "@/modulos/cotizaciones/tabla";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Cliente" };

export default async function PaginaCliente({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa, puedeEscribir } = await exigirApp("cotizaciones");
  const { id } = await params;
  const c = await leerCliente(supabase, empresa.id, id);
  if (!c) notFound();
  const { cotizaciones, total } = await listarCotizaciones(supabase, empresa.id, { cliente: id }, 1, 20);
  const oculto = <input type="hidden" name="id" value={id} />;
  return (
    <>
      <Encabezado titulo={c.name} volver={{ href: "/dashboard/clientes", texto: "Clientes" }} descripcion={[c.tax_id, c.contact, c.phone, c.email, c.address].filter(Boolean).join(" · ")}>
        {puedeEscribir && !c.archived_at && <BotonEnlace href={`/dashboard/cotizaciones/nueva?cliente=${id}`}>Cotizarle</BotonEnlace>}
      </Encabezado>
      {c.archived_at && <div className="mb-5"><Aviso tipo="info">Este cliente está archivado: no aparece al cotizar.</Aviso></div>}
      <Panel titulo="Cotizaciones" accion={total > 20 && <Link href={`/dashboard/cotizaciones?q=${encodeURIComponent(c.name)}`} className="text-sm text-rojo underline underline-offset-4">Ver las {total}</Link>}>
        {cotizaciones.length ? <TablaCotizaciones cotizaciones={cotizaciones} sinCliente /> : <p className="px-5 py-6 text-gris">Todavía no le has cotizado.</p>}
      </Panel>
      {puedeEscribir && (
        <details className="mt-6 rounded-panel border border-borde bg-white">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Editar datos del cliente</summary>
          <Formulario accion={guardarCliente} className="max-w-3xl px-5 pb-6">{oculto}<CamposCliente c={c} fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} /><Enviar>Guardar cambios</Enviar></Formulario>
          <Formulario accion={archivarCliente} className="border-t border-borde px-5 py-5">{oculto}<Enviar variante="secundario" name="archivar" value={c.archived_at ? "no" : "si"}>{c.archived_at ? "Reactivar cliente" : "Archivar cliente"}</Enviar></Formulario>
        </details>
      )}
    </>
  );
}
