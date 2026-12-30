import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Columnas } from "@/componentes/interno/columnas";
import { Barras, Cifra, InsigniaEtapa } from "@/componentes/interno/piezas";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Enviar } from "@/componentes/ui/enviar";
import { nombreDePlan, PLANES_ASIGNABLES } from "@/lib/catalogo";
import { cantidad, dinero, fechaCorta, fechaHora, fechaLarga } from "@/lib/formato";
import { exigirInterno, ROLES } from "@/lib/sesion";
import { activarPlan, borrarEmpresa } from "@/modulos/interno/acciones";
import { aColumnas } from "@/modulos/interno/columnas";
import { AREAS, ESTADOS_SUSCRIPCION, haceCuanto, METODOS, type Cierre, type FichaEmpresa } from "@/modulos/interno/datos";

export const metadata: Metadata = { title: "Empresa" };

const deMaximo = (n: number, max: number | null) => (max === null ? cantidad(n) : `${cantidad(n)} de ${cantidad(max)}`);

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await exigirInterno();
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const [{ data, error }, cierre] = await Promise.all([supabase.rpc("admin_company", { p_org: id }), supabase.rpc("admin_closure", { p_org: id })]);
  if (error || cierre.error) throw new Error("No se pudo leer la empresa");
  if (!data) notFound();
  const e = data as FichaEmpresa, c = cierre.data as Cierre | null;
  return (
    <>
      <Encabezado titulo={e.name} volver={{ href: "/admin/clientes", texto: "Empresas" }} descripcion={<><InsigniaEtapa etapa={e.stage} /> {e.plan ? `${nombreDePlan(e.plan)}, hasta el ${fechaLarga(e.ends!)}` : "Nunca tuvo un plan"}</>}>
        <BotonEnlace variante="secundario" href={`/admin/operaciones?empresa=${e.id}`}>Ver sus operaciones</BotonEnlace>
      </Encabezado>
      {c && (
        <div className="mb-6"><Panel titulo="Cuenta cerrada">
          <div className="grid gap-6 p-5 lg:grid-cols-2">
            <dl className="grid grid-cols-[8rem_1fr] content-start gap-y-2 text-[0.9375rem]">{[["Cerrada", fechaHora(c.closed_at)], ["Por", c.by ?? "Sin registrar"], ["Motivo", c.reason ?? "No lo dijo"], ["Se puede borrar", c.ready ? "Ya" : `Desde el ${fechaLarga(c.delete_after)}`]].map(([t, v]) => <div key={t} className="contents"><dt className="text-gris">{t}</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
            {!c.ready ? <p className="text-gris">Mientras tanto la persona dueña puede reabrirla. Es buen momento para escribirle y preguntar qué faltó.</p>
              : c.waiting > 0 ? <p className="text-gris">{c.waiting === 1 ? "Hay un comprobante esperando" : `Hay ${c.waiting} comprobantes esperando`} respuesta de SUNAT. Podrás borrarla cuando terminen.</p>
              : <Formulario accion={borrarEmpresa} alIrse="Empresa eliminada.">
                <input type="hidden" name="empresa" value={e.id} />
                <p className="text-gris">Borra ventas, clientes, comprobantes y todo lo demás, junto con el acceso de sus dueños. No se puede deshacer. Se conservan el nombre, el RUC y los pagos que te hizo.</p>
                <CampoF name="nombre" etiqueta={`Escribe «${e.name}» para confirmar`} autoComplete="off" />
                <Enviar variante="peligro" enviando="Borrando…">Borrar para siempre</Enviar>
              </Formulario>}
          </div>
        </Panel></div>
      )}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra titulo="Trabajadores" valor={deMaximo(e.members.length, c ? null : e.max_users)} nota={e.invites ? `${e.invites} ${e.invites === 1 ? "invitación" : "invitaciones"} sin aceptar` : undefined} />
        <Cifra titulo="Productos" valor={deMaximo(e.products, c ? null : e.max_products)} />
        <Cifra titulo="Operaciones en total" valor={e.ops} nota={`Cliente desde el ${fechaCorta(e.created_at)}`} />
        <Cifra titulo="Último uso" valor={haceCuanto(e.last_use)} />
      </dl>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <Panel titulo="Operaciones por día, últimos 30 días"><Columnas etiqueta="Operaciones por día" unidad="operaciones" datos={aColumnas(e.daily)} /></Panel>
        <Panel titulo="Qué usa">{e.areas.length ? <Barras filas={e.areas.map((a) => ({ id: a.area, texto: AREAS[a.area], valor: a.ops, nota: haceCuanto(a.last_use) }))} /> : <Vacio titulo="Sin uso todavía" texto="No ha registrado ninguna operación." />}</Panel>
      </div>
      <div className="mt-6"><Panel titulo="Trabajadores">
        <div className="overflow-x-auto" role="region" aria-label="Trabajadores" tabIndex={0}><table className="w-full text-[0.9375rem]">
          <thead className="border-b border-borde"><tr><th scope="col" className={th}>Correo</th><th scope="col" className={th}>Rol</th><th scope="col" className={th}>Desde</th><th scope="col" className={`${th} text-right`}>Operaciones, 30 días</th><th scope="col" className={th}>Último uso</th></tr></thead>
          <tbody>{e.members.map((m) => <tr key={m.email} className="border-b border-borde last:border-0"><th scope="row" className={`${td} text-left font-medium`}>{m.email}</th><td className={td}>{ROLES[m.role]}</td><td className={`${td} whitespace-nowrap text-gris`}>{fechaCorta(m.since)}</td><td className={`${td} text-right tabular-nums`}>{cantidad(m.ops)}</td><td className={`${td} whitespace-nowrap`}>{haceCuanto(m.last_use)}</td></tr>)}</tbody>
        </table></div>
      </Panel></div>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel titulo="Cambiar el plan">
          <Formulario accion={activarPlan} className="p-5">
            <input type="hidden" name="empresa" value={e.id} />
            <p className="text-sm text-gris">Actívalo solo después de recibir el pago. Queda en la actividad de la empresa.</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <SelectorF name="plan" etiqueta="Plan" defaultValue={PLANES_ASIGNABLES.some((p) => p.id === e.plan) ? e.plan! : "business"}>{PLANES_ASIGNABLES.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</SelectorF>
              <SelectorF name="estado" etiqueta="Estado" defaultValue="active">{["active", "past_due", "canceled", "expired"].map((x) => <option key={x} value={x}>{ESTADOS_SUSCRIPCION[x]}</option>)}</SelectorF>
              <CampoF name="hasta" type="date" etiqueta="Hasta" />
            </div>
            <Enviar>Guardar</Enviar>
          </Formulario>
          <h3 className="border-t border-borde px-5 pt-4 text-sm font-medium text-gris">Historial de planes</h3>
          <ul>{e.subscriptions.map((s) => <li key={s.id} className="border-b border-borde px-5 py-3 last:border-0">{nombreDePlan(s.plan)} · {ESTADOS_SUSCRIPCION[s.status]}<span className="block text-sm text-gris">Desde el {fechaCorta(s.created_at)} hasta el {fechaCorta(s.ends)}</span></li>)}</ul>
        </Panel>
        <div className="space-y-6">
          <Panel titulo="Lo que pagó a DeveloClick">{e.payments.length ? <ul>{e.payments.map((p) => <li key={p.key} className="flex justify-between gap-4 border-b border-borde px-5 py-3 last:border-0"><span>{nombreDePlan(p.plan)}, {p.months} {p.months === 1 ? "mes" : "meses"}<span className="block text-sm text-gris">{METODOS[p.method] ?? p.method}, {fechaCorta(p.at)}</span></span><strong className="font-semibold tabular-nums">{dinero(p.amount, p.currency)}</strong></li>)}</ul> : <Vacio titulo="Sin pagos" texto="Todavía no pagó ningún plan." />}</Panel>
          <Panel titulo="Contacto"><dl className="grid grid-cols-[7rem_1fr] gap-y-2 p-5 text-[0.9375rem]">{[["Correo", e.members.find((m) => m.role === "owner")?.email], ["Teléfono", e.phone], ["Id. fiscal", e.tax_id], ["País", e.country]].map(([t, v]) => <div key={t} className="contents"><dt className="text-gris">{t}</dt><dd className="break-words">{v ?? "Sin registrar"}</dd></div>)}</dl></Panel>
        </div>
      </div>
    </>
  );
}
