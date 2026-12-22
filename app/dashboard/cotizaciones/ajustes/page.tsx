import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AreaF, CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { exigirApp } from "@/lib/sesion";
import { guardarAjustes } from "@/modulos/cotizaciones/acciones";
import { leerAjustes, leerLogo } from "@/modulos/cotizaciones/datos";
import { SubirLogo } from "@/modulos/cotizaciones/subir-logo";

export const metadata: Metadata = { title: "Ajustes de cotizaciones" };

export default async function PaginaAjustes() {
  const { supabase, empresa, puedeGestionar } = await exigirApp("cotizaciones");
  if (!puedeGestionar) redirect("/dashboard/cotizaciones");
  const [a, logo] = await Promise.all([leerAjustes(supabase, empresa), leerLogo(supabase, empresa.id)]);
  return (
    <>
      <Encabezado titulo="Ajustes de cotizaciones" volver={{ href: "/dashboard/cotizaciones", texto: "Cotizaciones" }} descripcion="Son los valores con los que empieza cada cotización nueva. En cada una puedes cambiarlos." />
      <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel titulo="Valores iniciales">
          <Formulario accion={guardarAjustes} className="p-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <CampoF name="impuesto" etiqueta="Impuesto" maxLength={20} defaultValue={a.tax_name} />
              <CampoF name="tasa" etiqueta="Porcentaje" inputMode="decimal" defaultValue={a.tax_rate} ayuda="Confírmalo con tu contador. Escribe 0 si no aplica." />
              <SelectorF name="incluido" etiqueta="Tus precios" defaultValue={a.tax_included ? "si" : "no"}><option value="si">Ya incluyen el impuesto</option><option value="no">El impuesto se agrega</option></SelectorF>
              <CampoF name="dias" type="number" min={1} max={365} etiqueta="Días de validez" defaultValue={a.validity_days} />
              <CampoF name="prefijo" etiqueta="Prefijo del número" maxLength={8} defaultValue={a.prefix} ayuda="Por ejemplo, COT da COT-000001." />
              <CampoF name="inicio" type="number" min={1} etiqueta="Empezar desde el número" defaultValue={a.start_number} ayuda="Para continuar la numeración que ya usabas." />
            </div>
            <AreaF name="condiciones" etiqueta="Condiciones habituales" opcional maxLength={2000} defaultValue={a.terms ?? ""} placeholder="Forma de pago, plazo de entrega, cuenta bancaria…" />
            <Enviar>Guardar ajustes</Enviar>
          </Formulario>
        </Panel>
        <div className="space-y-6">
          <Panel titulo="Logo del PDF">{a.guardados ? <SubirLogo actual={logo} /> : <p className="p-5 text-gris">Guarda primero los valores iniciales y después sube tu logo.</p>}</Panel>
          <p className="text-sm text-gris">El nombre, la dirección y el teléfono salen de <Link href="/dashboard/organizacion" className="text-rojo underline underline-offset-4">Empresa</Link>.</p>
        </div>
      </div>
    </>
  );
}
