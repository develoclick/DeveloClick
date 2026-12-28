import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { dinero, fechaHora } from "@/lib/formato";
import { exigirApp } from "@/lib/sesion";
import { abrirCaja, cerrarCaja, moverCaja } from "@/modulos/caja/acciones";
import { cierres, estadoCaja, type Cierre, type Totales } from "@/modulos/caja/datos";

export const metadata: Metadata = { title: "Caja" };

function Cuenta({ t, moneda, final = "Debe haber" }: { t: Totales; moneda: string; final?: string }) {
  const filas: [string, number][] = [["Con lo que se abrió", t.opening], ["Ventas en efectivo", t.sales], ["Abonos en efectivo", t.collections], ["Otros ingresos", t.ins], ["Gastos y retiros", -t.outs], ["Devuelto por anulaciones", -t.refunds]];
  return (
    <dl className="space-y-1.5 tabular-nums">
      {filas.filter(([, n], i) => i < 2 || n !== 0).map(([x, n]) => <div key={x} className="flex justify-between gap-4 text-gris"><dt>{x}</dt><dd className="whitespace-nowrap">{dinero(n, moneda)}</dd></div>)}
      <div className="flex justify-between gap-4 border-t border-borde pt-2 text-lg font-semibold"><dt>{final}</dt><dd className="whitespace-nowrap">{dinero(t.expected, moneda)}</dd></div>
      {t.other.filter((x) => x.total !== 0).map((x) => <div key={x.currency} className="flex justify-between gap-4 text-sm text-gris"><dt>Aparte, en {x.currency}</dt><dd className="whitespace-nowrap">{dinero(x.total, x.currency)}</dd></div>)}
    </dl>
  );
}

function Diferencia({ c, moneda }: { c: Cierre; moneda: string }) {
  const n = Math.round((c.counted - c.expected) * 100) / 100;
  if (n === 0) return <span className="font-medium text-verde">Cuadró</span>;
  return <span className={`font-medium ${n < 0 ? "text-rojo" : "text-ambar"}`}>{n < 0 ? "Faltaron" : "Sobraron"} {dinero(Math.abs(n), moneda)}</span>;
}

export default async function PaginaCaja() {
  const { supabase, empresa, puedeEscribir, puedeGestionar } = await exigirApp("ventas");
  const [{ session: s, last_counted: ultimo }, historial] = await Promise.all([estadoCaja(supabase, empresa.id), puedeGestionar ? cierres(supabase, empresa.id) : []]);
  const m = empresa.currency;
  return (
    <>
      <Encabezado titulo="Caja" descripcion={s ? `Abierta el ${fechaHora(s.opened_at)}${s.opened_by_email ? ` por ${s.opened_by_email}` : ""}.` : "Está cerrada. Ábrela al empezar el día y ciérrala contando el dinero."} />
      {!s ? (
        puedeEscribir && (
          <div className="max-w-lg"><Panel titulo="Abrir caja">
            <Formulario accion={abrirCaja} className="p-5">
              <CampoF name="inicial" etiqueta={`Efectivo con el que empiezas (${m})`} inputMode="decimal" autoComplete="off" ayuda={ultimo === null ? "Cuenta el sencillo que dejas para dar vuelto. Puede ser 0." : `En el último cierre se contaron ${dinero(ultimo, m)}.`} />
              <p className="text-sm text-gris">Desde ese momento, cada venta y cada abono en efectivo se suma solo. Lo pagado con tarjeta, transferencia o Yape no entra en la caja.</p>
              <Enviar enviando="Abriendo…">Abrir caja</Enviar>
            </Formulario>
          </Panel></div>
        )
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <div className="space-y-6">
            {s.totals && <Panel titulo="Efectivo ahora"><div className="p-5"><Cuenta t={s.totals} moneda={m} /></div></Panel>}
            <Panel titulo="Gastos, retiros e ingresos">
              {puedeEscribir && (
                <Formulario accion={moverCaja} className="border-b border-borde p-5"><input type="hidden" name="clave" value={randomUUID()} />
                  <div className="grid gap-5 sm:grid-cols-2">
                    <SelectorF name="tipo" etiqueta="Qué pasó" defaultValue="out"><option value="out">Salió dinero</option><option value="in">Entró dinero</option></SelectorF>
                    <CampoF name="importe" etiqueta={`Importe (${m})`} inputMode="decimal" autoComplete="off" />
                  </div>
                  <CampoF name="motivo" etiqueta="Para qué" maxLength={160} autoComplete="off" placeholder="Pasajes, retiro del dueño, sencillo…" />
                  <Enviar variante="secundario" enviando="Anotando…">Anotar</Enviar>
                </Formulario>
              )}
              {s.movements.length ? <ul>{s.movements.map((x) => (
                <li key={x.id} className="flex justify-between gap-4 border-b border-borde px-5 py-3 last:border-0"><span>{x.reason}<span className="block text-sm text-gris">{[fechaHora(x.created_at), x.created_by_email].filter(Boolean).join(", ")}</span></span><span className={`font-medium whitespace-nowrap tabular-nums ${x.type === "out" ? "text-rojo" : "text-verde"}`}>{x.type === "out" ? "−" : "+"}{dinero(x.amount, m)}</span></li>
              ))}</ul> : <p className="p-5 text-gris">Nada anotado en esta caja. Si te equivocas, anota el movimiento contrario.</p>}
            </Panel>
          </div>
          {puedeEscribir && (
            <Panel titulo="Cerrar caja">
              <Formulario accion={cerrarCaja} className="p-5"><input type="hidden" name="id" value={s.id} />
                <CampoF name="contado" etiqueta={`Efectivo que contaste (${m})`} inputMode="decimal" autoComplete="off" ayuda="Cuenta billetes y monedas, incluido el sencillo con el que abriste." />
                <CampoF name="nota" etiqueta="Observación" opcional maxLength={300} autoComplete="off" />
                {!puedeGestionar && <p className="text-sm text-gris">El dueño o un administrador verá si cuadró.</p>}
                <Enviar enviando="Cerrando…" confirmar="¿Cerrar la caja con ese importe? No se puede deshacer.">Cerrar caja</Enviar>
              </Formulario>
            </Panel>
          )}
        </div>
      )}
      {!puedeEscribir && !s && <Aviso tipo="info">Tu rol es de solo lectura: no puedes abrir la caja.</Aviso>}
      {historial.length > 0 && (
        <div className="mt-8"><Panel titulo="Cierres anteriores">
          <ul>{historial.map((c) => (
            <li key={c.id} className="border-b border-borde last:border-0"><details>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3.5 hover:bg-fondo"><span>{fechaHora(c.closed_at)}<span className="block text-sm text-gris">{c.closed_by_email ?? "Cuenta eliminada"}</span></span><span className="text-right tabular-nums"><Diferencia c={c} moneda={m} /><span className="block text-sm text-gris">Contado: {dinero(c.counted, m)}</span></span></summary>
              <div className="max-w-md px-5 pb-5"><p className="mb-3 text-sm text-gris">Abierta el {fechaHora(c.opened_at)}{c.opened_by_email && ` por ${c.opened_by_email}`}.</p><Cuenta t={c} moneda={m} final="Debía haber" />{c.note && <p className="mt-3 text-sm">Observación: {c.note}</p>}</div>
            </details></li>
          ))}</ul>
        </Panel></div>
      )}
    </>
  );
}
