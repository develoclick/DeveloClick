"use client";

import { Trash2 } from "lucide-react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { conAviso, notificar } from "@/lib/avisos";
import { Panel } from "@/componentes/panel/panel";
import { Boton } from "@/componentes/ui/boton";
import { Aviso, Campo, Selector } from "@/componentes/ui/campo";
import { clases } from "@/lib/clases";
import { dinero } from "@/lib/formato";
import type { ClienteHallado } from "@/modulos/cotizaciones/acciones";
import type { ClienteNuevo } from "@/modulos/cotizaciones/esquema";
import { EditorLineas, ElegirCliente, useLineas, type LineaInicial } from "@/modulos/cotizaciones/partes";
import { deudaDe, registrarVenta, type EstadoVenta } from "./acciones";
import { guardarBorrador, leerBorrador, type Borrador, type DatosVenta } from "./borrador";
import type { EntradaVenta, PagoEntrada, TipoElegido } from "./esquema";
import { etiquetaExterno, listaMetodos } from "./metodos";

export type InicialVenta = { clave: string; cotizacion?: string; cliente: ClienteHallado | null; deuda: string | null; moneda: string; impuesto: string; tasa: string; incluido: boolean; vence: string; vale: string; lineas: LineaInicial[] };
const COMPROBANTES: [TipoElegido, string, string][] = [
  ["", "Sin comprobante", "Solo la nota de venta. Puedes emitirlo después, desde la venta."],
  ["2", "Boleta", "Desde S/ 700 necesita el DNI o RUC del cliente."],
  ["1", "Factura", "Necesita un cliente con RUC y dirección."],
];
const opciones = listaMetodos.map(([v, t]) => <option key={v} value={v}>{t}</option>);

function Pastilla({ nombre, valor, elegida, alElegir, children }: { nombre: string; valor: string; elegida: boolean; alElegir: () => void; children: string }) {
  return (
    <label className={clases("flex min-h-11 cursor-pointer items-center rounded-control border px-4 text-[0.9375rem] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy", elegida ? "border-navy bg-navy text-white" : "border-borde-fuerte hover:border-navy")}>
      <input type="radio" name={nombre} value={valor} checked={elegida} onChange={alElegir} className="sr-only" />{children}
    </label>
  );
}

type Props = {
  inicial: InicialVenta; pais: string; monedaEmpresa: string; fiscal: string; conInventario: boolean; conCredito: boolean; hoy: string; tope: number | null;
  /** Monedas con una cuenta donde recibir. Nulo si no puede cobrar con link. */
  monedasLink: string[] | null;
  /** Nulo si la empresa no emite comprobantes electrónicos. */
  facturacion: { prueba: boolean } | null;
  /** Puede conectar Nubefact y todavía no lo hizo. */
  configurar: boolean;
  /** Nombre del borrador en esta pestaña: distinto por empresa, persona y origen de la venta. */
  donde: string;
};
type Resultado = EstadoVenta & { sinConexion?: boolean };

/** Si el servidor no responde, la venta queda en pantalla en vez de perderse en la página de error. */
async function enviarVenta(previo: Resultado, entrada: EntradaVenta): Promise<Resultado> {
  try {
    const r = await conAviso<Resultado, typeof entrada>(registrarVenta)(previo, entrada);
    if (r.venta) notificar("ok", "Listo, la venta se registró.");
    return r;
  } catch (e) {
    unstable_rethrow(e); // sesión vencida: redirige a la entrada
    notificar("error", "Sin conexión. Tu venta sigue aquí: vuelve a intentarlo.");
    return { ok: false, sinConexion: true };
  }
}

/** Recupera la venta sin terminar de esta pestaña, si la hay. */
export function FormularioVenta(p: Props) {
  const { donde } = p;
  const [v, setV] = useState<{ n: number; b: Borrador | null; leido: boolean }>({ n: 0, b: null, leido: false });
  useEffect(() => {
    const b = leerBorrador(donde);
    // Solo se puede leer en el navegador, después de hidratar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setV((x) => ({ n: b ? x.n + 1 : x.n, b, leido: true }));
  }, [donde]);
  return <Venta key={v.n} {...p} borrador={v.b} leido={v.leido} alEmpezarDeCero={() => { guardarBorrador(donde, null); setV((x) => ({ n: x.n + 1, b: null, leido: true })); }} />;
}

function Venta({ inicial, pais, monedaEmpresa, fiscal, conInventario, conCredito, hoy, tope, monedasLink, facturacion, configurar, donde, borrador: b, leido, alEmpezarDeCero }: Props & { borrador: Borrador | null; leido: boolean; alEmpezarDeCero: () => void }) {
  const router = useRouter();
  const [estado, enviar, pendiente] = useActionState(enviarVenta, {});
  const enviando = pendiente || Boolean(estado.venta);
  // Se fija al abrir: la página puede refrescarse y traer otra, y un reintento debe llevar la misma.
  const [claveVenta] = useState(b?.clave ?? inicial.clave);
  const [d, setD] = useState<DatosVenta>(b?.d ?? { moneda: inicial.moneda, impuesto: inicial.impuesto, tasa: inicial.tasa, incluido: inicial.incluido, vence: inicial.vence, nota: "", metodo: "cash", modo: "completo" });
  const [cliente, setCliente] = useState(b ? b.cliente : inicial.cliente);
  const [deuda, setDeuda] = useState(b ? b.deuda : inicial.deuda);
  const [nuevo, setNuevo] = useState<ClienteNuevo | null>(b?.nuevo ?? null);
  const [pagos, setPagos] = useState<(PagoEntrada & { clave: number })[]>(b?.pagos ?? []);
  const [recibe, setRecibe] = useState(b?.recibe ?? "");
  const [intentos, setIntentos] = useState(b?.reintento ? 1 : 0);
  const clave = useRef(Math.max(-1, ...(b?.pagos ?? []).map((p) => p.clave)) + 1);
  const pedido = useRef(0);
  const l = useLineas(b?.lineas ?? inicial.lineas, { pais, moneda: d.moneda, monedaEmpresa, tasa: d.tasa, incluido: d.incluido, conInventario, tope, mayorista: !nuevo && Boolean(cliente?.mayorista) });
  const aviso = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  useEffect(() => { if (estado.mensaje || estado.sinConexion) aviso.current?.scrollIntoView({ block: "center" }); }, [estado]);
  const { filas } = l;
  const conAlgo = filas.some((f) => f.descripcion || f.precio) || Boolean(nuevo) || pagos.length > 0 || cliente?.id !== inicial.cliente?.id;
  useEffect(() => {
    // Antes de leer el borrador anterior, un formulario vacío lo borraría.
    if (!leido || estado.venta) return;
    guardarBorrador(donde, conAlgo ? { clave: claveVenta, reintento: intentos > 0, d, cliente, deuda, nuevo, pagos, recibe, lineas: filas } : null);
  }, [leido, estado.venta, donde, conAlgo, claveVenta, intentos, d, cliente, deuda, nuevo, pagos, recibe, filas]);

  const poner = (cambios: Partial<typeof d>) => setD((x) => ({ ...x, ...cambios }));
  const total = l.totales.total;
  const conComprobante = facturacion && d.moneda === "PEN";
  const tipo: TipoElegido = conComprobante ? d.comprobante ?? "" : "";
  const externo = conComprobante ? "" : (d.externo ?? "").trim();
  const conLink = d.modo === "link" && monedasLink !== null;
  const espera = Boolean(tipo) && conLink && !d.emitirYa;
  const elegido = COMPROBANTES.find(([v]) => v === tipo)!;
  const pagado = pagos.reduce((t, p) => t + l.num(p.importe), 0);
  const falta = Math.round((total - pagado) * 100) / 100;
  const vuelto = Math.round((l.num(recibe) - total) * 100) / 100;

  // Al registrar: el borrador ya no hace falta, y la venta dice cuánto vuelto dar.
  useEffect(() => {
    if (!estado.venta) return;
    guardarBorrador(donde, null);
    const p = new URLSearchParams({ registrada: estado.yaEstaba ? "antes" : "si" });
    if (d.modo === "completo" && d.metodo === "cash" && vuelto > 0) p.set("vuelto", String(vuelto));
    if (tipo && !espera) p.set("comprobante", tipo);
    else if (externo) p.set("numero", "si");
    router.push(`/dashboard/ventas/${estado.venta}?${p}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando llega el resultado
  }, [estado]);

  function elegirCliente(c: ClienteHallado | null) {
    setCliente(c);
    setDeuda(null);
    const mio = ++pedido.current;
    // Si la consulta falla no se bloquea la venta: es solo un aviso.
    if (c) deudaDe(c.id).then((x) => { if (mio === pedido.current) setDeuda(x); }, () => {});
  }
  const nuevoPago = (importe: number) => setPagos((ps) => [...ps, { clave: clave.current++, metodo: "cash", importe: importe > 0 ? String(importe) : "", referencia: "" }]);
  const editarPago = (n: number, cambios: Partial<PagoEntrada>) => setPagos((ps) => ps.map((p) => (p.clave === n ? { ...p, ...cambios } : p)));
  const registrar = () => { setIntentos((n) => n + 1); startTransition(() => enviar({
    clave: claveVenta, reintento: intentos > 0, cotizacion: inicial.cotizacion, cliente: nuevo ? undefined : cliente?.id, nuevo: nuevo ?? undefined, ...d, vale: d.vale ?? inicial.vale, comprobante: tipo, externo,
    pagos: pagos.map(({ metodo, importe, referencia }) => ({ metodo, importe, referencia })), lineas: l.entrada(),
  })); };

  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); if (!enviando) registrar(); }} className="space-y-6 [&_:is(input,select,button,summary)]:scroll-mb-28">
      {b && !estado.mensaje && !estado.sinConexion && (
        <Aviso tipo="info"><div className="flex flex-wrap items-center justify-between gap-x-4"><span>Recuperamos la venta que no terminaste.</span><button type="button" onClick={alEmpezarDeCero} className="min-h-11 cursor-pointer text-rojo underline underline-offset-4">Empezar de cero</button></div></Aviso>
      )}
      <div ref={aviso}>{estado.sinConexion
        ? <Aviso><strong className="font-semibold">No hubo respuesta del servidor.</strong> Tu venta sigue aquí. Revisa tu internet y vuelve a pulsar «Registrar venta»: aunque ya hubiera llegado, no se registra dos veces.</Aviso>
        : estado.mensaje && <Aviso>{estado.mensaje}</Aviso>}</div>
      <Panel titulo="Qué vendes"><EditorLineas l={l} errores={e} impuesto={d.impuesto} avisoStock="Corrige la cantidad o registra la entrada que falta." avisoTope="Pide a un administrador que registre esta venta." /></Panel>
      <Panel titulo="Cliente">
        <div className="p-5">
          <ElegirCliente cliente={cliente} alElegir={elegirCliente} nuevo={nuevo} alCrear={setNuevo} errores={e} fiscal={fiscal} etiqueta="Buscar cliente (opcional)" />
          {cliente && !nuevo && deuda && <div className="mt-4"><Aviso tipo="info">{deuda}</Aviso></div>}
        </div>
      </Panel>

      <Panel titulo="Pago">
        <div className="p-5">
          <fieldset>
            <legend className="sr-only">Cómo paga</legend>
            <div className="mb-5 flex flex-wrap gap-2">
              {([["completo", "Paga todo ahora"], ["partes", conCredito ? "Varios métodos o al crédito" : "Varios métodos"], ...(monedasLink ? [["link", "Cobrar con link"] as const] : [])] as const).map(([v, t]) => (
                <Pastilla key={v} nombre="modo" valor={v} elegida={d.modo === v} alElegir={() => poner({ modo: v })}>{t}</Pastilla>
              ))}
            </div>
          </fieldset>
          {conLink ? (monedasLink.includes(d.moneda) ? (
            <>
              <p>Queda por cobrar <strong className="font-semibold tabular-nums">{dinero(total, d.moneda)}</strong>. Al registrar se crea el link para mandárselo a tu cliente{conInventario && ", y el stock queda descontado"}.</p>
              <Campo name="vale" type="date" min={hoy} etiqueta="El link vale hasta" className="mt-4 max-w-56" value={d.vale ?? inicial.vale} error={e.vence} onChange={(ev) => poner({ vale: ev.target.value })} />
            </>
          ) : <Aviso tipo="info">Falta una cuenta donde recibir {d.moneda}. <a href="/dashboard/links/cuentas" target="_blank" className="text-rojo underline underline-offset-4">Agregar una cuenta</a> y recarga esta página: tu venta se recupera.</Aviso>
          ) : d.modo === "completo" ? (
            <div className="grid gap-5 sm:grid-cols-3">
              <Selector name="metodo" etiqueta="Método de pago" value={d.metodo} onChange={(ev) => poner({ metodo: ev.target.value })}>{opciones}</Selector>
              {d.metodo === "cash" && <Campo name="recibe" etiqueta="Con cuánto paga" opcional inputMode="decimal" autoComplete="off" value={recibe} onChange={(ev) => setRecibe(ev.target.value)}
                ayuda={l.num(recibe) > 0 ? (vuelto >= 0 ? `Vuelto: ${dinero(vuelto, d.moneda)}` : `Faltan ${dinero(-vuelto, d.moneda)}`) : "Para calcular el vuelto. No se guarda."} />}
            </div>
          ) : (
            <>
              <ul className="space-y-4">
                {pagos.map((p, i) => (
                  <li key={p.clave} className="grid items-start gap-3 sm:grid-cols-[1fr_10rem_1fr_2.75rem]">
                    <Selector name={`pago-${p.clave}-metodo`} etiqueta={`Método del pago ${i + 1}`} value={p.metodo} onChange={(ev) => editarPago(p.clave, { metodo: ev.target.value })}>{opciones}</Selector>
                    <Campo name={`pago-${p.clave}-importe`} etiqueta={`Importe del pago ${i + 1}`} inputMode="decimal" autoComplete="off" value={p.importe} error={e[`pagos.${i}.importe`]} onChange={(ev) => editarPago(p.clave, { importe: ev.target.value })} />
                    <Campo name={`pago-${p.clave}-ref`} etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" value={p.referencia} onChange={(ev) => editarPago(p.clave, { referencia: ev.target.value })} />
                    <button type="button" onClick={() => setPagos((ps) => ps.filter((x) => x.clave !== p.clave))} aria-label={`Quitar el pago ${i + 1}`} className="grid size-11 cursor-pointer place-items-center rounded-control text-gris hover:bg-fondo hover:text-rojo sm:mt-[1.6875rem]"><Trash2 aria-hidden className="size-4" /></button>
                  </li>
                ))}
              </ul>
              {pagos.length < 10 && <Boton type="button" variante="secundario" className={pagos.length ? "mt-4" : ""} onClick={() => nuevoPago(falta)}>Agregar pago</Boton>}
              <div className="mt-5 border-t border-borde pt-4" aria-live="polite">
                {falta < 0 ? <p className="text-rojo">Los pagos superan el total por {dinero(-falta, d.moneda)}.</p>
                  : falta === 0 ? <p className="text-verde">Pagado completo.</p>
                  : conCredito ? <p>Queda debiendo <strong className="font-semibold tabular-nums">{dinero(falta, d.moneda)}</strong>. Pasa a Cuentas por cobrar.</p>
                  : <p className="text-rojo">Faltan {dinero(falta, d.moneda)}. Para vender al crédito necesitas Cuentas por cobrar en tu plan.</p>}
              </div>
              {falta > 0 && conCredito && <Campo name="vence" type="date" min={hoy} etiqueta="Debe pagar hasta" className="mt-4 max-w-56" value={d.vence} error={e.vence} onChange={(ev) => poner({ vence: ev.target.value })} />}
            </>
          )}
        </div>
      </Panel>

      <Panel titulo="Comprobante">
        <div className="p-5">
          {conComprobante ? (
            <>
              <fieldset aria-describedby="comprobante-nota">
                <legend className="sr-only">Qué comprobante emites</legend>
                <div className="flex flex-wrap gap-2">
                  {COMPROBANTES.map(([v, t]) => <Pastilla key={v} nombre="comprobante" valor={v} elegida={tipo === v} alElegir={() => poner({ comprobante: v })}>{t}</Pastilla>)}
                </div>
              </fieldset>
              {tipo && conLink && (
                <fieldset className="mt-4">
                  <legend className="mb-2 text-sm font-medium">Cuándo se emite</legend>
                  <div className="flex flex-wrap gap-2">
                    <Pastilla nombre="cuando" valor="pago" elegida={espera} alElegir={() => poner({ emitirYa: false })}>Cuando confirme el pago</Pastilla>
                    <Pastilla nombre="cuando" valor="ya" elegida={!espera} alElegir={() => poner({ emitirYa: true })}>Ahora, ya entregué el producto</Pastilla>
                  </div>
                  {espera
                    ? <p className="mt-2 text-sm text-gris">Es lo normal: tu cliente paga, lo confirmas y sale al contado.</p>
                    : <p className="mt-2 text-sm text-ambar">Se emite sin que te hayan pagado. Úsalo solo si entregas antes de cobrar, y confírmalo con tu contador.</p>}
                </fieldset>
              )}
              <div id="comprobante-nota" className="mt-3 text-sm">
                {e.comprobante ? <p className="text-rojo">{e.comprobante} {cliente && !nuevo && <a href={`/dashboard/clientes/${cliente.id}`} target="_blank" className="underline underline-offset-4">Abrir la ficha del cliente</a>}</p> : <p className="text-gris">{elegido[2]}</p>}
                {tipo && <p className="mt-1 text-gris">{facturacion.prueba ? "Tu cuenta de Nubefact está marcada como de prueba: no tiene valor ante SUNAT." : espera ? "Se envía a SUNAT cuando confirmes el pago. No se puede editar después." : "Se envía a SUNAT al registrar la venta. No se puede editar después."}</p>}
              </div>
            </>
          ) : (
            <>
              <Campo name="externo" etiqueta={etiquetaExterno(pais)} opcional maxLength={40} autoComplete="off" className="max-w-xl" value={d.externo ?? ""} error={e.externo} onChange={(ev) => poner({ externo: ev.target.value })} ayuda="Solo se anota. También puedes escribirlo después, desde la venta." />
              {facturacion && <p className="mt-3 text-sm text-gris">Desde aquí, las boletas y facturas se emiten solo en soles.</p>}
              {configurar && <p className="mt-3 text-sm text-gris">¿Quieres emitirla al vender? <a href="/dashboard/ventas/facturacion" target="_blank" className="text-rojo underline underline-offset-4">Conectar Nubefact</a></p>}
            </>
          )}
        </div>
      </Panel>

      <details className="rounded-panel border border-borde bg-white" open={Boolean(e.impuesto || e.tasa || e.nota) || undefined}>
        <summary className="cursor-pointer px-5 py-4 font-semibold">Moneda, impuesto y nota</summary>
        <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-4">
          <Selector name="moneda" etiqueta="Moneda" value={d.moneda} onChange={(ev) => poner({ moneda: ev.target.value })} ayuda={l.filas.length ? "Al cambiarla, los precios no se convierten." : undefined}>{[...new Set([monedaEmpresa, "USD"])].map((m) => <option key={m}>{m}</option>)}</Selector>
          <Selector name="incluido" etiqueta="Tus precios" value={d.incluido ? "si" : "no"} onChange={(ev) => poner({ incluido: ev.target.value === "si" })}><option value="si">Ya incluyen {d.impuesto || "impuesto"}</option><option value="no">Son más {d.impuesto || "impuesto"}</option></Selector>
          <Campo name="impuesto" etiqueta="Impuesto" maxLength={20} autoComplete="off" value={d.impuesto} error={e.impuesto} onChange={(ev) => poner({ impuesto: ev.target.value })} />
          <Campo name="tasa" etiqueta="Porcentaje" inputMode="decimal" autoComplete="off" value={d.tasa} error={e.tasa} onChange={(ev) => poner({ tasa: ev.target.value })} ayuda="Escribe 0 si no aplica." />
          <Campo name="nota" etiqueta="Nota interna" opcional maxLength={500} autoComplete="off" value={d.nota} error={e.nota} onChange={(ev) => poner({ nota: ev.target.value })} className="sm:col-span-2 lg:col-span-4" />
        </div>
      </details>

      {/* Siempre a la vista: en el celular no hay que bajar para cobrar. */}
      <div className="barra-fija sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-borde-fuerte bg-white px-4 py-3 sm:mx-0 sm:rounded-panel sm:border sm:border-borde sm:px-5">
        <Boton ocupado={enviando} className="w-full sm:w-auto">{enviando ? (tipo && !espera ? "Registrando y emitiendo…" : "Registrando…") : `Registrar venta${tipo && !espera ? `${conLink ? ", crear link" : ""} y emitir ${elegido[1].toLowerCase()}` : conLink ? " y crear link" : ""} de ${dinero(total, d.moneda)}`}</Boton>
        <p className="hidden text-sm text-gris sm:block">{conInventario ? "Descuenta el stock de los productos de tu inventario." : "Una venta registrada no se edita: se anula y se hace otra."}</p>
      </div>
    </form>
  );
}
