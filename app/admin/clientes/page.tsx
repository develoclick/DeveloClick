import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel, Vacio } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { PLANES_ASIGNABLES } from "@/lib/catalogo";
import { fechaLarga } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { activarPlan } from "@/modulos/interno/acciones";

export const metadata: Metadata = { title: "Clientes" };

const ESTADOS: Record<string, string> = { trialing: "En prueba", active: "Activo", past_due: "Pago pendiente", canceled: "Cancelado", expired: "Vencido" };

export default async function Clientes() {
  const { supabase } = await exigirInterno();
  const [o, s, m] = await Promise.all([
    supabase.from("organizations").select("id, name, country, created_at").order("created_at", { ascending: false }).limit(500),
    supabase.from("subscriptions").select("org_id, plan_id, status, current_period_end").order("created_at", { ascending: false }).limit(1000),
    supabase.from("memberships").select("org_id, email").eq("role", "owner").limit(1000),
  ]);
  if (o.error || s.error || m.error) throw new Error("No se pudieron leer los clientes");
  const ahora = new Date().toISOString();
  const vigentes = s.data.filter((x) => x.status === "active" && new Date(x.current_period_end).toISOString() > ahora);
  const mrr = vigentes.reduce((t, x) => t + (PLANES_ASIGNABLES.find((p) => p.id === x.plan_id)?.usd ?? 0), 0);
  return (
    <>
      <Encabezado titulo="Clientes" descripcion={`${o.data.length} empresas, ${vigentes.length} suscripciones pagadas. MRR a precio de lista: US$ ${mrr}.`} />
      <Panel>
        {o.data.length === 0 ? <Vacio titulo="Todavía no hay empresas" texto="Aparecerán cuando alguien cree su cuenta." /> : o.data.map((e) => {
          const subs = s.data.filter((x) => x.org_id === e.id);
          return (
            <details key={e.id} className="border-b border-borde last:border-0">
              <summary className="grid cursor-pointer gap-x-6 gap-y-1 px-5 py-4 hover:bg-fondo md:grid-cols-[1.2fr_1.2fr_1.6fr]">
                <strong className="font-medium">{e.name}</strong><span className="text-gris">{m.data.find((x) => x.org_id === e.id)?.email}</span>
                <span>{subs[0] ? `${subs[0].plan_id} · ${ESTADOS[subs[0].status]} · ${fechaLarga(subs[0].current_period_end)}` : "Sin plan"}</span>
              </summary>
              <Formulario accion={activarPlan} className="border-t border-borde bg-fondo p-5">
                <input type="hidden" name="empresa" value={e.id} />
                <p className="text-sm text-gris">Actívalo solo después de recibir el pago. Queda en la actividad de la empresa.</p>
                <div className="grid gap-4 sm:grid-cols-4 sm:items-end">
                  <SelectorF id={`p-${e.id}`} name="plan" etiqueta="Plan" defaultValue="inventario">{PLANES_ASIGNABLES.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</SelectorF>
                  <SelectorF id={`s-${e.id}`} name="estado" etiqueta="Estado" defaultValue="active">{["active", "past_due", "canceled", "expired"].map((x) => <option key={x} value={x}>{ESTADOS[x]}</option>)}</SelectorF>
                  <CampoF id={`h-${e.id}`} name="hasta" type="date" etiqueta="Hasta" />
                  <Enviar>Guardar</Enviar>
                </div>
              </Formulario>
            </details>
          );
        })}
      </Panel>
    </>
  );
}
