import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Paginas, Panel, TablaMovimientos } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { margen } from "@/lib/calculos";
import { cantidad, dinero } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { archivarProducto, editarProducto } from "@/modulos/inventario/acciones";
import { CamposProducto } from "@/modulos/inventario/campos-producto";
import { leerProducto, listarCategorias, listarMovimientos } from "@/modulos/inventario/datos";
import { FormularioMovimiento } from "@/modulos/inventario/formulario-movimiento";
import { FormularioPresentaciones } from "@/modulos/inventario/presentaciones";

export const metadata: Metadata = { title: "Producto" };

export default async function Producto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pagina?: string }> }) {
  const { supabase, empresa, puedeEscribir, veCostos, tope } = await exigirApp("inventario");
  const { id } = await params;
  const pagina = Math.max(1, Number.parseInt((await searchParams).pagina ?? "1", 10) || 1);
  const p = await leerProducto(supabase, empresa.id, id);
  if (!p) notFound();
  const [{ movimientos, hayMas }, categorias] = await Promise.all([listarMovimientos(supabase, empresa.id, pagina, id, 20), listarCategorias(supabase, empresa.id)]);
  const m = p.cost === null ? null : margen(p.cost, p.price);
  const datos = [
    ["Stock", `${cantidad(p.stock)} ${p.unit}`], ["Mínimo", p.min_stock > 0 ? cantidad(p.min_stock) : "Sin definir"],
    ...(p.cost === null ? [] : [["Costo", dinero(p.cost, empresa.currency)]]), ["Precio", dinero(p.price, empresa.currency)], ...(p.cost === null ? [] : [["Margen", m === null ? "—" : `${m.toFixed(1)} %`]]),
  ];
  return (
    <>
      <Encabezado titulo={p.name} volver={{ href: "/dashboard/inventario", texto: "Productos" }} descripcion={[p.sku, p.barcode, categorias.find((c) => c.id === p.category_id)?.name].filter(Boolean).join(" · ")}>
        {puedeEscribir && veCostos && !p.archived_at && <BotonEnlace href={`/dashboard/compras/nueva?producto=${p.id}`} variante="secundario">Registrar compra</BotonEnlace>}
      </Encabezado>
      {p.archived_at && <div className="mb-5"><Aviso tipo="info">Este producto está archivado: no aparece en las listas ni admite movimientos.</Aviso></div>}
      <dl className={`mb-6 grid grid-cols-2 rounded-panel border border-borde bg-white ${p.cost === null ? "sm:grid-cols-3" : "sm:grid-cols-5"}`}>
        {datos.map(([t, v], i) => <div key={t} className="px-5 py-3.5"><dt className="text-sm text-gris">{t}</dt><dd className={`mt-0.5 text-lg font-semibold tabular-nums ${i === 0 && p.needs_restock ? "text-rojo" : ""}`}>{v}</dd></div>)}
      </dl>
      <div className={puedeEscribir && !p.archived_at ? "grid items-start gap-6 xl:grid-cols-[21rem_minmax(0,1fr)]" : ""}>
        {puedeEscribir && !p.archived_at && <Panel titulo="Registrar movimiento"><FormularioMovimiento producto={p.id} unidad={p.unit} moneda={empresa.currency} conCosto={veCostos} /></Panel>}
        <Panel titulo="Kardex">
          {movimientos.length ? <TablaMovimientos movimientos={movimientos} /> : <p className="px-5 py-6 text-gris">Sin movimientos todavía.</p>}
          <Paginas pagina={pagina} hayMas={hayMas} enlace={(n) => `/dashboard/inventario/${p.id}?pagina=${n}`} />
        </Panel>
      </div>
      {(p.units.length > 0 || p.wholesale_price !== null) && (
        <div className="mt-6"><Panel titulo="Otras formas de venderlo">
          <ul>
            {p.units.map((u) => <li key={u.name} className="flex justify-between gap-4 border-b border-borde px-5 py-3 last:border-0"><span>{u.name}<span className="block text-sm text-gris">Contiene {cantidad(u.factor)} {p.unit}</span></span><span className="font-medium whitespace-nowrap tabular-nums">{dinero(u.price, empresa.currency)}</span></li>)}
            {p.wholesale_price !== null && <li className="flex justify-between gap-4 px-5 py-3"><span>Por mayor, cada {p.unit}<span className="block text-sm text-gris">{p.wholesale_from ? `Desde ${cantidad(p.wholesale_from)} ${p.unit}, o a clientes con precio por mayor` : "Solo a clientes con precio por mayor"}</span></span><span className="font-medium whitespace-nowrap tabular-nums">{dinero(p.wholesale_price, empresa.currency)}</span></li>}
          </ul>
        </Panel></div>
      )}
      {puedeEscribir && tope === null && !p.archived_at && (
        <details className="mt-6 rounded-panel border border-borde bg-white">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Presentaciones y precio por mayor</summary>
          <FormularioPresentaciones key={JSON.stringify([p.units, p.wholesale_price, p.wholesale_from])} producto={p.id} unidad={p.unit} moneda={empresa.currency} mayor={p.wholesale_price} desde={p.wholesale_from} presentaciones={p.units} />
        </details>
      )}
      {puedeEscribir && (
        <details className="mt-6 rounded-panel border border-borde bg-white">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Editar datos del producto</summary>
          <Formulario accion={editarProducto} className="max-w-3xl px-5 pb-6"><input type="hidden" name="id" value={p.id} /><CamposProducto p={p} categorias={categorias} moneda={empresa.currency} conCosto={veCostos} conPrecio={tope === null} /><Enviar>Guardar cambios</Enviar></Formulario>
          <Formulario accion={archivarProducto} className="border-t border-borde px-5 py-5">
            <input type="hidden" name="id" value={p.id} />
            <Enviar variante="secundario" name="archivar" value={p.archived_at ? "no" : "si"}>{p.archived_at ? "Reactivar producto" : "Archivar producto"}</Enviar>
          </Formulario>
        </details>
      )}
    </>
  );
}
