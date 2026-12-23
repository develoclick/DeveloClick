import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { APPS, PLANES, PLANES_ASIGNABLES } from "@/lib/catalogo";
import { cantidad, fechaLarga } from "@/lib/formato";
import { exigirEmpresa } from "@/lib/sesion";
import { SITE_EMAIL } from "@/lib/site";
import { contratar, darDeBaja } from "@/modulos/pagos/acciones";
import { PAGOS_ACTIVOS } from "@/modulos/pagos/mercadopago";

export const metadata: Metadata = { title: "Plan" };

type Sub = { id: string; plan_id: string; status: "trialing" | "active" | "past_due" | "canceled" | "expired"; current_period_end: string; provider: string | null };

function describir(s: Sub, vigente: boolean) {
  const f = fechaLarga(s.current_period_end);
  if (!vigente) return s.status === "trialing" ? `La prueba terminó el ${f}` : `Terminó el ${f}`;
  return { trialing: `Prueba gratis hasta el ${f}`, active: `Activo hasta el ${f}`, past_due: `Pago pendiente desde el ${f}`, canceled: `Cancelado; puedes usarlo hasta el ${f}`, expired: `Terminó el ${f}` }[s.status];
}

export default async function Suscripcion({ searchParams }: { searchParams: Promise<{ pago?: string }> }) {
  const { supabase, empresa, usuario, apps, maxUsuarios, maxProductos, puedeGestionar } = await exigirEmpresa();
  const vuelve = (await searchParams).pago === "recibido";
  const { data, error } = await supabase.from("subscriptions").select("id, plan_id, status, current_period_end, provider").eq("org_id", empresa.id).neq("status", "expired").order("created_at", { ascending: false });
  if (error) throw new Error("No se pudo leer el plan");
  const activo = apps.length > 0;
  const asunto = encodeURIComponent(`Contratar un plan para ${empresa.name}`);
  return (
    <>
      <Encabezado titulo="Plan" descripcion={activo ? `Hasta ${maxUsuarios} usuarios${apps.includes("inventario") ? ` y ${cantidad(maxProductos)} productos` : ""}.` : "No tienes un plan activo. Tus datos siguen guardados y vuelven al activar uno."} />
      {vuelve && <div className="mb-5"><Aviso tipo="info">Si terminaste el pago, tu plan se activa cuando Mercado Pago nos lo confirme. Suele tardar unos minutos: recarga esta página para verlo.</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel titulo="Tu suscripción">
          {data.length === 0 ? <p className="p-5 text-gris">Esta empresa todavía no tiene un plan.</p> : (
            <ul>{(data as Sub[]).map((s) => <li key={s.id} className="flex flex-wrap justify-between gap-3 border-b border-borde px-5 py-4 last:border-0"><span className="font-medium">{PLANES_ASIGNABLES.find((p) => p.id === s.plan_id)?.nombre ?? s.plan_id}</span><span className="text-gris">{describir(s, activo)}</span>
              {puedeGestionar && s.provider === "mercadopago" && (s.status === "active" || s.status === "past_due") && <Formulario accion={darDeBaja} className="w-full"><input type="hidden" name="id" value={s.id} /><Enviar variante="secundario" enviando="Cancelando…" confirmar="¿Cancelar la suscripción? No habrá más cobros y conservas el acceso hasta el fin del periodo pagado.">Cancelar suscripción</Enviar></Formulario>}</li>)}</ul>
          )}
        </Panel>
        <Panel titulo="Aplicaciones">
          <ul>{APPS.map((a) => <li key={a.slug} className="flex justify-between gap-4 border-b border-borde px-5 py-3.5 last:border-0"><span>{a.nombre}</span><span className={apps.includes(a.slug) ? "text-verde" : "text-gris"}>{apps.includes(a.slug) ? "Activa" : a.estado === "en-desarrollo" ? "En desarrollo" : "No incluida"}</span></li>)}</ul>
        </Panel>
      </div>
      <h2 className="titulo-3 mt-10">Contratar o cambiar de plan</h2>
      {PAGOS_ACTIVOS ? puedeGestionar ? (
        <Formulario accion={contratar} className="mt-4 max-w-xl rounded-panel border border-borde bg-white p-5">
          <SelectorF name="plan" etiqueta="Plan" defaultValue="business">{PLANES_ASIGNABLES.map((p) => <option key={p.id} value={p.id}>{p.nombre}, S/ {p.pen} al mes</option>)}</SelectorF>
          <CampoF name="correo" type="email" etiqueta="Correo de tu cuenta de Mercado Pago" autoComplete="email" defaultValue={usuario.email} ayuda="Tiene que ser el mismo con el que entras a Mercado Pago, o rechazará el pago." />
          <Enviar enviando="Abriendo Mercado Pago…">Pagar con Mercado Pago</Enviar>
          <p className="text-sm text-gris">Se cobra cada mes en soles hasta que canceles. Pagas en la página de Mercado Pago: nosotros no vemos tu tarjeta. Los días de prueba que queden terminan al pagar.</p>
        </Formulario>
      ) : <p className="mt-2 text-gris">Solo el dueño o un administrador puede contratar un plan.</p>
      : <p className="mt-2 max-w-[65ch] text-gris">Todavía no cobramos con tarjeta. Escríbenos a <a href={`mailto:${SITE_EMAIL}?subject=${asunto}`} className="text-rojo underline underline-offset-4">{SITE_EMAIL}</a>, coordinamos el pago y activamos tu plan.</p>}
      <div className="mt-5 grid overflow-hidden rounded-panel border border-borde bg-white md:grid-cols-3">
        {PLANES.map((p, i) => <div key={p.id} className={`p-5 ${i ? "border-t border-borde md:border-t-0 md:border-l" : ""}`}><h3 className="font-semibold">{p.nombre}</h3><p className="mt-1 text-xl font-semibold tabular-nums">US$ {p.usd} <span className="text-sm font-normal text-gris">o S/ {p.pen} al mes</span></p><p className="mt-2 text-sm text-gris">{p.usuarios} usuarios, {cantidad(p.productos)} productos</p></div>)}
      </div>
    </>
  );
}
