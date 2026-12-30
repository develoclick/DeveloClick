import type { Metadata } from "next";
import Link from "next/link";
import { Columnas } from "@/componentes/interno/columnas";
import { Barras, Cifra, Filtros, InsigniaEtapa } from "@/componentes/interno/piezas";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel, Vacio } from "@/componentes/panel/piezas";
import { Enviar } from "@/componentes/ui/enviar";
import { META_MRR, nombreDePlan, PLANES } from "@/lib/catalogo";
import { cantidad, dinero, fechaHora, fechaLarga } from "@/lib/formato";
import { exigirInterno } from "@/lib/sesion";
import { revisarPago } from "@/modulos/interno/acciones";
import { aColumnas } from "@/modulos/interno/columnas";
import { AREAS, ETAPAS, haceCuanto, type Etapa, type Tablero } from "@/modulos/interno/datos";
import { METODOS_MANUALES } from "@/modulos/pagos/opciones";

export const metadata: Metadata = { title: "Resumen" };

type Resumen = {
  mrr: number; paying: number; trials: number; signups_30d: number; active_7d: number;
  ending: { id: string; name: string; ends: string; last_use: string | null; email: string }[];
  closures: { id: string; name: string; closed_at: string }[];
  reports: { id: string; company: string; plan: string; months: number; amount: number; method: keyof typeof METODOS_MANUALES; reference: string; email: string; created_at: string }[];
};

const PERIODOS = [7, 30, 90];
const PLAZO_BORRADO = 30 * 86_400_000;
const LEADS = { nuevo: "Nuevo", contactado: "Contactado", demo: "Demo", propuesta: "Propuesta", ganado: "Ganado", perdido: "Perdido" };

export default async function Interno({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { supabase } = await exigirInterno();
  const pedido = Number((await searchParams).dias), dias = PERIODOS.includes(pedido) ? pedido : 30;
  const [general, uso] = await Promise.all([supabase.rpc("admin_overview"), supabase.rpc("admin_dashboard", { p_days: dias })]);
  if (general.error || uso.error) throw new Error("No se pudo leer el resumen");
  const t = uso.data as Tablero;
  // eslint-disable-next-line react-hooks/purity -- componente de servidor: se evalúa una vez por petición
  const ahora = Date.now();
  const r = general.data as Resumen, mrr = Number(r.mrr);
  // Sin clientes todavía se estima con Negocio; después, con lo que pagan de verdad.
  const medio = r.paying ? mrr / r.paying : PLANES[1].usd;
  const faltan = Math.max(0, Math.ceil((META_MRR - mrr) / medio));
  const cifras = [["Pagan", r.paying], ["En prueba", r.trials], ["Empresas", t.companies], ["Personas con acceso", t.users]] as const;
  const embudo = [["Crearon su empresa", t.funnel.created], ["Cargaron productos", t.funnel.loaded], ["Vendieron o cotizaron", t.funnel.sold], ["Pagaron un plan", t.funnel.paid]] as const;
  return (
    <>
      <Encabezado titulo="Resumen" descripcion="Todo DeveloClick en una página: ingresos, empresas, uso y lo que necesita tu atención." />
      <Panel>
        <div className="p-5">
          <p className="text-3xl font-semibold tabular-nums">US$ {cantidad(mrr)} <span className="text-base font-normal text-gris">de US$ {cantidad(META_MRR)} al mes</span></p>
          <p className="mt-1 text-sm text-gris">Ingreso mensual a precio de lista, sin descontar impuestos ni comisiones. Un pago anual cuenta como 10 de 12 meses.</p>
          <div role="progressbar" aria-label="Avance hacia la meta mensual" aria-valuenow={Math.min(mrr, META_MRR)} aria-valuemin={0} aria-valuemax={META_MRR} className="mt-4 h-2 overflow-hidden rounded-full bg-borde"><div className="h-full bg-rojo" style={{ width: `${Math.min(100, (mrr / META_MRR) * 100)}%` }} /></div>
          <p className="mt-3 text-gris">{faltan ? `Faltan unos ${cantidad(faltan)} clientes de US$ ${cantidad(Math.round(medio))} al mes${r.paying ? ", tu promedio actual" : ", el precio de Negocio"}.` : "Meta alcanzada."}</p>
        </div>
        <dl className="grid grid-cols-2 border-t border-borde sm:grid-cols-4">{cifras.map(([t, v], i) => <div key={t} className={`border-borde px-5 py-4 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}><dt className="text-sm text-gris">{t}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{cantidad(v)}</dd></div>)}</dl>
      </Panel>
      <h2 className="titulo-3 mt-10 mb-4">Necesita tu atención</h2>
      <div className="grid items-start gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        <Panel titulo="Pagos por confirmar">
          {r.reports.length === 0 ? <Vacio titulo="Nada por confirmar" texto="Aquí llegan los pagos por Yape, Plin o transferencia." /> : r.reports.map((p) => (
            <article key={p.id} aria-label={`Pago de ${p.company}`} className="border-b border-borde p-5 last:border-0">
              <h3 className="font-semibold">{p.company}</h3>
              <p className="mt-1"><strong className="tabular-nums">{dinero(p.amount, "PEN")}</strong> por {METODOS_MANUALES[p.method]}, operación <strong>{p.reference}</strong></p>
              <p className="mt-1 text-sm text-gris">{p.plan}, {p.months} {p.months === 1 ? "mes" : "meses"}. {p.email}, {fechaHora(p.created_at)}</p>
              <Formulario accion={revisarPago} className="mt-4">
                <input type="hidden" name="id" value={p.id} /><input type="hidden" name="decision" value="aprobar" />
                <Enviar confirmar={`¿Ya viste ${dinero(p.amount, "PEN")} en tu cuenta? El plan se activa al confirmar.`}>Confirmar pago</Enviar>
              </Formulario>
              {/* Formulario aparte: con Enter en el motivo nunca se confirma un pago. */}
              <details className="mt-3"><summary className="cursor-pointer py-1 text-sm text-gris">No lo encuentro</summary>
                <Formulario accion={revisarPago} className="mt-3">
                  <input type="hidden" name="id" value={p.id} /><input type="hidden" name="decision" value="rechazar" />
                  <CampoF id={`m-${p.id}`} name="motivo" etiqueta="Motivo, lo verá el cliente" /><Enviar variante="secundario">Rechazar</Enviar>
                </Formulario>
              </details>
            </article>
          ))}
        </Panel>
        <Panel titulo="Pruebas que terminan en 7 días">
          {r.ending.length === 0 ? <Vacio titulo="Ninguna esta semana" texto="Llama a estas empresas antes de que termine su prueba." /> : (
            <ul>{r.ending.map((e) => <li key={e.id} className="border-b border-borde px-5 py-4 last:border-0"><p className="font-medium">{e.name}</p><p className="text-sm text-gris">{e.email}. Termina el {fechaLarga(e.ends)}. {e.last_use ? `Último uso: ${fechaLarga(e.last_use)}.` : "Nunca registró nada."}</p></li>)}</ul>
          )}
        </Panel>
        <Panel titulo="Sin uso en 7 días">
          {t.idle.length === 0 ? <Vacio titulo="Ninguna" texto="Todas las empresas con plan vigente lo usaron esta semana." /> : (
            <ul>{t.idle.map((e) => <li key={e.id} className="border-b border-borde px-5 py-4 last:border-0"><Link href={`/admin/clientes/${e.id}`} className="font-medium hover:text-rojo">{e.name}</Link><span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gris"><InsigniaEtapa etapa={e.stage} />{e.last_use ? `Último uso ${haceCuanto(e.last_use)}` : "Nunca lo usó"}</span></li>)}</ul>
          )}
        </Panel>
      </div>

      {r.closures.length > 0 && (
        <div className="mt-6"><Panel titulo="Cuentas cerradas">
          <ul>{r.closures.map((e) => {
            const desde = Date.parse(e.closed_at) + PLAZO_BORRADO;
            return <li key={e.id} className="border-b border-borde px-5 py-4 last:border-0"><Link href={`/admin/clientes/${e.id}`} className="font-medium hover:text-rojo">{e.name}</Link><span className="block text-sm text-gris">Se cerró el {fechaLarga(e.closed_at)}. {desde <= ahora ? "Ya pasaron 30 días: borra sus datos." : `Se borra desde el ${fechaLarga(new Date(desde).toISOString())}.`}</span></li>;
          })}</ul>
        </Panel></div>
      )}

      <h2 className="titulo-3 mt-10 mb-4">Uso del sistema</h2>
      <Filtros etiqueta="Período" opciones={PERIODOS.map((d) => ({ href: `/admin?dias=${d}`, texto: `Últimos ${d} días`, activo: d === dias }))} />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra titulo="Operaciones" valor={t.ops} antes={t.ops_prev} />
        <Cifra titulo="Empresas con uso" valor={t.active} antes={t.active_prev} />
        <Cifra titulo="Personas con uso" valor={t.active_users} antes={t.active_users_prev} />
        <Cifra titulo="Empresas nuevas" valor={t.signups} antes={t.signups_prev} />
      </dl>
      <p className="mt-2 text-sm text-gris">«Antes» son los {dias} días anteriores.</p>
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr] [&>*]:min-w-0">
        <Panel titulo="Operaciones por día" accion={<Link href="/admin/operaciones" className="text-sm underline underline-offset-4 hover:text-rojo">Ver el registro</Link>}><Columnas key={dias} etiqueta="Operaciones por día" unidad="operaciones" datos={aColumnas(t.daily)} /></Panel>
        <Panel titulo="Por módulo">{t.areas.length ? <Barras filas={t.areas.map((a) => ({ id: a.area, texto: AREAS[a.area], valor: a.ops, nota: `${a.companies} ${a.companies === 1 ? "empresa" : "empresas"}`, href: `/admin/operaciones?area=${a.area}` }))} /> : <Vacio titulo="Sin operaciones" texto="Nadie registró nada en este período." />}</Panel>
      </div>

      <h2 className="titulo-3 mt-10 mb-4">Empresas y planes</h2>
      <div className="grid items-start gap-6 xl:grid-cols-3 [&>*]:min-w-0">
        <Panel titulo="Por estado" accion={<Link href="/admin/clientes" className="text-sm underline underline-offset-4 hover:text-rojo">Ver todas</Link>}><Barras filas={(Object.keys(ETAPAS) as Etapa[]).filter((k) => t.stages[k]).map((k) => ({ id: k, texto: ETAPAS[k], valor: t.stages[k]! }))} /></Panel>
        <Panel titulo="Por plan">{t.plans.length ? <Barras filas={t.plans.map((p) => ({ id: p.plan, texto: nombreDePlan(p.plan), valor: p.active + p.trial, nota: `${p.active} ${p.active === 1 ? "contratado" : "contratados"}, ${p.trial} en prueba` }))} /> : <Vacio titulo="Sin planes vigentes" texto="Aparecerán con la primera prueba o pago." />}</Panel>
        <Panel titulo="Las que más lo usan">{t.top.length ? <Barras filas={t.top.map((e) => ({ id: e.id, texto: e.name, valor: e.ops, nota: `${e.users} ${e.users === 1 ? "persona" : "personas"}`, href: `/admin/clientes/${e.id}` }))} /> : <Vacio titulo="Sin uso" texto="Nadie registró nada en este período." />}</Panel>
        <Panel titulo="Hasta dónde llegan"><Barras filas={embudo.map(([texto, valor]) => ({ id: texto, texto, valor }))} /></Panel>
        <Panel titulo="Leads de la web" accion={<Link href="/admin/leads" className="text-sm underline underline-offset-4 hover:text-rojo">Ver leads</Link>}>
          <p className="px-5 pt-5 text-gris"><strong className="font-semibold text-navy tabular-nums">{cantidad(t.leads.period)}</strong> en {dias} días, {cantidad(t.leads.prev)} antes.</p>
          {Object.keys(t.leads.status).length > 0 ? <Barras filas={Object.entries(LEADS).filter(([k]) => t.leads.status[k]).map(([k, texto]) => ({ id: k, texto, valor: t.leads.status[k], href: `/admin/leads?estado=${k}` }))} /> : <p className="p-5 pt-2 text-gris">Todavía no llegó ninguno.</p>}
        </Panel>
      </div>
    </>
  );
}
