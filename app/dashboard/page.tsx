import Link from "next/link";
import { Encabezado, Panel, TablaMovimientos, Vacio } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { cantidad, dinero } from "@/lib/formato";
import { exigirEmpresa } from "@/lib/sesion";
import { listarCotizaciones, resumenCotizaciones } from "@/modulos/cotizaciones/datos";
import { TablaCotizaciones } from "@/modulos/cotizaciones/tabla";
import { listarMovimientos, listarProductos, resumen } from "@/modulos/inventario/datos";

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
        { t: "Inventario a costo", v: dinero(r.stock_cost, c.empresa.currency) },
        { t: "Inventario a precio de venta", v: dinero(r.stock_price, c.empresa.currency) },
      ]} />
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.7fr]">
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

export default async function Inicio() {
  const c = await exigirEmpresa();
  const [conInventario, conCotizaciones] = [c.apps.includes("inventario"), c.apps.includes("cotizaciones")];
  if (!conInventario && !conCotizaciones) {
    return (
      <>
        <Encabezado titulo={c.empresa.name} />
        <Panel><Vacio titulo="No tienes aplicaciones activas" texto="Tu plan venció o esta empresa todavía no tiene uno. Tus datos siguen guardados."><BotonEnlace href="/dashboard/suscripcion">Ver mi plan</BotonEnlace></Vacio></Panel>
      </>
    );
  }
  const [inv, cot] = await Promise.all([
    conInventario ? resumen(c.supabase, c.empresa.id) : null,
    conCotizaciones ? resumenCotizaciones(c.supabase, c.empresa.id) : null,
  ]);
  const vacio = !inv?.products && !cot?.total;

  return (
    <>
      <Encabezado titulo={vacio ? "Empieza por aquí" : c.empresa.name} descripcion={vacio ? "Elige lo que más te urge. Lo demás puede esperar." : undefined}>
        {c.puedeEscribir && !vacio && <>
          {inv && inv.products > 0 && <BotonEnlace href="/dashboard/inventario" variante={cot ? "secundario" : "primario"}>Registrar movimiento</BotonEnlace>}
          {cot && <BotonEnlace href="/dashboard/cotizaciones/nueva">Nueva cotización</BotonEnlace>}
        </>}
      </Encabezado>
      <div className="space-y-10">
        {cot && cot.total > 0 && <Cotizaciones c={c} r={cot} />}
        {inv && inv.products > 0 && <Inventario c={c} r={inv} />}
        {((inv && !inv.products) || (cot && !cot.total)) && (
          <div className="grid gap-5 md:grid-cols-2">
            {cot && !cot.total && <Panel><div className="p-6"><h2 className="titulo-3">Haz tu primera cotización</h2><p className="mt-2 mb-6 text-gris">Cliente, líneas y PDF. El cliente lo creas en el momento.</p><BotonEnlace href="/dashboard/cotizaciones/nueva">Cotizar</BotonEnlace></div></Panel>}
            {inv && !inv.products && <Panel><div className="p-6"><h2 className="titulo-3">Carga tus productos</h2><p className="mt-2 mb-6 text-gris">Copia las celdas de tu Excel y pégalas, o crea los primeros a mano.</p><div className="flex flex-wrap gap-3"><BotonEnlace href="/dashboard/inventario/importar">Pegar mi lista</BotonEnlace><BotonEnlace href="/dashboard/inventario/nuevo" variante="secundario">Crear un producto</BotonEnlace></div></div></Panel>}
          </div>
        )}
      </div>
    </>
  );
}
