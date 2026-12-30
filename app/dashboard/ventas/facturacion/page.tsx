import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Enviar } from "@/componentes/ui/enviar";
import { exigirApp } from "@/lib/sesion";
import { guardarFacturacion } from "@/modulos/facturacion/acciones";
import { ajustesFactura, FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";

export const metadata: Metadata = { title: "Facturación electrónica" };

export default async function Facturacion() {
  const { supabase, empresa, puedeGestionar } = await exigirApp("ventas");
  if (!puedeGestionar || !FACTURACION_ACTIVA || empresa.country !== "PE") redirect("/dashboard/ventas");
  const a = await ajustesFactura(supabase, empresa.id);
  const s = (type: number, base: number) => a?.series.find((x) => x.type === type && x.base === base);
  const filas = [["f", "Facturas", s(1, 1), "FFF1"], ["b", "Boletas", s(2, 2), "BBB1"], ["fc", "Notas de crédito de facturas", s(3, 1), "FFF1"], ["bc", "Notas de crédito de boletas", s(3, 2), "BBB1"]] as const;
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Facturación electrónica" volver={{ href: "/dashboard/ventas/comprobantes", texto: "Comprobantes" }} descripcion="Los comprobantes salen a nombre de tu empresa, desde tu propia cuenta de Nubefact. Ese servicio lo contratas y pagas con ellos.">
        <BotonEnlace href="/dashboard/ventas/facturacion/guia" variante="secundario">Ver la guía paso a paso</BotonEnlace>
      </Encabezado>
      <Panel>
        <Formulario accion={guardarFacturacion} className="p-5 sm:p-7">
          <p className="text-sm text-gris">En Nubefact abre «API - Integración» y copia los dos datos. Los guardamos cifrados y no se vuelven a mostrar.</p>
          <CampoF name="ruta" etiqueta="RUTA" autoComplete="off" opcional={Boolean(a)} ayuda={a ? "Ya está guardada. Escríbela solo para cambiarla." : undefined} />
          <CampoF name="token" type="password" etiqueta="TOKEN" autoComplete="new-password" opcional={Boolean(a)} ayuda={a ? "Ya está guardado. Escríbelo solo para cambiarlo." : undefined} />
          <div className="grid gap-5 sm:grid-cols-2">
            <SelectorF name="cuenta" etiqueta="Esta cuenta de Nubefact es" defaultValue={a && !a.is_demo ? "real" : "prueba"} ayuda="Empieza con una de prueba. Los comprobantes de prueba se marcan como tales."><option value="prueba">De prueba (DEMO)</option><option value="real">Real, emite ante SUNAT</option></SelectorF>
            <SelectorF name="sinImpuesto" etiqueta="Cuando vendes sin IGV es porque estás" defaultValue={String(a?.zero_tax_code ?? 8)} ayuda="Confírmalo con tu contador."><option value="8">Exonerado</option><option value="9">Inafecto</option></SelectorF>
          </div>
          <fieldset className="space-y-4 border-t border-borde pt-5">
            <legend className="font-semibold">Series y numeración</legend>
            <p className="text-sm text-gris">Deben existir en tu cuenta de Nubefact. Si ya emitiste con una serie, escribe el número que sigue. Al pasar de la cuenta de prueba a la real, vuelve a 1.</p>
            {filas.map(([k, t, x, serie]) => <div key={k} className="grid gap-4 sm:grid-cols-2"><CampoF name={k} etiqueta={`${t}: serie`} maxLength={4} autoComplete="off" defaultValue={x?.series ?? serie} /><CampoF name={`${k}n`} type="number" min={1} etiqueta={`${t}: siguiente número`} defaultValue={x?.next_number ?? 1} /></div>)}
          </fieldset>
          <Enviar>Guardar configuración</Enviar>
        </Formulario>
      </Panel>
      <p className="mt-5 text-sm text-gris">Emite boletas y facturas en soles con IGV, exoneradas o inafectas, al contado o al crédito en una cuota. No cubre detracciones, percepciones, exportación, ISC, anticipos ni operaciones gratuitas: esas hazlas en el panel de Nubefact.</p>
    </div>
  );
}
