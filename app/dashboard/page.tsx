import Link from "next/link";
import { Encabezado, Panel, TablaMovimientos, Vacio } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { fechaEn } from "@/lib/cotizacion";
import { cantidad, dinero } from "@/lib/formato";
import { exigirEmpresa } from "@/lib/sesion";
import { listarDeudas, resumenDeudas } from "@/modulos/cobranzas/datos";
import { TablaDeudas } from "@/modulos/cobranzas/tabla";
import { listarCotizaciones, resumenCotizaciones } from "@/modulos/cotizaciones/datos";
import { TablaCotizaciones } from "@/modulos/cotizaciones/tabla";
import { comprobantesPorAtender, FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";
import { listarMovimientos, listarProductos, resumen } from "@/modulos/inventario/datos";
import { resumenLinks } from "@/modulos/links/datos";
import { listarVentas, porMoneda, reporteVentas } from "@/modulos/ventas/datos";
import { TablaVentas } from "@/modulos/ventas/tabla";

type Contexto = Awaited<ReturnType<typeof exigirEmpresa>>;
type Cifra = { t: string; v: string; href?: string };
const verTodo = "text-sm text-rojo underline underline-offset-4";

function Cifras({ cifras }: { cifras: Cifra[] }) {
  return (
    <dl className="grid overflow-hidden rounded-panel border border-borde bg-white sm:grid-cols-2 xl:grid-cols-4">
      {cifras.map((x, i) => <div key={x.t} className={`px-5 py-4 ${i ? "border-t border-borde sm:border-t-0 sm:border-l" : ""}`}><dt className="text-sm text-gris">{x.t}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{x.href ? <Link href={x.href} className="hover:text-rojo">{x.v}</Link> : x.v}</dd></div>)}
    </dl>
  );
}

async function Inventario({ c, r }: { c: Contexto; r: Awaited<ReturnType<typeof resumen>> }) {
  const [faltan, { movimientos }] = await Promise.all([
    listarProductos(c.supabase, c.empresa.id, { ver: "reponer" }, 1),
    listarMovimientos(c.supabase, c.empresa.id, 1, undefined, 6),
  ]);
  return (
    <section aria-labelledby="t-inventario">
      <h2 id="t-inventario" className="titulo-3 mb-4">Inventario</h2>
      <Cifras cifras={[
        { t: "Productos activos", v: cantidad(r.products) },
        { t: "Por reponer", v: cantidad(r.restock) },
        ...(r.stock_cost === null ? [] : [{ t: "Inventario a costo", v: dinero(r.stock_cost, c.empresa.currency) }]),
        { t: "Inventario a precio de venta", v: dinero(r.stock_price, c.empresa.currency) },
      ]} />
      <div className="mt-6 grid gap-6 *:min-w-0 xl:grid-cols-[1fr_1.7fr]">
        <Panel titulo="Por reponer" accion={r.restock > 0 && <Link href="/dashboard/inventario?ver=reponer" className={verTodo}>Ver todos</Link>}>
          {faltan.productos.length === 0 ? <p className="px-5 py-6 text-gris">Ningún producto llegó a su mínimo.</p> : (
            <ul>{faltan.productos.slice(0, 6).map((p) => (
              <li key={p.id} className="border-b border-borde last:border-0"><Link href={`/dashboard/inventario/${p.id}`} className="flex justify-between gap-4 px-5 py-3 hover:bg-fondo"><span>{p.name}</span><span className="text-right whitespace-nowrap tabular-nums"><strong className="font-semibold text-rojo">{cantidad(p.stock)}</strong> <span className="text-gris">de {cantidad(p.min_stock)}</span></span></Link></li>
            ))}</ul>
          )}
        </Panel>
        <Panel titulo="Últimos movimientos" accion={<Link href="/dashboard/inventario/movimientos" className={verTodo}>Ver todos</Link>}>
          {movimientos.length ? <TablaMovimientos movimientos={movimientos} conProducto /> : <p className="px-5 py-6 text-gris">Todavía no hay movimientos. Abre un producto y registra una entrada.</p>}
        </Panel>
      </div>
    </section>
  );
}

async function Cotizaciones({ c, r }: { c: Contexto; r: Awaited<ReturnType<typeof resumenCotizaciones>> }) {
  const { cotizaciones } = await listarCotizaciones(c.supabase, c.empresa.id, { ver: r.follow_up ? "seguimiento" : "sent" }, 1, 5);
  const ver = (v: string) => `/dashboard/cotizaciones?ver=${v}`;
  return (
    <section aria-labelledby="t-cotizaciones">
      <h2 id="t-cotizaciones" className="titulo-3 mb-4">Cotizaciones</h2>
      <Cifras cifras={[
        { t: "Sin respuesta", v: cantidad(r.open), href: ver("sent") },
        { t: "En juego", v: r.amounts.map((a) => dinero(a.total, a.currency)).join(" + ") || "—" },
        { t: "Vencen en 3 días", v: cantidad(r.expiring), href: ver("sent") },
        { t: "Toca dar seguimiento", v: cantidad(r.follow_up), href: ver("seguimiento") },
      ]} />
      <div className="mt-6">
        <Panel titulo={r.follow_up ? "Para hoy" : "Sin respuesta"} accion={<Link href="/dashboard/cotizaciones" className={verTodo}>Ver todas</Link>}>
          {cotizaciones.length ? <TablaCotizaciones cotizaciones={cotizaciones} /> : <p className="px-5 py-6 text-gris">No hay cotizaciones esperando respuesta.</p>}
        </Panel>
      </div>
    </section>
  );
}

async function Ventas({ c, ultimas }: { c: Contexto; ultimas: Awaited<ReturnType<typeof listarVentas>> }) {
  const hoy = fechaEn(c.empresa.country), mes = `${hoy.slice(0, 8)}01`;
  const [d, m] = await Promise.all([reporteVentas(c.supabase, c.empresa.id, hoy, hoy), reporteVentas(c.supabase, c.empresa.id, mes, hoy)]);
  const cuantas = (r: typeof d) => cantidad(r.totals.reduce((t, x) => t + x.sales, 0));
  return (
    <section aria-labelledby="t-ventas">
      <h2 id="t-ventas" className="titulo-3 mb-4">Ventas</h2>
      <Cifras cifras={[
        { t: "Vendido hoy", v: porMoneda(d.totals, dinero), href: `/dashboard/ventas/reportes?desde=${hoy}&hasta=${hoy}` },
        { t: "Ventas de hoy", v: cuantas(d) },
        { t: "Vendido este mes", v: porMoneda(m.totals, dinero), href: "/dashboard/ventas/reportes" },
        { t: "Ventas del mes", v: cuantas(m) },
      ]} />
      <div className="mt-6"><Panel titulo="Últimas ventas" accion={<Link href="/dashboard/ventas" className={verTodo}>Ver todas</Link>}><TablaVentas ventas={ultimas.ventas} /></Panel></div>
    </section>
  );
}

async function Cobranzas({ c, r }: { c: Contexto; r: Awaited<ReturnType<typeof resumenDeudas>> }) {
  const vista = r.contact_today ? "llamar" : r.overdue ? "vencidas" : "";
  const { deudas } = await listarDeudas(c.supabase, c.empresa.id, { ver: vista }, 1, 5);
  const suma = (k: "pending" | "overdue" | "week") => porMoneda(r.amounts.filter((a) => a[k] > 0).map((a) => ({ currency: a.currency, total: a[k] })), dinero);
  return (
    <section aria-labelledby="t-cobranzas">
      <h2 id="t-cobranzas" className="titulo-3 mb-4">Por cobrar</h2>
      <Cifras cifras={[
        { t: "Te deben", v: suma("pending"), href: "/dashboard/cobranzas" },
        { t: "Vencido", v: suma("overdue"), href: "/dashboard/cobranzas?ver=vencidas" },
        { t: "Vence en 7 días", v: suma("week"), href: "/dashboard/cobranzas?ver=semana" },
        { t: "Toca llamar hoy", v: cantidad(r.contact_today), href: "/dashboard/cobranzas?ver=llamar" },
      ]} />
      <div className="mt-6"><Panel titulo={vista === "llamar" ? "Llamar hoy" : vista ? "Lo más atrasado" : "Lo próximo a vencer"} accion={<Link href="/dashboard/cobranzas" className={verTodo}>Ver todo</Link>}>
        {deudas.length ? <TablaDeudas deudas={deudas} /> : <p className="px-5 py-6 text-gris">Nadie te debe por ahora.</p>}
      </Panel></div>
    </section>
  );
}

export default async function Inicio() {
  const c = await exigirEmpresa();
  const [conInventario, conCotizaciones, conVentas, conCobranzas] = ["inventario", "cotizaciones", "ventas", "cuentas-por-cobrar"].map((a) => c.apps.includes(a));
  if (c.apps.length === 0) {
    return (
      <>
        <Encabezado titulo={c.empresa.name} />
        <Panel><Vacio titulo="No tienes aplicaciones activas" texto="Tu plan venció o esta empresa todavía no tiene uno. Tus datos siguen guardados."><BotonEnlace href="/dashboard/suscripcion">Ver mi plan</BotonEnlace></Vacio></Panel>
      </>
    );
  }
  const [inv, cot, ven, deu, lin, fac] = await Promise.all([
    conInventario ? resumen(c.supabase, c.empresa.id) : null,
    conCotizaciones ? resumenCotizaciones(c.supabase, c.empresa.id) : null,
    conVentas ? listarVentas(c.supabase, c.empresa.id, {}, 1, 5) : null,
    conCobranzas ? resumenDeudas(c.supabase, c.empresa.id) : null,
    c.apps.includes("links-de-pago") ? resumenLinks(c.supabase, c.empresa.id) : null,
    conVentas && c.empresa.country === "PE" && FACTURACION_ACTIVA ? comprobantesPorAtender(c.supabase, c.empresa.id) : null,
  ]);
  const vacio = !inv?.products && !cot?.total && !ven?.total && !deu?.total;
  const pasos = [
    inv && !inv.products && { t: "Carga tus productos", d: "Copia las celdas de tu Excel y pégalas, o crea los primeros a mano.", href: "/dashboard/inventario/importar", b: "Pegar mi lista", otro: { href: "/dashboard/inventario/nuevo", b: "Crear un producto" } },
    ven && !ven.total && { t: "Registra tu primera venta", d: "Qué vendiste y cómo te pagaron. El cliente es opcional.", href: "/dashboard/ventas/nueva", b: "Vender" },
    cot && !cot.total && { t: "Haz tu primera cotización", d: "Cliente, líneas y PDF. El cliente lo creas en el momento.", href: "/dashboard/cotizaciones/nueva", b: "Cotizar" },
    deu && !deu.total && { t: "Trae las deudas de tu cuaderno", d: "Quién te debe, cuánto y hasta cuándo. Las ventas al crédito llegan solas.", href: "/dashboard/cobranzas/nueva", b: "Anotar una deuda" },
    lin && !lin.accounts && c.puedeGestionar && { t: "Cobra con un link", d: "Agrega tu Yape o tu cuenta y manda por WhatsApp una página con el importe exacto.", href: "/dashboard/links/cuentas", b: "Agregar mi cuenta" },
  ].filter((x) => !!x);

  // Primero el dinero, luego las ventas por cerrar y al final las compras.
  const varios = (n: number, uno: string, muchos: string) => (n === 1 ? uno : `${cantidad(n)} ${muchos}`);
  const pendientes = [
    lin && lin.reported > 0 && { t: varios(lin.reported, "Un cliente avisó que pagó un link", "pagos de links por confirmar"), d: "Mira si el dinero llegó y confírmalo.", href: "/dashboard/links?ver=reported", b: "Comprobar" },
    fac && fac.failed > 0 && { t: varios(fac.failed, "Un comprobante no fue aceptado", "comprobantes no fueron aceptados"), d: "Todavía no valen. Abre cada uno, lee el motivo y emítelo de nuevo.", href: "/dashboard/ventas/comprobantes?ver=pendientes", b: "Resolver" },
    fac && fac.waiting > 0 && { t: varios(fac.waiting, "Un comprobante lleva más de 3 días sin respuesta", "comprobantes llevan más de 3 días sin respuesta"), d: "Lo consultamos cada mañana. Revísalo también en tu panel de Nubefact.", href: "/dashboard/ventas/comprobantes?ver=pendientes", b: "Revisar" },
    deu && deu.contact_today > 0 && { t: varios(deu.contact_today, "Quedaste en llamar a un cliente", "clientes a los que quedaste en llamar"), d: "Para cobrar lo que te deben.", href: "/dashboard/cobranzas?ver=llamar", b: "Ver a quién" },
    deu && deu.overdue > 0 && { t: varios(deu.overdue, "Una deuda vencida", "deudas vencidas"), d: `Te deben ${porMoneda(deu.amounts.filter((a) => a.overdue > 0).map((a) => ({ currency: a.currency, total: a.overdue })), dinero)}. Empieza por la más atrasada.`, href: "/dashboard/cobranzas?ver=vencidas", b: "Cobrar" },
    cot && cot.follow_up > 0 && { t: varios(cot.follow_up, "Una cotización por retomar", "cotizaciones por retomar"), d: "Ya toca preguntar si la aceptan.", href: "/dashboard/cotizaciones?ver=seguimiento", b: "Dar seguimiento" },
    cot && cot.expiring > 0 && { t: varios(cot.expiring, "Una cotización está por vencer", "cotizaciones están por vencer"), d: "Vencen en los próximos 3 días y siguen sin respuesta.", href: "/dashboard/cotizaciones?ver=sent", b: "Revisar" },
    inv && inv.restock > 0 && { t: varios(inv.restock, "Un producto por reponer", "productos por reponer"), d: "Llegaron a su mínimo. Pídelos antes de perder una venta.", href: "/dashboard/inventario?ver=reponer", b: "Ver lista" },
  ].filter((x) => !!x);

  return (
    <>
      <Encabezado titulo={vacio ? "Empieza por aquí" : c.empresa.name} descripcion={vacio ? "Elige lo que más te urge. Lo demás puede esperar." : undefined}>
        {c.puedeEscribir && !vacio && <>
          {inv && inv.products > 0 && <BotonEnlace href="/dashboard/inventario" variante={cot || ven ? "secundario" : "primario"}>Registrar movimiento</BotonEnlace>}
          {cot && <BotonEnlace href="/dashboard/cotizaciones/nueva" variante={ven ? "secundario" : "primario"}>Nueva cotización</BotonEnlace>}
          {ven && <BotonEnlace href="/dashboard/ventas/nueva">Nueva venta</BotonEnlace>}
        </>}
      </Encabezado>
      <div className="space-y-10">
        {(!vacio || pendientes.length > 0) && (
          <Panel titulo="Para atender hoy">
            {pendientes.length === 0 ? <p className="px-5 py-6 text-gris">Nada urgente: sin deudas vencidas, cotizaciones por retomar ni productos por reponer.</p> : (
              <ul>{pendientes.map((x) => (
                <li key={x.t} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-borde px-5 py-4 last:border-0">
                  <div className="min-w-0 flex-1 basis-60"><p className="font-medium">{x.t}</p><p className="mt-0.5 text-[0.9375rem] text-gris">{x.d}</p></div>
                  <BotonEnlace href={x.href} variante="secundario">{x.b}</BotonEnlace>
                </li>
              ))}</ul>
            )}
          </Panel>
        )}
        {ven && ven.total > 0 && <Ventas c={c} ultimas={ven} />}
        {deu && deu.total > 0 && <Cobranzas c={c} r={deu} />}
        {cot && cot.total > 0 && <Cotizaciones c={c} r={cot} />}
        {inv && inv.products > 0 && <Inventario c={c} r={inv} />}
        {pasos.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2">
            {pasos.map((x) => <Panel key={x.t}><div className="p-6"><h2 className="titulo-3">{x.t}</h2><p className="mt-2 mb-6 text-gris">{x.d}</p><div className="flex flex-wrap gap-3"><BotonEnlace href={x.href} variante={vacio ? "primario" : "secundario"}>{x.b}</BotonEnlace>{x.otro && <BotonEnlace href={x.otro.href} variante="secundario">{x.otro.b}</BotonEnlace>}</div></div></Panel>)}
          </div>
        )}
      </div>
    </>
  );
}
