import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { APPS, nombreDePlan, PLANES, totalDe } from "@/lib/catalogo";
import { cantidad, dinero, fechaLarga } from "@/lib/formato";
import { exigirEmpresa } from "@/lib/sesion";
import { SITE_EMAIL } from "@/lib/site";
import { contratar, darDeBaja, informarPago } from "@/modulos/pagos/acciones";
import { PAGOS_ACTIVOS } from "@/modulos/pagos/mercadopago";
import { DATOS_DE_PAGO } from "@/modulos/pagos/manual";
import { MESES, METODOS_MANUALES, type Reporte } from "@/modulos/pagos/opciones";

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
  // Solo quien administra puede leer los pagos informados; al resto la base le devuelve vacío.
  const { data: informes, error: fallaInformes } = await supabase.from("payment_reports").select("id, plan_id, months, amount, method, reference, status, reason, covers_until, created_at").eq("org_id", empresa.id).order("created_at", { ascending: false }).limit(12);
  if (fallaInformes) throw new Error("No se pudieron leer los pagos");
  const pagos = informes as Reporte[], pendiente = pagos.find((p) => p.status === "pending");
  const activo = apps.length > 0;
  const asunto = encodeURIComponent(`Contratar un plan para ${empresa.name}`);
  return (
    <>
      <Encabezado titulo="Plan" descripcion={activo ? `Hasta ${maxUsuarios} usuarios${apps.includes("inventario") ? ` y ${cantidad(maxProductos)} productos` : ""}.` : "No tienes un plan activo. Tus datos siguen guardados y vuelven al activar uno."} />
      {vuelve && <div className="mb-5"><Aviso tipo="info">Si terminaste el pago, tu plan se activa cuando Mercado Pago nos lo confirme. Suele tardar unos minutos: recarga esta página para verlo.</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel titulo="Tu suscripción">
          {data.length === 0 ? <p className="p-5 text-gris">Esta empresa todavía no tiene un plan.</p> : (
            <ul>{(data as Sub[]).map((s) => <li key={s.id} className="flex flex-wrap justify-between gap-3 border-b border-borde px-5 py-4 last:border-0"><span className="font-medium">{nombreDePlan(s.plan_id)}</span><span className="text-gris">{describir(s, activo)}</span>
              {puedeGestionar && s.provider === "mercadopago" && (s.status === "active" || s.status === "past_due") && <Formulario accion={darDeBaja} dejarAviso className="w-full"><input type="hidden" name="id" value={s.id} /><Enviar variante="secundario" enviando="Cancelando…" confirmar="¿Cancelar la suscripción? No habrá más cobros y conservas el acceso hasta el fin del periodo pagado.">Cancelar suscripción</Enviar></Formulario>}</li>)}</ul>
          )}
        </Panel>
        <Panel titulo="Aplicaciones">
          <ul>{APPS.map((a) => <li key={a.slug} className="flex justify-between gap-4 border-b border-borde px-5 py-3.5 last:border-0"><span>{a.nombre}</span><span className={apps.includes(a.slug) ? "text-verde" : "text-gris"}>{apps.includes(a.slug) ? "Activa" : a.estado === "en-desarrollo" ? "En desarrollo" : "No incluida"}</span></li>)}</ul>
        </Panel>
      </div>
      <h2 className="titulo-3 mt-10">Contratar o cambiar de plan</h2>
      {!puedeGestionar ? <p className="mt-2 text-gris">Solo el dueño o un administrador puede contratar un plan.</p> : <>{PAGOS_ACTIVOS && (
        <Formulario accion={contratar} className="mt-4 max-w-xl rounded-panel border border-borde bg-white p-5">
          <SelectorF name="plan" etiqueta="Plan" defaultValue="business">{PLANES.map((p) => <option key={p.id} value={p.id}>{p.nombre}, S/ {p.pen} al mes</option>)}</SelectorF>
          <CampoF name="correo" type="email" etiqueta="Correo de tu cuenta de Mercado Pago" autoComplete="email" defaultValue={usuario.email} ayuda="Tiene que ser el mismo con el que entras a Mercado Pago, o rechazará el pago." />
          <Enviar enviando="Abriendo Mercado Pago…">Pagar con Mercado Pago</Enviar>
          <p className="text-sm text-gris">Se cobra cada mes en soles hasta que canceles. Pagas en la página de Mercado Pago: nosotros no vemos tu tarjeta. Los días de prueba que queden terminan al pagar.{DATOS_DE_PAGO.length > 0 && " Para pagar el año completo, usa Yape o transferencia."}</p>
        </Formulario>
      )}
      {DATOS_DE_PAGO.length > 0 && (
        <section aria-labelledby="t-manual" className="mt-4 max-w-3xl rounded-panel border border-borde bg-white p-5">
          <h3 id="t-manual" className="font-semibold">Yape o transferencia</h3>
          {pendiente ? <p className="mt-2 text-gris">Estamos revisando tu pago de {dinero(pendiente.amount, "PEN")}, operación {pendiente.reference}. Te avisamos por correo al confirmarlo.</p> : <>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-[0.9375rem]"><li>Paga el importe del plan y los meses que elijas a:<ul className="my-1.5 space-y-1 font-medium">{DATOS_DE_PAGO.map((d) => <li key={d}>{d}</li>)}</ul></li><li>Escribe aquí el número de operación.</li><li>Confirmamos el pago y activamos tu plan.</li></ol>
            <Formulario accion={informarPago} dejarAviso className="mt-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectorF name="compra" etiqueta="Qué pagaste" defaultValue="business:1">{PLANES.map((p) => <optgroup key={p.id} label={p.nombre}>{MESES.map((m) => <option key={m} value={`${p.id}:${m}`}>{`${p.nombre}, ${m === "1" ? "1 mes" : m === "12" ? "1 año" : `${m} meses`}: ${dinero(totalDe(p, Number(m)), "PEN")}`}</option>)}</optgroup>)}</SelectorF>
                <SelectorF name="metodo" etiqueta="Cómo pagaste" defaultValue="yape">{Object.entries(METODOS_MANUALES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</SelectorF>
                <CampoF name="operacion" etiqueta="Número de operación" autoComplete="off" />
              </div>
              <Enviar enviando="Enviando…" variante={PAGOS_ACTIVOS ? "secundario" : undefined}>Ya pagué</Enviar>
              <p className="text-sm text-gris">No se renueva solo. Si pagas antes de que termine tu prueba o tu plan, los días que quedan se suman. Si subes de Básico a Negocio, lo que no usaste se convierte en días de Negocio.</p>
            </Formulario>
          </>}
        </section>
      )}
      {!PAGOS_ACTIVOS && !DATOS_DE_PAGO.length && <p className="mt-2 max-w-[65ch] text-gris">Todavía no cobramos con tarjeta. Escríbenos a <a href={`mailto:${SITE_EMAIL}?subject=${asunto}`} className="text-rojo underline underline-offset-4">{SITE_EMAIL}</a>, coordinamos el pago y activamos tu plan.</p>}</>}
      {puedeGestionar && PAGOS_ACTIVOS && !DATOS_DE_PAGO.length && <p className="mt-4 max-w-[65ch] text-gris">¿Prefieres pagar el año? Pagas 10 meses y usas 12, por transferencia. Escríbenos a <a href={`mailto:${SITE_EMAIL}?subject=${encodeURIComponent(`Pago anual para ${empresa.name}`)}`} className="text-rojo underline underline-offset-4">{SITE_EMAIL}</a> y lo coordinamos.</p>}
      {pagos.length > 0 && <div className="mt-6 max-w-3xl"><Panel titulo="Pagos informados"><ul>{pagos.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-borde px-5 py-3.5 last:border-0"><span>{fechaLarga(p.created_at)}, {dinero(p.amount, "PEN")} por {METODOS_MANUALES[p.method]}</span><span className="text-gris">{p.status === "pending" ? "En revisión" : p.status === "approved" ? `Confirmado, hasta el ${fechaLarga(p.covers_until!)}` : `No confirmado: ${p.reason}`}</span></li>)}</ul></Panel></div>}
      <div className="mt-5 grid overflow-hidden rounded-panel border border-borde bg-white md:grid-cols-2">
        {PLANES.map((p, i) => <div key={p.id} className={`p-5 ${i ? "border-t border-borde md:border-t-0 md:border-l" : ""}`}><h3 className="font-semibold">{p.nombre}</h3><p className="mt-1 text-xl font-semibold tabular-nums">S/ {p.pen} <span className="text-sm font-normal text-gris">al mes, o {dinero(totalDe(p, 12), "PEN")} al año</span></p><p className="mt-2 text-sm text-gris">Todas las aplicaciones, {p.usuarios} usuarios y {cantidad(p.productos)} productos</p></div>)}
      </div>
    </>
  );
}
