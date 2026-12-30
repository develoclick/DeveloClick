import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AreaF, CampoF, Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { exigirEmpresa } from "@/lib/sesion";
import { SITE_EMAIL } from "@/lib/site";
import { cerrarCuenta } from "@/modulos/organizacion/acciones";

export const metadata: Metadata = { title: "Eliminar la cuenta" };

const DESCARGAS = [
  ["inventario", "Productos", "/dashboard/inventario/exportar?formato=xlsx"], ["inventario", "Movimientos", "/dashboard/inventario/exportar?que=movimientos&formato=xlsx"],
  ["inventario", "Compras", "/dashboard/compras/exportar?formato=xlsx"], ["cotizaciones", "Cotizaciones", "/dashboard/cotizaciones/exportar?formato=xlsx"],
  ["ventas", "Ventas", "/dashboard/ventas/exportar?formato=xlsx"], ["cuentas-por-cobrar", "Cuentas por cobrar", "/dashboard/cobranzas/exportar?formato=xlsx"],
] as const;

export default async function Eliminar() {
  const { supabase, empresa, rol, apps } = await exigirEmpresa();
  if (rol !== "owner") redirect("/dashboard/organizacion");
  const [equipo, cobro, emitidos] = await Promise.all([
    supabase.from("memberships").select("user_id", { count: "exact", head: true }).eq("org_id", empresa.id),
    supabase.from("subscriptions").select("id").eq("org_id", empresa.id).eq("provider", "mercadopago").in("status", ["active", "past_due"]).limit(1),
    supabase.from("electronic_documents").select("id").eq("org_id", empresa.id).eq("is_demo", false).limit(1),
  ]);
  if (equipo.error || cobro.error || emitidos.error) throw new Error("No se pudo leer la cuenta");
  const otros = (equipo.count ?? 1) - 1, descargas = DESCARGAS.filter(([app]) => apps.includes(app));
  return (
    <>
      <Encabezado titulo="Eliminar la cuenta" volver={{ href: "/dashboard/organizacion", texto: "Empresa" }} descripcion={`Antes de cerrar la cuenta de ${empresa.name}, revisa qué pasará con tus datos.`} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Panel titulo="Qué pasa al cerrarla">
            <ul className="list-disc space-y-2 p-5 pl-10">
              <li>Hoy mismo dejas de poder entrar{otros > 0 && `, tú y ${otros === 1 ? "la otra persona" : `las otras ${otros} personas`} de tu equipo`}.</li>
              <li>{cobro.data.length ? "Cancelamos tu cobro mensual de Mercado Pago. No habrá más cobros." : "No tienes cobros automáticos activos."} El tiempo pagado que quede no se usa mientras esté cerrada.</li>
              <li>Tus links de pago dejan de abrirse.</li>
              <li>Durante 30 días puedes reabrirla y encontrar todo como estaba.</li>
              <li>Después borramos los datos de forma definitiva. Solo conservamos el nombre, el RUC y los pagos que hiciste a DeveloClick.</li>
            </ul>
          </Panel>
          <Panel titulo="Descarga tu información">
            <div className="p-5">
              {descargas.length ? <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">{descargas.map(([, t, href]) => <li key={t}><a download href={href} className="text-rojo underline underline-offset-4">{t} en Excel</a></li>)}</ul>
                : <p className="text-gris">Tu plan no está activo. Escribe a <a href={`mailto:${SITE_EMAIL}`} className="text-rojo underline underline-offset-4">{SITE_EMAIL}</a> para pedir una copia antes de cerrar.</p>}
              {emitidos.data.length > 0 && <div className="mt-5"><Aviso tipo="info">Emitiste boletas o facturas. Descarga también sus PDF y XML desde Nubefact y pregunta a tu contador cuánto tiempo debes guardarlos. Cerrar DeveloClick no cierra tu cuenta de Nubefact ni anula comprobantes.</Aviso></div>}
            </div>
          </Panel>
        </div>
        <Panel titulo="Confirmar">
          <Formulario accion={cerrarCuenta} className="p-5" alIrse="Cuenta cerrada.">
            <CampoF name="nombre" etiqueta={`Escribe «${empresa.name}» para confirmar`} autoComplete="off" />
            <AreaF name="motivo" etiqueta="¿Por qué te vas?" opcional ayuda="Lo leemos todo y nos ayuda a mejorar." />
            <Enviar variante="peligro" enviando="Cerrando…">Cerrar mi cuenta</Enviar>
          </Formulario>
        </Panel>
      </div>
    </>
  );
}
