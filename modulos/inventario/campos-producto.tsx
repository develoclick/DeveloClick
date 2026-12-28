import { CampoF } from "@/componentes/panel/formulario";
import type { Categoria, ProductoFila } from "./datos";

/** `conPrecio` en falso: quien tiene tope de descuento no cambia el precio de lista de un producto que ya existe. */
export function CamposProducto({ p, categorias, moneda, conCosto, conPrecio = true }: { p?: ProductoFila; categorias: Categoria[]; moneda: string; conCosto: boolean; conPrecio?: boolean }) {
  const n = (v?: number | null) => (v ? String(v) : "");
  return (
    <>
      <CampoF name="nombre" etiqueta="Nombre" defaultValue={p?.name} />
      <div className="grid gap-5 sm:grid-cols-2">
        <CampoF name="sku" etiqueta="SKU" opcional defaultValue={p?.sku ?? ""} ayuda="Tu código interno, único por producto." />
        <CampoF name="barras" etiqueta="Código de barras" opcional defaultValue={p?.barcode ?? ""} />
        <CampoF name="categoria" etiqueta="Categoría" opcional list="categorias" autoComplete="off" defaultValue={categorias.find((c) => c.id === p?.category_id)?.name ?? ""} ayuda="Elige una o escribe una nueva." />
        <CampoF name="unidad" etiqueta="Unidad" list="unidades" autoComplete="off" defaultValue={p?.unit ?? "unidad"} />
        {conCosto && <CampoF name="costo" etiqueta={`Costo (${moneda})`} opcional inputMode="decimal" defaultValue={n(p?.cost)} />}
        {conPrecio && <CampoF name="precio" etiqueta={`Precio de venta (${moneda})`} opcional inputMode="decimal" defaultValue={n(p?.price)} />}
        <CampoF name="minimo" etiqueta="Stock mínimo" opcional inputMode="decimal" defaultValue={n(p?.min_stock)} ayuda="Te avisamos al llegar a esta cantidad." />
        {!p && <CampoF name="stock" etiqueta="Stock actual" opcional inputMode="decimal" ayuda="Lo que hay hoy. Después se mueve con entradas y salidas." />}
      </div>
      <datalist id="categorias">{categorias.map((c) => <option key={c.id} value={c.name} />)}</datalist>
      <datalist id="unidades">{["unidad", "caja", "bolsa", "metro", "kilo", "litro", "par", "rollo"].map((u) => <option key={u} value={u} />)}</datalist>
    </>
  );
}
