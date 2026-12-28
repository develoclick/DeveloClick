"use client";

import { Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Buscador } from "@/componentes/panel/buscador";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo, estiloControl } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { totales, totalLinea } from "@/lib/cotizacion";
import { cantidad, dinero } from "@/lib/formato";
import { factorDe, misma, precioDe, type Tarifa } from "@/lib/precios";
import { leerNumero } from "@/lib/validacion/comun";
import { buscarClientes, buscarProductos, type ClienteHallado, type ProductoHallado } from "./acciones";
import type { ClienteNuevo, LineaEntrada } from "./esquema";

/** Piezas que comparten cotizar y vender. */
export type LineaInicial = LineaEntrada & {
  stock?: number; costo?: number;
  /** Precios del producto: con ellos se propone el que toca y se mide cuánto se rebaja. */
  tarifa?: Tarifa;
  /** El precio se escribió a mano o viene de una cotización: no se recalcula solo. */
  manual?: boolean;
  /** Precio ya aprobado en la cotización de origen: hasta ahí se puede vender aunque pase el tope, en esa misma unidad. */
  aprobado?: { neto: number; unidad: string };
};
type Fila = LineaInicial & { clave: number; porMayor?: boolean };
type Errores = Record<string, string>;

const NUEVO: ClienteNuevo = { nombre: "", ruc: "", contacto: "", correo: "", telefono: "", direccion: "" };
const VACIA: LineaEntrada = { descripcion: "", unidad: "unidad", cantidad: "1", precio: "", descuento: "" };

export function ElegirCliente({ cliente, alElegir, nuevo, alCrear, errores: e, fiscal, etiqueta = "Buscar cliente" }: {
  cliente: ClienteHallado | null; alElegir: (c: ClienteHallado | null) => void; nuevo: ClienteNuevo | null; alCrear: (n: ClienteNuevo | null) => void;
  errores: Errores; fiscal: string; etiqueta?: string;
}) {
  if (nuevo) return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        {([["nombre", "Nombre o razón social"], ["ruc", fiscal], ["contacto", "Persona de contacto"], ["telefono", "Teléfono"], ["correo", "Correo"], ["direccion", "Dirección"]] as const).map(([k, et]) => (
          <Campo key={k} name={`nuevo-${k}`} etiqueta={et} opcional={k !== "nombre"} value={nuevo[k]} error={e[`nuevo.${k}`]} autoComplete="off" onChange={(ev) => alCrear({ ...nuevo, [k]: ev.target.value })} />
        ))}
      </div>
      <button type="button" onClick={() => alCrear(null)} className="mt-4 min-h-11 cursor-pointer text-sm text-rojo underline underline-offset-4">Elegir uno que ya tengo</button>
    </>
  );
  if (cliente) return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p><strong className="font-semibold">{cliente.nombre}</strong>{cliente.mayorista && <span className="ml-2 text-sm text-verde">Precio por mayor</span>}{cliente.detalle && <span className="block text-sm text-gris">{cliente.detalle}</span>}</p>
      <Boton type="button" variante="secundario" onClick={() => alElegir(null)}>Cambiar cliente</Boton>
    </div>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
      <Buscador id="cliente" etiqueta={etiqueta} placeholder="Nombre o identificación fiscal" buscar={buscarClientes} alElegir={alElegir} error={e.cliente}
        vacio="No hay clientes con ese nombre." opcion={(c) => <>{c.nombre}{c.detalle && <span className="block text-sm text-gris">{c.detalle}</span>}</>} />
      <Boton type="button" variante="secundario" onClick={() => alCrear(NUEVO)} className="sm:mt-[1.6875rem]">Cliente nuevo</Boton>
    </div>
  );
}

/** Estado de las líneas y sus totales. */
export function useLineas(inicial: LineaInicial[], o: { pais: string; moneda: string; monedaEmpresa: string; tasa: string; incluido: boolean; conInventario: boolean; tope: number | null; /** A este cliente se le cobra por mayor. */ mayorista: boolean }) {
  const [crudas, setFilas] = useState<Fila[]>(() => (inicial.length ? inicial : o.conInventario ? [] : [VACIA]).map((l, i) => ({ ...l, clave: i })));
  const clave = useRef(crudas.length);
  const { pais, mayorista } = o;
  /** Con el precio que toca por presentación, cantidad y cliente en las líneas que nadie cambió a mano. */
  const filas = useMemo(() => crudas.map((f): Fila => {
    if (!f.tarifa || f.manual) return f;
    const x = precioDe(f.tarifa, f.unidad, Math.max(0, leerNumero(f.cantidad, pais) ?? 0), mayorista);
    return { ...f, precio: x.precio > 0 ? String(x.precio) : "", porMayor: x.porMayor };
  }), [crudas, pais, mayorista]);
  const num = (s: string) => Math.max(0, leerNumero(s, o.pais) ?? 0);
  const calculo = (f: LineaEntrada) => ({ cantidad: num(f.cantidad), precio: num(f.precio), descuento: Math.min(100, num(f.descuento)) });
  const editar = (n: number, cambios: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.clave === n ? { ...f, ...cambios } : f)));
  const agregar = (l: LineaInicial = VACIA) => setFilas((fs) => [...fs, { ...l, clave: clave.current++ }]);
  function elegirProducto(p: ProductoHallado) {
    const ya = filas.find((f) => f.producto === p.id && misma(f.unidad, p.tarifa.base));
    if (ya) return editar(ya.clave, { cantidad: String(num(ya.cantidad) + 1) });
    // Sin tipo de cambio no se convierte: en otra moneda el precio se escribe a mano.
    // Un producto sin precio queda en blanco: así nadie vende en cero por descuido.
    agregar({ producto: p.id, sku: p.sku ?? undefined, descripcion: p.nombre, unidad: p.tarifa.base, cantidad: "1", precio: "", descuento: "", stock: p.stock, costo: p.costo, tarifa: p.tarifa, manual: o.moneda !== o.monedaEmpresa });
  }
  /** El precio de un kilo no vale para una caja: al cambiar de unidad vuelve el de lista. */
  const cambiarUnidad = (f: Fila, unidad: string) => editar(f.clave, { unidad, precio: "", manual: o.moneda !== o.monedaEmpresa });
  /** Unidades del stock que lleva una línea por cada una vendida. Nulo: esa presentación ya no existe. */
  const factor = (f: Fila) => (f.tarifa ? factorDe(f.tarifa, f.unidad) : 1);
  /** Falta stock sumando todas las líneas del mismo producto, sueltas y en caja. */
  const faltaStock = (f: Fila) => f.stock !== undefined && filas.reduce((t, x) => (x.producto === f.producto ? t + num(x.cantidad) * (factor(x) ?? 1) : t), 0) > f.stock + 0.0005;
  /** Lo cobrado por unidad, con impuesto, no llega al costo: es pérdida segura, haya anotado el costo con o sin impuesto. */
  const bajoCosto = (f: Fila) => {
    if (!f.costo || !f.precio || o.moneda !== o.monedaEmpresa) return false;
    const c = calculo(f);
    return c.precio * (1 - c.descuento / 100) * (o.incluido ? 1 : 1 + num(o.tasa) / 100) < f.costo * (factor(f) ?? 1);
  };
  /** Misma regla que aplica la base: cuenta el descuento y también el precio rebajado a mano. */
  const pasaTope = (f: Fila) => {
    if (o.tope === null || !f.precio) return false;
    const c = calculo(f), neto = c.precio * (1 - c.descuento / 100);
    if (f.aprobado && misma(f.aprobado.unidad, f.unidad) && neto >= f.aprobado.neto - 0.005) return false;
    const lista = f.tarifa ? precioDe(f.tarifa, f.unidad, c.cantidad, mayorista).precio : 0;
    return lista > 0 && o.moneda === o.monedaEmpresa ? neto < lista * (1 - o.tope / 100) - 0.005 : c.descuento > o.tope;
  };
  return {
    ...o, bajoCosto, pasaTope, factor, faltaStock, cambiarUnidad, filas, num, calculo, editar, agregar, elegirProducto,
    quitar: (n: number) => setFilas((fs) => fs.filter((x) => x.clave !== n)),
    totales: totales(filas.map(calculo), Math.min(100, num(o.tasa)), o.incluido, o.moneda),
    /** Lo que se envía al servidor, sin datos de pantalla. */
    entrada: (): LineaEntrada[] => filas.map(({ producto, sku, descripcion, unidad, cantidad, precio, descuento }) => ({ producto, sku, descripcion, unidad, cantidad, precio, descuento })),
  };
}

export function EditorLineas({ l, errores: e, impuesto, avisoStock, avisoTope }: {
  l: ReturnType<typeof useLineas>; errores: Errores; impuesto: string; avisoStock: string; avisoTope: string;
}) {
  const { filas, editar, moneda, totales: t } = l;
  /** En el celular, unidad y descuento se muestran a pedido: así cada producto ocupa menos. */
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const celda = (f: Fila, i: number, k: "descripcion" | "unidad" | "cantidad" | "precio" | "descuento", etiqueta: string) => {
    const id = `l${f.clave}-${k}`, error = e[`lineas.${i}.${k}`];
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm text-gris lg:sr-only">{etiqueta}<span className="sr-only"> de la línea {i + 1}</span></label>
        <input id={id} value={f[k]} onChange={(ev) => editar(f.clave, k === "precio" ? { precio: ev.target.value, manual: true } : { [k]: ev.target.value })} autoComplete="off" inputMode={k === "descripcion" || k === "unidad" ? undefined : "decimal"}
          maxLength={k === "descripcion" ? 300 : 20} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-nota` : undefined}
          className={clases(estiloControl, k !== "descripcion" && k !== "unidad" && "text-right tabular-nums")} />
        {error && <p id={`${id}-nota`} className="mt-1 text-sm text-rojo">{error}</p>}
      </div>
    );
  };
  /** Con presentaciones la unidad se elige: de ella salen el precio y lo que baja del stock. */
  const unidad = (f: Fila, i: number) => {
    if (!f.tarifa?.presentaciones.length) return celda(f, i, "unidad", "Unidad");
    const id = `l${f.clave}-unidad`, opciones = [f.tarifa.base, ...f.tarifa.presentaciones.map((p) => p.nombre)], actual = opciones.find((x) => misma(x, f.unidad));
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm text-gris lg:sr-only">Unidad<span className="sr-only"> de la línea {i + 1}</span></label>
        <select id={id} value={actual ?? f.unidad} onChange={(ev) => l.cambiarUnidad(f, ev.target.value)} aria-invalid={actual ? undefined : true} className={estiloControl}>
          {!actual && <option value={f.unidad} disabled>{f.unidad}</option>}
          {opciones.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
    );
  };
  const notaStock = (f: Fila) => {
    const base = f.tarifa?.presentaciones.length ? ` ${f.tarifa.base}` : "", x = l.factor(f);
    if (x === null) return <p className="mt-1 text-sm text-rojo">La presentación «{f.unidad}» ya no existe. Elige la unidad de nuevo.</p>;
    const falta = l.faltaStock(f);
    return <p className={clases("mt-1 text-sm", falta ? "text-rojo" : "text-gris")}>{x !== 1 && `1 ${f.unidad} = ${cantidad(x)}${base}. `}{falta ? `Solo hay ${cantidad(f.stock!)}${base} en stock. ${avisoStock}` : `Stock: ${cantidad(f.stock!)}${base}`}</p>;
  };
  return (
    <>
      <div className="p-5">
        {l.conInventario && (
          <div className="mb-5 max-w-xl">
            <Buscador id="producto" etiqueta="Agregar de tu inventario" placeholder="Nombre, SKU o código de barras" buscar={buscarProductos} alElegir={l.elegirProducto} vacio="Ningún producto coincide. Puedes agregarlo como línea libre."
              opcion={(p) => <span className="flex justify-between gap-4"><span>{p.nombre}{p.sku && <span className="block text-sm text-gris">{p.sku}</span>}</span><span className="text-right whitespace-nowrap tabular-nums">{p.tarifa.precio > 0 ? dinero(p.tarifa.precio, l.monedaEmpresa) : "Sin precio"}<span className={clases("block text-sm", p.stock > 0 ? "text-gris" : "text-rojo")}>Stock: {cantidad(p.stock)}</span></span></span>} />
          </div>
        )}
        {e.lineas && <div className="mb-4"><Aviso>{e.lineas}</Aviso></div>}
        {filas.length > 0 && (
          <div aria-hidden className="hidden gap-3 border-b border-borde pb-2 text-sm text-gris lg:grid lg:grid-cols-[1fr_6rem_6.5rem_7.5rem_5rem_7.5rem_2.75rem]">
            <span>Descripción</span><span className="text-right">Cantidad</span><span>Unidad</span><span className="text-right">Precio unitario</span><span className="text-right">Desc. %</span><span className="text-right">Importe</span><span />
          </div>
        )}
        <ul>
          {filas.map((f, i) => {
            const c = l.calculo(f);
            const abierta = abiertas.includes(f.clave) || Boolean(f.tarifa?.presentaciones.length || f.descuento || e[`lineas.${i}.unidad`] || e[`lineas.${i}.descuento`]);
            const extra = clases("lg:order-none lg:block", abierta ? "order-1" : "hidden");
            return (
              <li key={f.clave} className="grid grid-cols-[4.5rem_1fr_1fr_2.75rem] items-end gap-x-3 gap-y-2 border-b border-borde py-3 lg:items-start lg:gap-3 lg:grid-cols-[1fr_6rem_6.5rem_7.5rem_5rem_7.5rem_2.75rem]">
                <div className="col-span-4 lg:col-span-1">
                  {celda(f, i, "descripcion", "Descripción")}
                  {f.stock !== undefined && notaStock(f)}
                  {f.porMayor && <p className="mt-1 text-sm text-verde">Precio por mayor</p>}
                  {l.bajoCosto(f) && <p role="status" className="mt-1 text-sm font-medium text-ambar">Este precio está por debajo de tu costo.</p>}
                  {l.pasaTope(f) && <p role="status" className="mt-1 text-sm font-medium text-rojo">{l.tope ? `Tu rol puede rebajar hasta ${cantidad(l.tope)} %.` : "Tu rol no puede rebajar precios."} {avisoTope}</p>}
                </div>
                {celda(f, i, "cantidad", "Cantidad")}
                <div className={clases(extra, "col-span-2 lg:col-span-1")}>{unidad(f, i)}</div>
                {celda(f, i, "precio", "Precio unitario")}
                <div className={clases(extra, "col-span-2 lg:col-span-1")}>{celda(f, i, "descuento", "Descuento %")}</div>
                <p className="self-end pb-2.5 text-right font-medium tabular-nums lg:self-start lg:pt-2.5 lg:pb-0"><span className="mb-1 block text-sm font-normal text-gris lg:hidden">Importe</span>{dinero(totalLinea(c, moneda), moneda)}</p>
                <button type="button" onClick={() => l.quitar(f.clave)} aria-label={`Quitar la línea ${i + 1}`} className="ml-auto grid size-11 cursor-pointer place-items-center rounded-control text-gris hover:bg-fondo hover:text-rojo"><Trash2 aria-hidden className="size-4" /></button>
                {!abierta && <button type="button" onClick={() => setAbiertas((x) => [...x, f.clave])} className="col-span-4 min-h-8 cursor-pointer justify-self-start text-sm text-gris underline underline-offset-4 lg:hidden">Unidad y descuento<span className="sr-only"> de la línea {i + 1}</span></button>}
              </li>
            );
          })}
        </ul>
        <Boton type="button" variante="secundario" className="mt-4 w-full sm:w-auto" onClick={() => l.agregar()}>{l.conInventario ? "Agregar línea libre" : "Agregar línea"}</Boton>
      </div>
      <dl aria-label="Totales" className="ml-auto max-w-sm space-y-1.5 border-t border-borde px-5 py-4 tabular-nums sm:border-t-0">
        <div className="flex justify-between text-gris"><dt>Subtotal</dt><dd>{dinero(t.subtotal, moneda)}</dd></div>
        <div className="flex justify-between text-gris"><dt>{impuesto || "Impuesto"} ({cantidad(l.num(l.tasa))} %)</dt><dd>{dinero(t.impuesto, moneda)}</dd></div>
        <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{dinero(t.total, moneda)}</dd></div>
      </dl>
    </>
  );
}
