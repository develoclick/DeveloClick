import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel, td, th } from "@/componentes/panel/piezas";
import { BotonEnlace, estiloBoton } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Whatsapp } from "@/componentes/panel/whatsapp";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaEn } from "@/lib/cotizacion";
import { cantidad, dinero, fechaHora, fechaLarga, precioUnitario } from "@/lib/formato";
import { mensajeVenta } from "@/lib/mensajes";
import { exigirApp } from "@/lib/sesion";
import { estadoCaja } from "@/modulos/caja/datos";
import { deudaDeVenta } from "@/modulos/cobranzas/datos";
import { ajustesFactura, documentosDeVenta, FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";
import { TIPOS } from "@/modulos/facturacion/comprobante";
import { numeroDe, PanelComprobantes } from "@/modulos/facturacion/panel";
import { CobroVenta } from "@/modulos/links/cobro-venta";
import { linkDeDeuda, urlDePago } from "@/modulos/links/datos";
import { anularVenta } from "@/modulos/ventas/acciones";
import { COBROS, esperaLink, nombreSaldo } from "@/modulos/ventas/cobro";
import { devolucionesDe, leerVenta } from "@/modulos/ventas/datos";
import { FormularioDevolucion } from "@/modulos/ventas/devolucion";
import { PanelExterno } from "@/modulos/ventas/externo";
import { METODOS } from "@/modulos/ventas/metodos";

export const metadata: Metadata = { title: "Venta" };
// Emitir puede esperar a Nubefact más que el límite normal de una petición.
export const maxDuration = 60;

export default async function PaginaVenta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ registrada?: string; vuelto?: string; comprobante?: string; numero?: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, puedeGestionar } = await exigirApp("ventas");
  const [{ id }, { registrada, vuelto, comprobante: pedido, numero }] = await Promise.all([params, searchParams]);
  const x = await leerVenta(supabase, empresa.id, id);
  if (!x) notFound();
  const { venta: v, lineas, pagos } = x;
  const factura = empresa.country === "PE" && v.currency === "PEN" && FACTURACION_ACTIVA;
  const devuelve = puedeGestionar && v.status === "completed" && lineas.some((l) => l.returned_quantity < l.quantity);
  const [deuda, ajustes, documentos, devoluciones, caja] = await Promise.all([
    v.credit > 0 ? deudaDeVenta(supabase, empresa.id, id) : null, factura ? ajustesFactura(supabase, empresa.id) : null, documentosDeVenta(supabase, empresa.id, id),
    v.returned_total > 0 || lineas.some((l) => l.returned_quantity > 0) ? devolucionesDe(supabase, empresa.id, id) : [], devuelve ? estadoCaja(supabase, empresa.id) : null,
  ]);
  const vigente = v.status === "completed";
  const devuelto = !devoluciones.length ? "nada" : lineas.every((l) => l.returned_quantity >= l.quantity) ? "todo" : "parte";
  const linea = new Map(lineas.map((l) => [l.id, l]));
  const conDescuento = lineas.some((l) => l.discount > 0);
  // Solo un comprobante de verdad: uno de prueba no se le manda a un cliente.
  const comprobante = documentos.find((d) => d.status === "accepted" && !d.is_demo && !d.ref_id && (d.link || d.pdf_url));
  const recien = vigente && puedeEscribir && (registrada === "si" || registrada === "antes");
  // Si se eligió boleta o factura al vender, se dice cómo salió.
  const tipo = recien && factura && (pedido === "1" || pedido === "2") ? (Number(pedido) as 1 | 2) : null;
  const emitido = tipo && documentos.findLast((d) => d.type !== 3);
  const salio = emitido && (emitido.status === "accepted" || emitido.status === "sent");
  const externo = v.external_document;
  const cobrable = vigente && deuda && !deuda.canceled_at && deuda.balance > 0 && apps.includes("links-de-pago");
  const link = cobrable ? await linkDeDeuda(supabase, empresa.id, deuda.id) : null;
  const url = link?.state === "pending" ? urlDePago(link.token) : undefined;
  const pagadaDespues = vigente && v.credit > 0 && v.collection === "paid" && devuelto === "nada" && !externo && !documentos.length && puedeEscribir;
  const conDocumento = documentos.some((d) => d.type !== 3 && !["rejected", "voided"].includes(d.status));
  return (
    <>
      {recien && (
        <div className="mb-6"><Aviso tipo="ok">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-base font-semibold">Venta registrada: {dinero(v.total, v.currency)}</p>
              {vuelto && /^\d{1,9}(\.\d{1,2})?$/.test(vuelto) && <p className="mt-0.5 text-base">Entrega de vuelto {dinero(Number(vuelto), v.currency)}</p>}
              {url && <p className="mt-1">Falta cobrarla. Envíale el link de pago a tu cliente.</p>}
              {registrada === "antes" && <p className="mt-1">Ya había llegado en el intento anterior. Revisa que esté como la querías: lo que cambiaste después no se guardó.</p>}
              {salio && <p className="mt-1">{TIPOS[emitido.type]} {numeroDe(emitido)} {emitido.status === "accepted" ? "aceptada por SUNAT" : "enviada; falta que SUNAT la acepte"}.{emitido.is_demo && " Es de prueba, sin valor real."}{emitido.pdf_url && <> <a href={emitido.pdf_url} target="_blank" rel="noreferrer" className="underline underline-offset-4">Abrir el PDF para imprimir</a></>}</p>}
            </div>
            <BotonEnlace href="/dashboard/ventas/nueva">Siguiente venta</BotonEnlace>
          </div>
        </Aviso></div>
      )}
      {tipo && !salio && (
        <div className="mb-6"><Aviso>
          <strong className="font-semibold">La venta quedó registrada, pero la {TIPOS[tipo].toLowerCase()} {emitido?.status === "pending" ? "está sin confirmar" : "no se emitió"}.</strong>{" "}
          {!emitido ? "Revisa la venta y emítela" : emitido.status === "pending" ? "Pulsa «Reintentar», no se duplica," : "Mira el motivo"} en «Comprobante electrónico», en esta misma página.
        </Aviso></div>
      )}
      {recien && numero === "si" && !externo && !conDocumento && <div className="mb-6"><Aviso><strong className="font-semibold">La venta quedó registrada, pero no se guardó el número del comprobante.</strong> Escríbelo en «Comprobante de otro sistema», en esta misma página.</Aviso></div>}
      {pagadaDespues && v.pending_document && ajustes && <div className="mb-6"><Aviso tipo="info"><strong className="font-semibold">Ya está pagada: falta emitir la {TIPOS[v.pending_document].toLowerCase()}.</strong> Hazlo en «Comprobante electrónico», en esta misma página.</Aviso></div>}
      <Encabezado titulo={v.code} volver={{ href: "/dashboard/ventas", texto: "Ventas" }} descripcion={`${fechaHora(v.created_at)}, ${v.created_by_email ?? "cuenta eliminada"}`}>
        {vigente && <Whatsapp telefono={v.customer_data?.phone} pais={empresa.country} archivo={{ url: `/dashboard/ventas/${id}/nota`, nombre: `${v.code}.pdf` }}
          texto={mensajeVenta({ empresa: empresa.name, venta: v, lineas, vence: deuda?.due_on, debe: deuda ? (deuda.canceled_at ? 0 : deuda.balance) : v.credit - v.returned_credit, comprobante, link: url })}>{url ? "Enviar link por WhatsApp" : "Enviar por WhatsApp"}</Whatsapp>}
        <a href={`/dashboard/ventas/${id}/ticket`} target="_blank" className={estiloBoton("secundario")}>Ticket 80 mm</a>
        <a href={`/dashboard/ventas/${id}/nota`} className={estiloBoton("secundario")}>Nota de venta PDF</a>
        {puedeEscribir && !recien && <BotonEnlace href="/dashboard/ventas/nueva" variante="secundario">Nueva venta</BotonEnlace>}
      </Encabezado>
      {!vigente && <div className="mb-5"><Aviso>Anulada el {fechaLarga(v.voided_at!)} por {v.voided_by_email ?? "una cuenta eliminada"}. Motivo: {v.void_reason}</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.9375rem]">
                <thead className="border-b border-borde"><tr>
                  <th scope="col" className={th}>Descripción</th><th scope="col" className={`${th} text-right`}>Cantidad</th><th scope="col" className={`${th} hidden text-right sm:table-cell`}>Precio unitario</th>
                  {conDescuento && <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Desc.</th>}<th scope="col" className={`${th} text-right`}>Importe</th>
                </tr></thead>
                <tbody>{lineas.map((l, i) => (
                  <tr key={i} className="border-b border-borde last:border-0">
                    <td className={td}>{l.description}{l.sku && <span className="block text-sm text-gris">{l.sku}</span>}<span className="block text-sm text-gris sm:hidden">{precioUnitario(l.unit_price, v.currency)}{l.discount > 0 && `, −${cantidad(l.discount)} %`}</span></td>
                    <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{cantidad(l.quantity)} <span className="text-sm text-gris">{l.unit}</span>{l.returned_quantity > 0 && <span className="block text-sm text-ambar">Devolvió {cantidad(l.returned_quantity)}</span>}</td>
                    <td className={`${td} hidden text-right tabular-nums sm:table-cell`}>{precioUnitario(l.unit_price, v.currency)}</td>
                    {conDescuento && <td className={`${td} hidden text-right tabular-nums sm:table-cell`}>{l.discount > 0 ? `${cantidad(l.discount)} %` : "—"}</td>}
                    <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(l.total, v.currency)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <dl aria-label="Totales" className="ml-auto max-w-xs space-y-1.5 px-5 py-4 tabular-nums">
              {v.tax_rate > 0 && <><div className="flex justify-between text-gris"><dt>Subtotal</dt><dd>{dinero(v.subtotal, v.currency)}</dd></div>
                <div className="flex justify-between text-gris"><dt>{v.tax_name} ({cantidad(v.tax_rate)} %)</dt><dd>{dinero(v.tax, v.currency)}</dd></div></>}
              <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{dinero(v.total, v.currency)}</dd></div>
              {v.returned_total > 0 && <><div className="flex justify-between text-ambar"><dt>Devuelto</dt><dd>{dinero(-v.returned_total, v.currency)}</dd></div><div className="flex justify-between font-semibold"><dt>Quedó en</dt><dd>{dinero(Math.round((v.total - v.returned_total) * 100) / 100, v.currency)}</dd></div></>}
            </dl>
          </Panel>
          {devoluciones.length > 0 && <Panel titulo="Devoluciones"><ul>{devoluciones.map((d) => (
            <li key={d.id} className="border-b border-borde px-5 py-3.5 last:border-0">
              <div className="flex justify-between gap-4"><span className="font-medium">{d.code}<span className="block text-sm font-normal text-gris">{[fechaLarga(d.returned_on), d.created_by_email].filter(Boolean).join(", ")}</span></span><span className="font-medium whitespace-nowrap tabular-nums">{dinero(d.total, v.currency)}</span></div>
              <ul className="mt-1.5 text-[0.9375rem]">{d.items.map((i) => { const l = linea.get(i.sale_item_id); return l && <li key={i.sale_item_id}>{cantidad(i.quantity)} {l.unit} de {l.description}{l.moved_stock && l.product_id && <span className="text-sm text-gris">, {i.restocked ? "volvió al stock" : "no volvió al stock"}</span>}</li>; })}</ul>
              <p className="mt-1 text-sm text-gris">{d.refund > 0 ? `Se le entregó ${dinero(d.refund, v.currency)}: ${METODOS[d.method!].toLowerCase()}${d.reference ? `, ${d.reference}` : ""}.` : ""}{d.total > d.refund && ` ${dinero(Math.round((d.total - d.refund) * 100) / 100, v.currency)} se descontó de lo que debía.`} Motivo: {d.reason}</p>
            </li>
          ))}</ul></Panel>}
          {devuelve && (
            <details key={devoluciones.length} className="rounded-panel border border-borde bg-white">
              <summary className="cursor-pointer px-5 py-4 font-semibold">Devolver productos</summary>
              <FormularioDevolucion venta={id} clave={randomUUID()} pais={empresa.country} moneda={v.currency} tasa={v.tax_rate} incluido={v.tax_included} totalVenta={v.total} devuelto={v.returned_total}
                deuda={v.credit === 0 || deuda?.canceled_at ? 0 : (deuda?.balance ?? null)} recibido={v.credit > 0 && !deuda ? null : Math.round((v.paid + (deuda?.paid ?? 0) - v.returned_total + v.returned_credit) * 100) / 100} cajaCerrada={!caja?.session}
                lineas={lineas.map((l) => ({ id: l.id, descripcion: l.description, unidad: l.unit, vendida: l.quantity, devuelta: l.returned_quantity, total: l.total, devueltoTotal: l.returned_total, vuelveAlStock: l.moved_stock && Boolean(l.product_id) }))} />
              {externo && <p className="px-5 pb-5 text-sm text-ambar">El comprobante {externo} se hizo en otro sistema: haz allí la nota de crédito.</p>}
            </details>
          )}
          {v.note && <Panel titulo="Nota interna"><p className="px-5 py-4 whitespace-pre-line">{v.note}</p></Panel>}
        </div>
        <div className="space-y-6">
          <Panel titulo="Cliente"><div className="p-5">{v.customer_id ? <><Link href={`/dashboard/clientes/${v.customer_id}`} className="font-semibold hover:text-rojo">{v.customer_name}</Link><span className="block text-sm text-gris">{[v.customer_data?.tax_id, v.customer_data?.phone].filter(Boolean).join(" · ")}</span></> : <p className="text-gris">Venta sin cliente.</p>}
            {v.quote_id && apps.includes("cotizaciones") && <Link href={`/dashboard/cotizaciones/${v.quote_id}`} className="mt-3 inline-block text-sm text-rojo underline underline-offset-4">Ver la cotización</Link>}</div></Panel>
          <Panel titulo="Pago">
            {vigente && <p className={`px-5 pt-5 font-semibold ${COBROS[v.collection].clase}`}>{COBROS[v.collection].texto}</p>}
            <dl className="space-y-2 p-5 tabular-nums">
              {pagos.map((p) => <div key={p.id} className="flex justify-between gap-4"><dt>{METODOS[p.method]}{p.reference && <span className="block text-sm text-gris">{p.reference}</span>}</dt><dd className="whitespace-nowrap">{dinero(p.amount, v.currency)}</dd></div>)}
              {v.credit > 0 && <div className={`flex justify-between gap-4 ${v.collection === "paid" ? "" : "text-ambar"}`}><dt>{nombreSaldo(v.collection)}</dt><dd className="whitespace-nowrap">{dinero(v.credit, v.currency)}</dd></div>}
              {!pagos.length && v.credit === 0 && <p className="text-gris">Sin importe por cobrar.</p>}
            </dl>
            {deuda?.canceled_at && vigente && <p className="border-t border-borde px-5 py-4 text-sm"><Link href={`/dashboard/cobranzas/${deuda.id}`} className="text-rojo underline underline-offset-4">La deuda se cerró</Link>: ya no se cobra.</p>}
            {deuda && !deuda.canceled_at && vigente && !esperaLink(v.collection) && <p className="border-t border-borde px-5 py-4 text-sm">{deuda.balance > 0 ? <>Falta pagar {dinero(deuda.balance, v.currency)}, hasta el {fechaLarga(deuda.due_on)}. </> : "Ya terminó de pagar. "}<Link href={`/dashboard/cobranzas/${deuda.id}`} className="text-rojo underline underline-offset-4">{deuda.balance > 0 ? "Registrar abono" : "Ver los abonos"}</Link></p>}
            {cobrable && <CobroVenta venta={id} hoy={fechaEn(empresa.country)} vence={fechaEn(empresa.country, 7)} escribe={puedeEscribir} emite={Boolean(ajustes) && !conDocumento && !externo && devuelto === "nada"} documento={v.pending_document}
              link={link && { id: link.id, url: urlDePago(link.token), state: link.state, parte: link.amount === deuda.balance ? null : dinero(link.amount, v.currency) }} />}
            {pagadaDespues && !ajustes && empresa.country === "PE" && <p className="border-t border-borde px-5 py-4 text-sm text-gris">Si haces su boleta o factura en otro sistema, anota abajo el número.</p>}
          </Panel>
          {(factura || documentos.length > 0) && <PanelComprobantes venta={id} vigente={vigente} espera={v.pay_first && !["paid", "closed", "voided"].includes(v.collection)} ajustes={ajustes} documentos={documentos} externo={Boolean(externo)} devuelto={devuelto} escribe={puedeEscribir && factura} gestiona={puedeGestionar && factura} />}
          {(externo || (vigente && puedeEscribir && !conDocumento)) && <PanelExterno venta={id} numero={externo} pais={empresa.country} edita={vigente && puedeEscribir} configurar={factura && !ajustes && vigente && puedeGestionar && !externo} />}
          {puedeGestionar && vigente && devuelto === "nada" && (
            <details className="rounded-panel border border-borde bg-white">
              <summary className="cursor-pointer px-5 py-4 font-medium">Anular la venta</summary>
              <Formulario accion={anularVenta} className="px-5 pb-5"><input type="hidden" name="id" value={id} />
                <p className="text-sm text-gris">{lineas.some((l) => l.moved_stock) ? "Devuelve el stock y deja la venta marcada como anulada." : "La venta queda marcada como anulada."} No se puede deshacer.</p>
                {externo && <p className="text-sm text-ambar">El comprobante {externo} se hizo en otro sistema: anúlalo también allí.</p>}
                <CampoF name="motivo" etiqueta="Motivo" maxLength={300} autoComplete="off" /><Enviar variante="peligro" enviando="Anulando…">Anular venta</Enviar>
              </Formulario>
            </details>
          )}
        </div>
      </div>
    </>
  );
}
