"use client";

import { Trash2 } from "lucide-react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { conAviso, notificar } from "@/lib/avisos";
import { Buscador } from "@/componentes/panel/buscador";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Area, Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { totales, totalLinea } from "@/lib/cotizacion";
import { cantidad, dinero } from "@/lib/formato";
import { factorDe, misma, type Tarifa } from "@/lib/precios";
import { leerNumero } from "@/lib/validacion/comun";
import { buscarProductos, type ProductoHallado } from "@/modulos/cotizaciones/acciones";
import { guardarBorrador, leerBorrador } from "@/modulos/ventas/borrador";
import { listaMetodos } from "@/modulos/ventas/metodos";
import { buscarProveedores, registrarCompra, type EstadoCompra, type ProveedorHallado } from "./acciones";
import type { EntradaCompra, LineaCompra, ModoImpuesto, ProveedorNuevo } from "./esquema";

type Fila = LineaCompra & { id: number; tarifa?: Tarifa; costo?: number; stock?: number };
type Datos = Omit<EntradaCompra, "reintento" | "proveedor" | "nuevo" | "lineas"> & { reintento: boolean; proveedor: ProveedorHallado | null; nuevo: ProveedorNuevo | null; lineas: Fila[] };
type Props = {
  clave: string; pais: string; moneda: string; fiscal: string; impuesto: string; modo: ModoImpuesto; tasa: number; hoy: string; vence: string; /** Puede cambiar precios de venta. */ conPrecios: boolean; /** Hay una caja abierta. */ conCaja: boolean;
  proveedor: ProveedorHallado | null; producto: ProductoHallado | null; donde: string;
};
type Resultado = EstadoCompra & { sinConexion?: boolean };

const PROVEEDOR: ProveedorNuevo = { nombre: "", ruc: "", contacto: "", telefono: "", correo: "" };
const deProducto = (p: ProductoHallado, id: number): Fila => ({ id, producto: p.id, nombre: p.nombre, sku: "", codigo: "", unidad: p.tarifa.base, cantidad: "1", precio: "", venta: "", tarifa: p.tarifa, costo: p.costo, stock: p.stock });
/** Se compara lo que viaja, para no marcar como borrador un formulario sin tocar. */
const conAlgo = (d: Datos) => d.lineas.some((l) => l.precio || l.nombre) || Boolean(d.nuevo || d.documento);

async function enviarCompra(previo: Resultado, entrada: EntradaCompra): Promise<Resultado> {
  try {
    const r = await conAviso<Resultado, typeof entrada>(registrarCompra)(previo, entrada);
    if (r.compra) notificar("ok", "Listo, la compra se registró.");
    return r;
  } catch (e) {
    unstable_rethrow(e); // sesión vencida: redirige a la entrada
    notificar("error", "Sin conexión. Tu compra sigue aquí: vuelve a intentarlo.");
    return { ok: false, sinConexion: true };
  }
}

/** Recupera la compra sin terminar de esta pestaña, si la hay. */
export function FormularioCompra(p: Props) {
  const { donde } = p;
  const [v, setV] = useState<{ n: number; b: Datos | null; leido: boolean }>({ n: 0, b: null, leido: false });
  useEffect(() => {
    const b = leerBorrador<Datos>(donde);
    // Solo se puede leer en el navegador, después de hidratar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setV((x) => ({ n: b ? x.n + 1 : x.n, b, leido: true }));
  }, [donde]);
  return <Compra key={v.n} {...p} borrador={v.b} leido={v.leido} alEmpezarDeCero={() => { guardarBorrador(donde, null); setV((x) => ({ n: x.n + 1, b: null, leido: true })); }} />;
}

function Compra({ clave, pais, moneda, fiscal, impuesto, modo, tasa, hoy, vence, conPrecios, conCaja, proveedor, producto, donde, borrador: b, leido, alEmpezarDeCero }: Props & { borrador: Datos | null; leido: boolean; alEmpezarDeCero: () => void }) {
  const router = useRouter();
  const [estado, enviar, pendiente] = useActionState(enviarCompra, {});
  const enviando = pendiente || Boolean(estado.compra);
  const [d, setD] = useState<Datos>(() => b ?? {
    clave, reintento: false, proveedor, nuevo: null, documento: "", fecha: hoy, modo, tasa: String(tasa), nota: "", pago: "todo", metodo: "cash", adelanto: "", referencia: "", vence, caja: false,
    lineas: producto ? [deProducto(producto, 0)] : [],
  });
  const siguiente = useRef(Math.max(-1, ...d.lineas.map((l) => l.id)) + 1);
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje || estado.sinConexion) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);
  useEffect(() => { if (leido && !estado.compra) guardarBorrador(donde, conAlgo(d) ? d : null); }, [leido, estado.compra, donde, d]);
  useEffect(() => {
    if (!estado.compra) return;
    guardarBorrador(donde, null);
    router.push(`/dashboard/compras/${estado.compra}?registrada=${estado.yaEstaba ? "antes" : "si"}`);
  }, [estado, donde, router]);

  const poner = (cambios: Partial<Datos>) => setD((x) => ({ ...x, ...cambios }));
  const editar = (id: number, cambios: Partial<Fila>) => setD((x) => ({ ...x, lineas: x.lineas.map((l) => (l.id === id ? { ...l, ...cambios } : l)) }));
  const agregar = (l: Fila) => setD((x) => ({ ...x, lineas: [...x.lineas, l] }));
  const num = (s: string) => Math.max(0, leerNumero(s, pais) ?? 0);
  const rate = d.modo === "sin" ? 0 : Math.min(100, num(d.tasa)), incluido = d.modo !== "aparte";
  const calculo = (l: Fila) => ({ cantidad: num(l.cantidad), precio: num(l.precio), descuento: 0 });
  const t = totales(d.lineas.map(calculo), rate, incluido, moneda);
  const debe = Math.round((t.total - num(d.adelanto)) * 100) / 100;

  function elegir(p: ProductoHallado) {
    const ya = d.lineas.find((l) => l.producto === p.id && misma(l.unidad, p.tarifa.base));
    if (ya) editar(ya.id, { cantidad: String(num(ya.cantidad) + 1) });
    else agregar(deProducto(p, siguiente.current++));
  }
  /** Lo que queda como costo: por unidad del stock y sin el impuesto que se recupera. */
  function costoDe(l: Fila) {
    const factor = l.tarifa ? factorDe(l.tarifa, l.unidad) : 1, unidades = num(l.cantidad) * (factor ?? 0);
    if (!unidades || !l.precio) return null;
    const neto = totalLinea(calculo(l), moneda) / (incluido ? 1 + rate / 100 : 1) / unidades;
    return { neto, pagado: neto * (1 + rate / 100) };
  }
  const registrar = () => {
    const { proveedor: pr, nuevo, lineas, ...resto } = d;
    poner({ reintento: true });
    startTransition(() => enviar({ ...resto, proveedor: nuevo ? undefined : pr?.id, nuevo: nuevo ?? undefined, lineas: lineas.map(({ producto: x, nombre, sku, codigo, unidad, cantidad: q, precio, venta }) => ({ producto: x, nombre, sku, codigo, unidad, cantidad: q, precio, venta })) }));
  };

  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) registrar(); }} className="space-y-6">
      {b && !estado.mensaje && !estado.sinConexion && (
        <Aviso tipo="info"><div className="flex flex-wrap items-center justify-between gap-x-4"><span>Recuperamos la compra que no terminaste.</span><button type="button" onClick={alEmpezarDeCero} className="min-h-11 cursor-pointer text-rojo underline underline-offset-4">Empezar de cero</button></div></Aviso>
      )}
      <div ref={aviso}>{estado.sinConexion
        ? <Aviso><strong className="font-semibold">No hubo respuesta del servidor.</strong> Tu compra sigue aquí. Revisa tu internet y vuelve a pulsar «Registrar compra»: aunque ya hubiera llegado, no se registra dos veces.</Aviso>
        : estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>

      <Panel titulo="A quién le compraste">
        <div className="space-y-5 p-5">
          {d.nuevo ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Campo name="nuevo-nombre" etiqueta="Nombre o razón social" maxLength={160} autoComplete="off" value={d.nuevo.nombre} error={e["nuevo.nombre"]} onChange={(ev) => poner({ nuevo: { ...d.nuevo!, nombre: ev.target.value } })} />
                <Campo name="nuevo-ruc" etiqueta={fiscal} opcional maxLength={20} autoComplete="off" value={d.nuevo.ruc} error={e["nuevo.ruc"]} onChange={(ev) => poner({ nuevo: { ...d.nuevo!, ruc: ev.target.value } })} />
                <Campo name="nuevo-telefono" type="tel" etiqueta="Teléfono" opcional maxLength={30} autoComplete="off" value={d.nuevo.telefono} error={e["nuevo.telefono"]} onChange={(ev) => poner({ nuevo: { ...d.nuevo!, telefono: ev.target.value } })} />
              </div>
              <button type="button" onClick={() => poner({ nuevo: null })} className="min-h-11 cursor-pointer text-sm text-rojo underline underline-offset-4">Buscar uno que ya existe</button>
            </>
          ) : d.proveedor ? (
            <div className="flex flex-wrap items-center justify-between gap-3"><p><strong className="font-semibold">{d.proveedor.nombre}</strong>{d.proveedor.detalle && <span className="block text-sm text-gris">{d.proveedor.detalle}</span>}</p><Boton type="button" variante="secundario" onClick={() => poner({ proveedor: null })}>Cambiar</Boton></div>
          ) : (
            <div className="max-w-xl">
              <Buscador id="proveedor" etiqueta="Buscar proveedor (opcional)" placeholder={`Nombre o ${fiscal}`} buscar={buscarProveedores} alElegir={(p) => poner({ proveedor: p })} vacio="Ningún proveedor coincide." error={e.proveedor}
                opcion={(p) => <span>{p.nombre}{p.detalle && <span className="block text-sm text-gris">{p.detalle}</span>}</span>} />
              <button type="button" onClick={() => poner({ nuevo: PROVEEDOR })} className="mt-1 min-h-11 cursor-pointer text-sm text-rojo underline underline-offset-4">Crear proveedor nuevo</button>
            </div>
          )}
          <div className="grid gap-5 sm:grid-cols-3">
            <Campo name="fecha" type="date" etiqueta="Fecha de la compra" max={hoy} value={d.fecha} error={e.fecha} onChange={(ev) => poner({ fecha: ev.target.value })} />
            <Campo name="documento" etiqueta="Número de factura o guía" opcional maxLength={40} autoComplete="off" value={d.documento} error={e.documento} onChange={(ev) => poner({ documento: ev.target.value })} />
          </div>
        </div>
      </Panel>

      <Panel titulo="Qué compraste">
        <div className="p-5">
          <div className="mb-6 grid gap-5 sm:grid-cols-[1fr_9rem] lg:max-w-2xl">
            <Selector name="modo" etiqueta="Los precios de la factura" value={d.modo} onChange={(ev) => poner({ modo: ev.target.value as ModoImpuesto })}
              ayuda={d.modo === "sin" ? "Boleta, nota de venta o un régimen que no descuenta el impuesto: todo lo pagado es costo." : `El costo del producto se guarda sin ${impuesto}, porque lo recuperas al declarar.`}>
              <option value="incluido">Ya incluyen {impuesto}</option><option value="aparte">No incluyen {impuesto}: se suma al final</option><option value="sin">No recupero el {impuesto} de esta compra</option>
            </Selector>
            {d.modo !== "sin" && <Campo name="tasa" etiqueta={`${impuesto} %`} inputMode="decimal" autoComplete="off" value={d.tasa} error={e.tasa} onChange={(ev) => poner({ tasa: ev.target.value })} />}
          </div>
          <div className="max-w-xl">
            <Buscador id="producto" etiqueta="Agregar producto" placeholder="Nombre, SKU o código de barras" buscar={buscarProductos} alElegir={elegir} vacio="Ningún producto coincide. Créalo con «Producto nuevo»." error={e.lineas}
              opcion={(p) => <span className="flex justify-between gap-4"><span>{p.nombre}{p.sku && <span className="block text-sm text-gris">{p.sku}</span>}</span><span className="text-right whitespace-nowrap tabular-nums">{p.costo ? dinero(p.costo, moneda) : "Sin costo"}<span className={clases("block text-sm", p.stock > 0 ? "text-gris" : "text-rojo")}>Stock: {cantidad(p.stock)}</span></span></span>} />
          </div>
          <div className="mt-5">
            {d.lineas.map((l, i) => {
              const c = costoDe(l), k = (x: string) => e[`lineas.${i}.${x}`], unidades = l.tarifa?.presentaciones.length ? [l.tarifa.base, ...l.tarifa.presentaciones.map((p) => p.nombre)] : null;
              const base = l.tarifa?.base ?? (l.unidad || "unidad"), factor = l.tarifa ? factorDe(l.tarifa, l.unidad) : 1;
              const precioVenta = l.venta ? num(l.venta) : l.tarifa?.precio ?? 0, cambio = c && l.costo ? c.neto - l.costo : 0;
              const campo = (x: "nombre" | "sku" | "codigo" | "unidad" | "cantidad" | "precio" | "venta", etiqueta: string, numerico = false, extra: { opcional?: boolean; placeholder?: string } = {}) => (
                <Campo name={`l${l.id}-${x}`} etiqueta={etiqueta} value={l[x]} error={k(x)} autoComplete="off" inputMode={numerico ? "decimal" : undefined} maxLength={x === "nombre" ? 160 : x === "unidad" ? 20 : 60} onChange={(ev) => editar(l.id, { [x]: ev.target.value })} {...extra} />
              );
              return (
                <div key={l.id} role="group" aria-label={l.nombre || `Producto nuevo, línea ${i + 1}`} className="border-t border-borde py-5">
                  <div className="flex items-start justify-between gap-3">
                    {l.producto ? <p className="pt-2 font-semibold">{l.nombre}<span className="block text-sm font-normal text-gris">Stock: {cantidad(l.stock ?? 0)} {base}</span></p>
                      : <div className="grid flex-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">{campo("nombre", "Producto nuevo")}{campo("sku", "SKU", false, { opcional: true })}{campo("codigo", "Código de barras", false, { opcional: true })}</div>}
                    <button type="button" onClick={() => poner({ lineas: d.lineas.filter((x) => x.id !== l.id) })} aria-label={`Quitar ${l.nombre || `la línea ${i + 1}`}`} className={clases("grid size-11 shrink-0 cursor-pointer place-items-center rounded-control text-gris hover:bg-fondo hover:text-rojo", !l.producto && "mt-[1.6875rem]")}><Trash2 aria-hidden className="size-4" /></button>
                  </div>
                  <div className="mt-3 grid grid-cols-2 items-start gap-3 lg:grid-cols-[7rem_9rem_1fr_1fr_8rem]">
                    {campo("cantidad", "Cantidad", true)}
                    {unidades ? <Selector name={`l${l.id}-unidad`} etiqueta="Unidad" value={l.unidad} error={k("unidad")} onChange={(ev) => editar(l.id, { unidad: ev.target.value, precio: "" })}>{unidades.map((x) => <option key={x}>{x}</option>)}</Selector> : l.producto ? <div><p className="mb-1.5 text-sm font-medium">Unidad</p><p className="py-2.5">{l.unidad}</p></div> : campo("unidad", "Unidad")}
                    {campo("precio", `Costo por ${l.unidad || "unidad"}`, true)}
                    {conPrecios && campo("venta", `Vender cada ${base} a`, true, { placeholder: l.tarifa?.precio ? `Sigue en ${l.tarifa.precio}` : undefined })}
                    <p className="text-right font-medium tabular-nums max-lg:col-span-2"><span className="mb-1.5 block text-sm font-normal text-gris">Importe</span><span className="block py-2.5 max-lg:py-0">{dinero(totalLinea(calculo(l), moneda), moneda)}</span></p>
                  </div>
                  {c && c.neto > 0 && (
                    <p className="mt-2 text-sm text-gris">
                      {factor !== null && factor !== 1 && `Entran ${cantidad(num(l.cantidad) * factor)} ${base}. `}Costo por {base}: <strong className="font-medium text-navy">{dinero(c.neto, moneda)}</strong>
                      {l.costo ? Math.abs(cambio) < 0.005 ? ", igual que antes." : <>, antes {dinero(l.costo, moneda)} <span className={cambio > 0 ? "text-ambar" : "text-verde"}>({cambio > 0 ? "sube" : "baja"} {cantidad(Math.round(Math.abs(cambio / l.costo) * 1000) / 10)} %)</span>.</> : "."}
                    </p>
                  )}
                  {c && precioVenta > 0 && precioVenta < c.pagado && <p role="status" className="mt-1 text-sm font-medium text-ambar">Lo vendes a {dinero(precioVenta, moneda)} y te cuesta {dinero(c.pagado, moneda)}{rate > 0 && ` con ${impuesto}`}.</p>}
                </div>
              );
            })}
          </div>
          <Boton type="button" variante="secundario" className="w-full sm:w-auto" onClick={() => agregar({ id: siguiente.current++, nombre: "", sku: "", codigo: "", unidad: "unidad", cantidad: "1", precio: "", venta: "" })}>Producto nuevo</Boton>
        </div>
        <dl aria-label="Totales" className="ml-auto max-w-sm space-y-1.5 border-t border-borde px-5 py-4 tabular-nums sm:border-t-0">
          {rate > 0 && <><div className="flex justify-between text-gris"><dt>Subtotal</dt><dd>{dinero(t.subtotal, moneda)}</dd></div><div className="flex justify-between text-gris"><dt>{impuesto} ({cantidad(rate)} %)</dt><dd>{dinero(t.impuesto, moneda)}</dd></div></>}
          <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{dinero(t.total, moneda)}</dd></div>
        </dl>
      </Panel>

      <Panel titulo="Cómo la pagas">
        <div className="space-y-5 p-5">
          <fieldset><legend className="sr-only">Cómo la pagas</legend>
            <div className="flex flex-wrap gap-2">{([["todo", "Ya la pagué toda"], ["credito", "Queda un saldo por pagar"]] as const).map(([v, x]) => (
              <label key={v} className={clases("flex min-h-11 cursor-pointer items-center rounded-control border px-4 text-[0.9375rem] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy", d.pago === v ? "border-navy bg-navy text-white" : "border-borde-fuerte hover:border-navy")}>
                <input type="radio" name="pago" value={v} checked={d.pago === v} onChange={() => poner({ pago: v })} className="sr-only" />{x}
              </label>
            ))}</div>
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-3">
            {d.pago === "credito" && <>
              <Campo name="vence" type="date" etiqueta="Pagar hasta" min={d.fecha} value={d.vence} error={e.vence} onChange={(ev) => poner({ vence: ev.target.value })} />
              <Campo name="adelanto" etiqueta="Cuánto pagaste ya" opcional inputMode="decimal" autoComplete="off" value={d.adelanto} error={e.adelanto} ayuda={debe > 0 ? `Quedas debiendo ${dinero(debe, moneda)}.` : undefined} onChange={(ev) => poner({ adelanto: ev.target.value })} />
            </>}
            {(d.pago === "todo" || num(d.adelanto) > 0) && <>
              <Selector name="metodo" etiqueta="Método de pago" value={d.metodo} onChange={(ev) => poner({ metodo: ev.target.value })}>{listaMetodos.map(([v, x]) => <option key={v} value={v}>{x}</option>)}</Selector>
              {d.metodo !== "cash" && <Campo name="referencia" etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" value={d.referencia} onChange={(ev) => poner({ referencia: ev.target.value })} />}
            </>}
          </div>
          {conCaja && d.metodo === "cash" && (d.pago === "todo" || num(d.adelanto) > 0) && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={d.caja} onChange={(ev) => poner({ caja: ev.target.checked })} className="size-5 accent-navy" />El dinero salió de la caja abierta: anótalo también ahí</label>
          )}
          <Area name="nota" etiqueta="Nota" opcional rows={2} maxLength={500} value={d.nota} onChange={(ev) => poner({ nota: ev.target.value })} />
        </div>
      </Panel>
      <Boton ocupado={enviando} className="w-full sm:w-auto">{enviando ? "Registrando…" : "Registrar compra"}</Boton>
    </form>
  );
}
