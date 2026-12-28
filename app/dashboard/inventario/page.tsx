import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Paginas, Panel, td, th, Vacio } from "@/componentes/panel/piezas";
import { Boton, BotonEnlace } from "@/componentes/ui/boton";
import { Aviso, estiloControl } from "@/componentes/ui/campo";
import { margen } from "@/lib/calculos";
import { clases } from "@/lib/clases";
import { cantidad, dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { listarCategorias, listarProductos, POR_PAGINA } from "@/modulos/inventario/datos";

export const metadata: Metadata = { title: "Productos" };

type Q = { q?: string; categoria?: string; ver?: string; pagina?: string; importados?: string };
const VISTAS = [["", "Todos"], ["reponer", "Por reponer"], ["archivados", "Archivados"]] as const;

export default async function Productos({ searchParams }: { searchParams: Promise<Q> }) {
  const { supabase, empresa, puedeEscribir, veCostos } = await exigirApp("inventario");
  const f = await searchParams;
  const pagina = Math.max(1, Math.min(10_000, Number.parseInt(f.pagina ?? "1", 10) || 1));
  const [{ productos, total, parecidos }, categorias] = await Promise.all([listarProductos(supabase, empresa.id, f, pagina), listarCategorias(supabase, empresa.id)]);
  const enlace = (cambios: Partial<Q>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: f.q, categoria: f.categoria, ver: f.ver, ...cambios })) if (v) p.set(k, v);
    return `/dashboard/inventario${p.size ? `?${p}` : ""}`;
  };
  const filtrando = Boolean(f.q || f.categoria || f.ver);
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.name]));
  const exportar = (formato: string) => enlace({}).replace("/inventario", "/inventario/exportar") + (filtrando ? "&" : "?") + `formato=${formato}`;

  return (
    <>
      <Encabezado titulo="Productos" descripcion={puedeEscribir ? "Abre un producto para registrar una entrada, una salida o un conteo." : "Consulta existencias y precios."}>
        {puedeEscribir && <><BotonEnlace href="/dashboard/inventario/importar" variante="secundario">Pegar desde Excel</BotonEnlace><BotonEnlace href="/dashboard/inventario/nuevo">Nuevo producto</BotonEnlace></>}
      </Encabezado>
      {f.importados && /^\d+$/.test(f.importados) && <div className="mb-5"><Aviso tipo="ok">Se guardaron {cantidad(Number(f.importados))} productos.</Aviso></div>}
      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-borde p-4">
          <form role="search" className="flex w-full flex-wrap gap-2.5 sm:w-auto sm:min-w-0 sm:flex-1 sm:flex-nowrap">
            {f.ver && <input type="hidden" name="ver" value={f.ver} />}
            <input type="search" name="q" defaultValue={f.q} aria-label="Buscar por nombre, SKU o código de barras" placeholder="Nombre, SKU o código de barras" className={clases(estiloControl, "sm:max-w-sm")} />
            {categorias.length > 0 && <select name="categoria" defaultValue={f.categoria ?? ""} aria-label="Categoría" className={clases(estiloControl, "sm:!w-48")}><option value="">Todas las categorías</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
            <Boton variante="secundario">Buscar</Boton>
          </form>
          <nav aria-label="Vistas" className="flex gap-1">
            {VISTAS.map(([v, t]) => <Link key={v} href={enlace({ ver: v })} aria-current={(f.ver ?? "") === v ? "page" : undefined} className={clases("flex min-h-11 items-center rounded-control px-3 text-[0.9375rem]", (f.ver ?? "") === v ? "bg-navy text-white" : "text-gris hover:text-navy")}>{t}</Link>)}
          </nav>
        </div>
        {parecidos && productos.length > 0 && <p className="border-b border-borde px-5 py-3 text-sm text-gris">Nada está escrito como «{f.q}». Esto es lo más parecido.</p>}
        {productos.length === 0 ? (
          filtrando
            ? <Vacio titulo="Sin resultados" texto={f.ver === "reponer" && !f.q ? "Ningún producto llegó a su mínimo." : "Prueba con otra palabra o quita los filtros."}><BotonEnlace href="/dashboard/inventario" variante="secundario">Ver todos los productos</BotonEnlace></Vacio>
            : <Vacio titulo="Todavía no hay productos" texto="Pega tu lista desde Excel o crea el primero a mano.">{puedeEscribir && <BotonEnlace href="/dashboard/inventario/importar">Pegar mi lista</BotonEnlace>}</Vacio>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[0.9375rem]">
              <thead className="border-b border-borde"><tr>
                <th scope="col" className={th}>Producto</th>
                <th scope="col" className={`${th} hidden md:table-cell`}>Categoría</th>
                <th scope="col" className={`${th} text-right`}>Stock</th>
                <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Mínimo</th>
                {veCostos && <th scope="col" className={`${th} hidden text-right lg:table-cell`}>Costo</th>}
                <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Precio</th>
                {veCostos && <th scope="col" className={`${th} hidden text-right lg:table-cell`}>Margen</th>}
              </tr></thead>
              <tbody>{productos.map((p) => {
                const m = p.cost === null ? null : margen(p.cost, p.price);
                return (
                  <tr key={p.id} className="border-b border-borde last:border-0 hover:bg-fondo">
                    <td className={td}><Link href={`/dashboard/inventario/${p.id}`} className="font-medium hover:text-rojo">{p.name}</Link>{p.sku && <span className="block text-sm text-gris">{p.sku}</span>}</td>
                    <td className={`${td} hidden text-gris md:table-cell`}>{p.category_id && nombreCategoria.get(p.category_id)}</td>
                    <td className={`${td} text-right whitespace-nowrap tabular-nums`}><span className={p.needs_restock ? "font-semibold text-rojo" : "font-medium"}>{cantidad(p.stock)}</span> <span className="text-sm text-gris">{p.unit}</span>{p.needs_restock && <span className="block text-sm text-rojo">Por reponer</span>}</td>
                    <td className={`${td} hidden text-right text-gris tabular-nums sm:table-cell`}>{p.min_stock > 0 ? cantidad(p.min_stock) : "—"}</td>
                    {p.cost !== null && <td className={`${td} hidden text-right tabular-nums lg:table-cell`}>{dinero(p.cost, empresa.currency)}</td>}
                    <td className={`${td} hidden text-right tabular-nums sm:table-cell`}>{dinero(p.price, empresa.currency)}</td>
                    {veCostos && <td className={`${td} hidden text-right tabular-nums lg:table-cell ${m !== null && m < 0 ? "text-rojo" : "text-gris"}`}>{m === null ? "—" : `${m.toFixed(0)} %`}</td>}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        <Paginas pagina={pagina} hayMas={pagina * POR_PAGINA < total} enlace={(p) => enlace({ pagina: String(p) })} />
      </Panel>
      {productos.length > 0 && <p className="mt-4 text-sm text-gris">{cantidad(total)} {total === 1 ? "producto" : "productos"}. Descargar esta lista en <a href={exportar("xlsx")} className="text-rojo underline underline-offset-4">Excel</a> o <a href={exportar("csv")} className="text-rojo underline underline-offset-4">CSV</a>.</p>}
    </>
  );
}
