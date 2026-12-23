"use client";

import { Trash2 } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Buscador } from "@/componentes/panel/buscador";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Area, Aviso, Campo, estiloControl, Selector } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { totales, totalLinea } from "@/lib/cotizacion";
import { cantidad, dinero } from "@/lib/formato";
import { leerNumero } from "@/lib/validacion/comun";
import { buscarClientes, buscarProductos, guardarCotizacion, type ClienteHallado, type ProductoHallado } from "./acciones";
import type { ClienteNuevo, EntradaCotizacion, LineaEntrada } from "./esquema";

type Fila = LineaEntrada & { clave: number; stock?: number };
export type Inicial = Omit<EntradaCotizacion, "lineas" | "cliente" | "nuevo"> & { cliente: ClienteHallado | null; lineas: (LineaEntrada & { stock?: number })[] };

const NUEVO: ClienteNuevo = { nombre: "", ruc: "", contacto: "", correo: "", telefono: "", direccion: "" };
const VACIA: LineaEntrada = { descripcion: "", unidad: "unidad", cantidad: "1", precio: "", descuento: "" };

export function FormularioCotizacion({ inicial, pais, monedaEmpresa, fiscal, conInventario, hoy }: {
  inicial: Inicial; pais: string; monedaEmpresa: string; fiscal: string; conInventario: boolean; hoy: string;
}) {
  const [estado, enviar, enviando] = useActionState(guardarCotizacion, {});
  const [d, setD] = useState(inicial);
  const [cliente, setCliente] = useState(inicial.cliente);
  const [nuevo, setNuevo] = useState<ClienteNuevo | null>(null);
  const [filas, setFilas] = useState<Fila[]>(() => (inicial.lineas.length ? inicial.lineas : conInventario ? [] : [VACIA]).map((l, i) => ({ ...l, clave: i })));
  const clave = useRef(filas.length);
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);

  const poner = <K extends keyof Inicial>(k: K, v: Inicial[K]) => setD((x) => ({ ...x, [k]: v }));
  const campo = (k: "asunto" | "impuesto" | "tasa" | "vence" | "condiciones") => ({ name: k, value: d[k], error: e[k], onChange: (ev: { target: { value: string } }) => poner(k, ev.target.value) });
  const editar = (n: number, cambios: Partial<Fila>) => setFilas((fs) => fs.map((f) => (f.clave === n ? { ...f, ...cambios } : f)));
  const agregar = (l: Omit<Fila, "clave">) => setFilas((fs) => [...fs, { ...l, clave: clave.current++ }]);

  const num = (s: string) => Math.max(0, leerNumero(s, pais) ?? 0);
  const calculo = (f: LineaEntrada) => ({ cantidad: num(f.cantidad), precio: num(f.precio), descuento: Math.min(100, num(f.descuento)) });
  const t = totales(filas.map(calculo), Math.min(100, num(d.tasa)), d.incluido, d.moneda);

  function elegirProducto(p: ProductoHallado) {
    const ya = filas.find((f) => f.producto === p.id);
    if (ya) return editar(ya.clave, { cantidad: String(num(ya.cantidad) + 1) });
    // Sin tipo de cambio no se convierte: en otra moneda el precio se escribe a mano.
    // Un producto sin precio queda en blanco: así nadie cotiza en cero por descuido.
    agregar({ producto: p.id, sku: p.sku ?? undefined, descripcion: p.nombre, unidad: p.unidad, cantidad: "1", precio: d.moneda === monedaEmpresa && p.precio > 0 ? String(p.precio) : "", descuento: "", stock: p.stock });
  }

  function guardar() {
    const lineas = filas.map(({ producto, sku, descripcion, unidad, cantidad, precio, descuento }) => ({ producto, sku, descripcion, unidad, cantidad, precio, descuento }));
    startTransition(() => enviar({ ...d, cliente: nuevo ? undefined : cliente?.id, nuevo: nuevo ?? undefined, lineas }));
  }

  const celda = (f: Fila, i: number, k: "descripcion" | "unidad" | "cantidad" | "precio" | "descuento", etiqueta: string, extra = "") => {
    const id = `l${f.clave}-${k}`, error = e[`lineas.${i}.${k}`];
    return (
      <div className={extra}>
        <label htmlFor={id} className="mb-1 block text-sm text-gris lg:sr-only">{etiqueta}<span className="sr-only"> de la línea {i + 1}</span></label>
        <input id={id} value={f[k]} onChange={(ev) => editar(f.clave, { [k]: ev.target.value })} autoComplete="off" inputMode={k === "descripcion" || k === "unidad" ? undefined : "decimal"}
          maxLength={k === "descripcion" ? 300 : 20} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-nota` : undefined}
          className={clases(estiloControl, k !== "descripcion" && k !== "unidad" && "text-right tabular-nums")} />
        {error && <p id={`${id}-nota`} className="mt-1 text-sm text-rojo">{error}</p>}
      </div>
    );
  };

  // onSubmit en vez de action: React vacía el formulario tras cada action y se perdería lo escrito al fallar.
  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) guardar(); }} className="space-y-6">
      <div ref={aviso}>{estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>

      <Panel titulo="Cliente">
        <div className="p-5">
          {nuevo ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                {([["nombre", "Nombre o razón social"], ["ruc", fiscal], ["contacto", "Persona de contacto"], ["telefono", "Teléfono"], ["correo", "Correo"], ["direccion", "Dirección"]] as const).map(([k, et]) => (
                  <Campo key={k} name={`nuevo-${k}`} etiqueta={et} opcional={k !== "nombre"} value={nuevo[k]} error={e[`nuevo.${k}`]} autoComplete="off" onChange={(ev) => setNuevo({ ...nuevo, [k]: ev.target.value })} />
                ))}
              </div>
              <button type="button" onClick={() => setNuevo(null)} className="mt-4 min-h-11 cursor-pointer text-sm text-rojo underline underline-offset-4">Elegir uno que ya tengo</button>
            </>
          ) : cliente ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p><strong className="font-semibold">{cliente.nombre}</strong>{cliente.detalle && <span className="block text-sm text-gris">{cliente.detalle}</span>}</p>
              <Boton type="button" variante="secundario" onClick={() => setCliente(null)}>Cambiar cliente</Boton>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
              <Buscador id="cliente" etiqueta="Buscar cliente" placeholder="Nombre o identificación fiscal" buscar={buscarClientes} alElegir={setCliente} error={e.cliente}
                vacio="No hay clientes con ese nombre." opcion={(c) => <>{c.nombre}{c.detalle && <span className="block text-sm text-gris">{c.detalle}</span>}</>} />
              <Boton type="button" variante="secundario" onClick={() => setNuevo(NUEVO)} className="sm:mt-[1.6875rem]">Cliente nuevo</Boton>
            </div>
          )}
        </div>
      </Panel>

      <Panel titulo="Qué cotizas">
        <div className="p-5">
          {conInventario && (
            <div className="mb-5 max-w-xl">
              <Buscador id="producto" etiqueta="Agregar de tu inventario" placeholder="Nombre, SKU o código de barras" buscar={buscarProductos} alElegir={elegirProducto} vacio="Ningún producto coincide. Puedes agregarlo como línea libre."
                opcion={(p) => <span className="flex justify-between gap-4"><span>{p.nombre}{p.sku && <span className="block text-sm text-gris">{p.sku}</span>}</span><span className="text-right whitespace-nowrap tabular-nums">{p.precio > 0 ? dinero(p.precio, monedaEmpresa) : "Sin precio"}<span className={clases("block text-sm", p.stock > 0 ? "text-gris" : "text-rojo")}>Stock: {cantidad(p.stock)}</span></span></span>} />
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
              const c = calculo(f);
              return (
                <li key={f.clave} className="grid grid-cols-2 items-start gap-3 border-b border-borde py-4 lg:grid-cols-[1fr_6rem_6.5rem_7.5rem_5rem_7.5rem_2.75rem] lg:py-3">
                  <div className="col-span-2 lg:col-span-1">
                    {celda(f, i, "descripcion", "Descripción")}
                    {f.stock !== undefined && <p className={clases("mt-1 text-sm", c.cantidad > f.stock ? "text-rojo" : "text-gris")}>{c.cantidad > f.stock ? `Solo hay ${cantidad(f.stock)} en stock. Puedes cotizarlo igual.` : `Stock: ${cantidad(f.stock)}`}</p>}
                  </div>
                  {celda(f, i, "cantidad", "Cantidad")}
                  {celda(f, i, "unidad", "Unidad")}
                  {celda(f, i, "precio", "Precio unitario")}
                  {celda(f, i, "descuento", "Descuento %")}
                  <p className="self-center font-medium tabular-nums lg:pt-2.5 lg:self-start lg:text-right"><span className="mr-2 text-sm font-normal text-gris lg:hidden">Importe</span>{dinero(totalLinea(c, d.moneda), d.moneda)}</p>
                  <button type="button" onClick={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))} aria-label={`Quitar la línea ${i + 1}`} className="ml-auto grid size-11 cursor-pointer place-items-center rounded-control text-gris hover:bg-fondo hover:text-rojo"><Trash2 aria-hidden className="size-4" /></button>
                </li>
              );
            })}
          </ul>
          <Boton type="button" variante="secundario" className="mt-4" onClick={() => agregar(VACIA)}>{conInventario ? "Agregar línea libre" : "Agregar línea"}</Boton>
        </div>
        <dl aria-label="Totales" className="ml-auto max-w-sm space-y-1.5 border-t border-borde px-5 py-4 tabular-nums sm:border-t-0">
          <div className="flex justify-between text-gris"><dt>Subtotal</dt><dd>{dinero(t.subtotal, d.moneda)}</dd></div>
          <div className="flex justify-between text-gris"><dt>{d.impuesto || "Impuesto"} ({cantidad(num(d.tasa))} %)</dt><dd>{dinero(t.impuesto, d.moneda)}</dd></div>
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{dinero(t.total, d.moneda)}</dd></div>
        </dl>
      </Panel>

      <Panel titulo="Condiciones">
        <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Selector name="moneda" etiqueta="Moneda" value={d.moneda} onChange={(ev) => poner("moneda", ev.target.value)} ayuda={filas.length ? "Al cambiarla, los precios no se convierten." : undefined}>
            {[...new Set([monedaEmpresa, "USD"])].map((m) => <option key={m}>{m}</option>)}
          </Selector>
          <Selector name="incluido" etiqueta="Tus precios" value={d.incluido ? "si" : "no"} onChange={(ev) => poner("incluido", ev.target.value === "si")}><option value="si">Ya incluyen {d.impuesto || "impuesto"}</option><option value="no">Son más {d.impuesto || "impuesto"}</option></Selector>
          <Campo {...campo("impuesto")} etiqueta="Impuesto" maxLength={20} autoComplete="off" />
          <Campo {...campo("tasa")} etiqueta="Porcentaje" inputMode="decimal" autoComplete="off" ayuda="Escribe 0 si no aplica." />
          <Campo {...campo("vence")} etiqueta="Válida hasta" type="date" min={hoy} />
          <Campo {...campo("asunto")} etiqueta="Asunto" opcional maxLength={160} autoComplete="off" placeholder="Materiales para el segundo piso" className="sm:col-span-1 lg:col-span-3" />
          <Area {...campo("condiciones")} etiqueta="Condiciones para el cliente" opcional maxLength={2000} placeholder="Forma de pago, plazo de entrega, garantía…" className="sm:col-span-2 lg:col-span-4" />
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-4"><Boton disabled={enviando}>{enviando ? "Guardando…" : "Guardar borrador"}</Boton><p className="text-sm text-gris">Podrás revisarlo antes de emitirlo.</p></div>
    </form>
  );
}
