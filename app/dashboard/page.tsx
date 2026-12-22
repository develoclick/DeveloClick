import Link from "next/link";
import { Encabezado, Panel, TablaMovimientos, Vacio } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { cantidad, dinero } from "@/lib/formato";
import { exigirEmpresa } from "@/lib/sesion";
import { listarMovimientos, listarProductos, resumen } from "@/modulos/inventario/datos";

export default async function Inicio() {
  const c = await exigirEmpresa();
  if (!c.apps.includes("inventario")) {
    return (
      <>
        <Encabezado titulo={c.empresa.name} />
        <Panel><Vacio titulo="No tienes aplicaciones activas" texto="Tu plan venció o esta empresa todavía no tiene uno. Tus datos siguen guardados."><BotonEnlace href="/dashboard/suscripcion">Ver mi plan</BotonEnlace></Vacio></Panel>
      </>
    );
  }
  const [r, faltan, { movimientos }] = await Promise.all([
    resumen(c.supabase, c.empresa.id),
    listarProductos(c.supabase, c.empresa.id, { ver: "reponer" }, 1),
    listarMovimientos(c.supabase, c.empresa.id, 1, undefined, 6),
  ]);

  if (r.products === 0) {
    return (
      <>
        <Encabezado titulo="Carga tus primeros productos" descripcion="Con cinco o diez alcanza para probar. Puedes traer el resto después." />
        <div className="grid gap-5 md:grid-cols-2">
          <Panel><div className="p-6"><h2 className="titulo-3">Tengo una lista en Excel</h2><p className="mt-2 mb-6 text-gris">Copia las celdas y pégalas. Verás una vista previa antes de guardar.</p><BotonEnlace href="/dashboard/inventario/importar">Pegar mi lista</BotonEnlace></div></Panel>
          <Panel><div className="p-6"><h2 className="titulo-3">Empiezo desde cero</h2><p className="mt-2 mb-6 text-gris">Solo el nombre es obligatorio. Costo, precio y mínimo se pueden completar luego.</p><BotonEnlace href="/dashboard/inventario/nuevo" variante="secundario">Crear un producto</BotonEnlace></div></Panel>
        </div>
      </>
    );
  }

  const cifras = [
    { t: "Productos activos", v: cantidad(r.products) },
    { t: "Por reponer", v: cantidad(r.restock) },
    { t: "Inventario a costo", v: dinero(r.stock_cost, c.empresa.currency) },
    { t: "Inventario a precio de venta", v: dinero(r.stock_price, c.empresa.currency) },
  ];
  return (
    <>
      <Encabezado titulo={c.empresa.name}>
        {c.puedeEscribir && <BotonEnlace href="/dashboard/inventario">Registrar movimiento</BotonEnlace>}
      </Encabezado>
      <dl className="grid overflow-hidden rounded-panel border border-borde bg-white sm:grid-cols-2 xl:grid-cols-4">
        {cifras.map((x, i) => <div key={x.t} className={`px-5 py-4 ${i ? "border-t border-borde sm:border-t-0 sm:border-l" : ""}`}><dt className="text-sm text-gris">{x.t}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{x.v}</dd></div>)}
      </dl>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.7fr]">
        <Panel titulo="Por reponer" accion={r.restock > 0 && <Link href="/dashboard/inventario?ver=reponer" className="text-sm text-rojo underline underline-offset-4">Ver todos</Link>}>
          {faltan.productos.length === 0 ? <p className="px-5 py-6 text-gris">Ningún producto llegó a su mínimo.</p> : (
            <ul>{faltan.productos.slice(0, 6).map((p) => (
              <li key={p.id} className="border-b border-borde last:border-0"><Link href={`/dashboard/inventario/${p.id}`} className="flex justify-between gap-4 px-5 py-3 hover:bg-fondo"><span>{p.name}</span><span className="text-right whitespace-nowrap tabular-nums"><strong className="font-semibold text-rojo">{cantidad(p.stock)}</strong> <span className="text-gris">de {cantidad(p.min_stock)}</span></span></Link></li>
            ))}</ul>
          )}
        </Panel>
        <Panel titulo="Últimos movimientos" accion={<Link href="/dashboard/inventario/movimientos" className="text-sm text-rojo underline underline-offset-4">Ver todos</Link>}>
          {movimientos.length ? <TablaMovimientos movimientos={movimientos} conProducto /> : <p className="px-5 py-6 text-gris">Todavía no hay movimientos. Abre un producto y registra una entrada.</p>}
        </Panel>
      </div>
    </>
  );
}
