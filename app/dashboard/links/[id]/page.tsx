import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Whatsapp } from "@/componentes/panel/whatsapp";
import { Aviso } from "@/componentes/ui/campo";
import { Copiar } from "@/componentes/ui/copiar";
import { Enviar } from "@/componentes/ui/enviar";
import { clases } from "@/lib/clases";
import { fechaEn } from "@/lib/cotizacion";
import { dinero, fechaCorta, fechaHora, fechaLarga } from "@/lib/formato";
import { mensajeLink } from "@/lib/mensajes";
import { exigirApp } from "@/lib/sesion";
import { anularLink, confirmarPago, rechazarAviso } from "@/modulos/links/acciones";
import { leerLink, urlDePago } from "@/modulos/links/datos";
import { ESTADOS } from "@/modulos/links/estados";
import { listaMetodos, METODOS } from "@/modulos/ventas/metodos";

export const metadata: Metadata = { title: "Link de pago" };
// Confirmar puede emitir el comprobante y esperar a Nubefact más que el límite normal.
export const maxDuration = 60;
const enlace = "text-rojo underline underline-offset-4";

export default async function PaginaLink({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, puedeGestionar } = await exigirApp("links-de-pago");
  const { id } = await params;
  const x = await leerLink(supabase, empresa.id, id);
  if (!x) notFound();
  const { link: l, avisos } = x;
  const url = urlDePago(l.token), hoy = fechaEn(empresa.country), importe = dinero(l.amount, l.currency);
  const nuevo = avisos.find((a) => a.status === "new");
  const abierto = l.state !== "paid" && l.state !== "canceled";
  const oculto = <input type="hidden" name="id" value={id} />;
  const conVenta = l.sale_id && apps.includes("ventas");
  const conDeuda = l.receivable_id && apps.includes("cuentas-por-cobrar");
  return (
    <>
      <Encabezado titulo={l.concept} volver={{ href: "/dashboard/links", texto: "Links de pago" }} descripcion={l.customer_name}>
        {l.state === "pending" && <>
          <Copiar texto={url}>Copiar link</Copiar>
          <Whatsapp telefono={l.customer_phone} pais={empresa.country} texto={mensajeLink({ empresa: empresa.name, cliente: l.customer_name, link: l, url })}>Enviar por WhatsApp</Whatsapp>
        </>}
      </Encabezado>
      {l.state === "outdated" && <div className="mb-5"><Aviso tipo="info">Este link ya no se puede pagar: la deuda se canceló o ahora falta menos que {importe}. Anúlalo y crea otro por lo que queda.</Aviso></div>}
      {l.state === "canceled" && <div className="mb-5"><Aviso tipo="info">Anulado el {fechaLarga(l.canceled_at!)}. Motivo: {l.cancel_reason}</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel>
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-3">
              <div><dt className="text-sm text-gris">Importe</dt><dd className="mt-0.5 text-2xl font-semibold tabular-nums">{importe}</dd></div>
              <div><dt className="text-sm text-gris">Estado</dt><dd className={clases("mt-0.5 font-medium", ESTADOS[l.state].clase)}>{ESTADOS[l.state].texto}</dd></div>
              <div><dt className="text-sm text-gris">Vale hasta</dt><dd className="mt-0.5">{fechaLarga(l.expires_on)}</dd></div>
              {l.paid_on && <div><dt className="text-sm text-gris">Pagó</dt><dd className="mt-0.5">{fechaCorta(l.paid_on)}, {METODOS[l.paid_method!]}{l.paid_reference && <span className="block text-sm text-gris">Operación {l.paid_reference}</span>}</dd></div>}
              {l.confirmed_by_email && <div><dt className="text-sm text-gris">Lo confirmó</dt><dd className="mt-0.5 break-all">{l.confirmed_by_email}</dd></div>}
              <div><dt className="text-sm text-gris">Creado</dt><dd className="mt-0.5">{fechaCorta(l.created_at)}{l.created_by_email && <span className="block text-sm break-all text-gris">{l.created_by_email}</span>}</dd></div>
              {(l.customer_id || conDeuda || conVenta) && <div><dt className="text-sm text-gris">Ver también</dt><dd className="mt-0.5 flex gap-4">{conVenta && <Link href={`/dashboard/ventas/${l.sale_id}`} className={enlace}>Venta</Link>}{l.customer_id && <Link href={`/dashboard/clientes/${l.customer_id}`} className={enlace}>Cliente</Link>}{conDeuda && <Link href={`/dashboard/cobranzas/${l.receivable_id}`} className={enlace}>Deuda</Link>}</dd></div>}
            </dl>
            {l.state === "pending" && <p className="border-t border-borde px-5 py-4 text-sm break-all text-gris">{url} · <a href={url} target="_blank" rel="noopener noreferrer" className={enlace}>Ver lo que ve tu cliente</a></p>}
          </Panel>
          <Panel titulo="Avisos de pago">
            {avisos.length ? <ul>{avisos.map((a) => (
              <li key={a.id} className="border-b border-borde px-5 py-4 last:border-0">
                <p className="font-medium">{a.payer_name} avisó que pagó a {a.account_label}</p>
                <p className="text-sm text-gris">Operación {a.reference} · {a.account_number} · {fechaHora(a.created_at)}</p>
                {a.status === "confirmed" && <p className="text-sm text-verde">Confirmado</p>}
                {a.status === "rejected" && <p className="text-sm text-rojo">No confirmado: {a.reject_reason}</p>}
                {a.repeated && <p className="mt-2 text-sm font-medium text-rojo">Ojo: ese número de operación ya figura en otro cobro. Comprueba que no sea la misma constancia.</p>}
                {a.status === "new" && puedeEscribir && (
                  <details className="mt-2"><summary className="cursor-pointer py-1 text-sm text-gris underline underline-offset-4">El dinero no llegó</summary>
                    <Formulario accion={rechazarAviso} className="mt-2 max-w-sm"><input type="hidden" name="id" value={a.id} /><CampoF id="motivo-aviso" name="motivo" etiqueta="Qué pasó" maxLength={300} autoComplete="off" placeholder="No figura esa operación" ayuda="Lo lee tu cliente en el link, que vuelve a quedar abierto." /><Enviar variante="peligro">Rechazar aviso</Enviar></Formulario></details>
                )}
              </li>
            ))}</ul> : <p className="p-5 text-gris">Cuando tu cliente diga que pagó, aparece aquí con su número de operación.</p>}
          </Panel>
        </div>
        {puedeEscribir && (
          <div className="space-y-6">
            {abierto && l.state !== "outdated" && (
              <Panel titulo="Confirmar el pago">
                <Formulario accion={confirmarPago} className="p-5">{oculto}
                  <p className="text-sm">Hazlo solo si ya viste {importe} en tu cuenta. Un aviso o una captura no son el dinero.</p>
                  <SelectorF name="metodo" etiqueta="Cómo te pagó" defaultValue={nuevo?.method ?? "wallet"}>{listaMetodos.filter(([v]) => v !== "cash").map(([v, t]) => <option key={v} value={v}>{t}</option>)}</SelectorF>
                  <CampoF name="referencia" etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" defaultValue={nuevo?.reference} />
                  <CampoF name="fecha" type="date" etiqueta="Cuándo llegó" max={hoy} defaultValue={hoy} />
                  <Enviar className="w-full" enviando="Confirmando…">Confirmar pago</Enviar>
                  <p className="text-sm text-gris">{l.receivable_id ? conVenta ? "La venta pasa a pagada. Si elegiste boleta o factura, se emite ahora." : "También se registra el abono en su deuda." : "¿Te pagó en efectivo? Anula el link y registra la venta para que entre a tu caja."}</p>
                </Formulario>
              </Panel>
            )}
            {l.state !== "canceled" && !nuevo && (abierto || puedeGestionar) && (l.state === "paid" && l.receivable_id
              ? <p className="text-sm text-gris">¿Se confirmó por error? Anula el abono en {conDeuda ? <Link href={`/dashboard/cobranzas/${l.receivable_id}`} className={enlace}>la deuda</Link> : "la deuda"} y este link se anula con él.</p>
              : <details className="rounded-panel border border-borde bg-white"><summary className="cursor-pointer px-5 py-4 font-medium">Anular el link</summary>
                <Formulario accion={anularLink} className="px-5 pb-5">{oculto}<p className="text-sm text-gris">{l.state === "paid" ? "Para un pago confirmado por error. Deja de contar como cobrado y se conserva el historial." : "Quien lo abra verá que ya no está vigente."}</p><CampoF id="motivo-link" name="motivo" etiqueta="Motivo" maxLength={300} autoComplete="off" /><Enviar variante="peligro" enviando="Anulando…">Anular link</Enviar></Formulario></details>)}
          </div>
        )}
      </div>
    </>
  );
}
