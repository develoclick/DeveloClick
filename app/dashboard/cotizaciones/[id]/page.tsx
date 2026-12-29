import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoF, Formulario } from "@/componentes/panel/formulario";
import { Encabezado, Panel, td, th } from "@/componentes/panel/piezas";
import { BotonEnlace, estiloBoton } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Whatsapp } from "@/componentes/panel/whatsapp";
import { Enviar } from "@/componentes/ui/enviar";
import { cantidad, dinero, fechaCorta, fechaLarga, precioUnitario } from "@/lib/formato";
import { mensajeCotizacion } from "@/lib/mensajes";
import { exigirApp } from "@/lib/sesion";
import { cambiarEstado, copiarCotizacion, eliminarBorrador, guardarSeguimiento } from "@/modulos/cotizaciones/acciones";
import { leerCliente, leerCotizacion, stockDe, versiones } from "@/modulos/cotizaciones/datos";
import { ESTADOS } from "@/modulos/cotizaciones/estados";
import { EtiquetaCotizacion } from "@/modulos/cotizaciones/tabla";
import { ventaDeCotizacion } from "@/modulos/ventas/datos";

export const metadata: Metadata = { title: "Cotización" };

export default async function PaginaCotizacion({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa, apps, puedeEscribir } = await exigirApp("cotizaciones");
  const { id } = await params;
  const x = await leerCotizacion(supabase, empresa.id, id);
  if (!x) notFound();
  const { cotizacion: c, lineas } = x;
  const [cliente, otras, stock] = await Promise.all([c.customer_data ?? leerCliente(supabase, empresa.id, c.customer_id), versiones(supabase, empresa.id, c), stockDe(supabase, empresa.id, lineas)]);
  const borrador = c.state === "draft", enviada = c.state === "sent" || c.state === "expired", cerrada = c.state === "accepted" || c.state === "rejected";
  const conVentas = apps.includes("ventas");
  const venta = conVentas && c.state === "accepted" ? await ventaDeCotizacion(supabase, empresa.id, id) : null;
  const oculto = <input type="hidden" name="id" value={id} />;
  const conDescuento = lineas.some((l) => l.discount > 0);

  return (
    <>
      <Encabezado titulo={c.code ?? (c.number ? `Borrador de la versión ${c.version}` : "Borrador")} volver={{ href: "/dashboard/cotizaciones", texto: "Cotizaciones" }} descripcion={c.subject}>
        {borrador && puedeEscribir && <BotonEnlace href={`/dashboard/cotizaciones/${id}/editar`} variante="secundario">Editar</BotonEnlace>}
        {c.state === "sent" && <Whatsapp telefono={cliente?.phone} pais={empresa.country} archivo={{ url: `/dashboard/cotizaciones/${id}/pdf`, nombre: `${c.code}.pdf` }} texto={mensajeCotizacion({ empresa: empresa.name, cotizacion: c, lineas })}>Enviar por WhatsApp</Whatsapp>}
        <a href={`/dashboard/cotizaciones/${id}/pdf`} className={estiloBoton(borrador ? "secundario" : "primario")}>{borrador ? "PDF de borrador" : "Descargar PDF"}</a>
      </Encabezado>
      {c.state === "replaced" && <div className="mb-5"><Aviso tipo="info">Esta versión fue reemplazada. Se conserva para consulta.</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel>
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-3">
              <div className="sm:col-span-3"><dt className="text-sm text-gris">Cliente</dt><dd className="mt-0.5"><Link href={`/dashboard/clientes/${c.customer_id}`} className="font-semibold hover:text-rojo">{c.customer_name}</Link>
                {cliente && <span className="block text-sm text-gris">{[cliente.tax_id, cliente.contact, cliente.phone, cliente.email, cliente.address].filter(Boolean).join(" · ")}</span>}</dd></div>
              <div><dt className="text-sm text-gris">Estado</dt><dd className="mt-0.5"><EtiquetaCotizacion estado={c.state} /></dd></div>
              <div><dt className="text-sm text-gris">{c.sent_at ? "Emitida" : "Creada"}</dt><dd className="mt-0.5">{fechaLarga(c.sent_at ?? c.created_at)}</dd></div>
              <div><dt className="text-sm text-gris">Válida hasta</dt><dd className="mt-0.5">{fechaLarga(c.valid_until)}</dd></div>
            </dl>
          </Panel>
          <Panel>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.9375rem]">
                <thead className="border-b border-borde"><tr>
                  <th scope="col" className={th}>Descripción</th><th scope="col" className={`${th} text-right`}>Cantidad</th><th scope="col" className={`${th} hidden text-right sm:table-cell`}>Precio unitario</th>
                  {conDescuento && <th scope="col" className={`${th} hidden text-right sm:table-cell`}>Desc.</th>}<th scope="col" className={`${th} text-right`}>Importe</th>
                </tr></thead>
                <tbody>{lineas.map((l, i) => {
                  const hay = l.product_id ? stock.get(l.product_id)?.stock : undefined;
                  return (
                    <tr key={i} className="border-b border-borde last:border-0">
                      <td className={td}>{l.description}
                        {l.sku && <span className="block text-sm text-gris">{l.sku}</span>}
                        {hay !== undefined && !cerrada && hay < l.quantity && <span className="block text-sm text-rojo">Hoy hay {cantidad(hay)} en stock</span>}
                        <span className="block text-sm text-gris sm:hidden">{precioUnitario(l.unit_price, c.currency)}{l.discount > 0 && `, −${cantidad(l.discount)} %`}</span></td>
                      <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{cantidad(l.quantity)} <span className="text-sm text-gris">{l.unit}</span></td>
                      <td className={`${td} hidden text-right tabular-nums sm:table-cell`}>{precioUnitario(l.unit_price, c.currency)}</td>
                      {conDescuento && <td className={`${td} hidden text-right tabular-nums sm:table-cell`}>{l.discount > 0 ? `${cantidad(l.discount)} %` : "—"}</td>}
                      <td className={`${td} text-right whitespace-nowrap tabular-nums`}>{dinero(l.total, c.currency)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
            <dl aria-label="Totales" className="ml-auto max-w-xs space-y-1.5 px-5 py-4 tabular-nums">
              {c.tax_rate > 0 && <><div className="flex justify-between text-gris"><dt>Subtotal</dt><dd>{dinero(c.subtotal, c.currency)}</dd></div>
                <div className="flex justify-between text-gris"><dt>{c.tax_name} ({cantidad(c.tax_rate)} %)</dt><dd>{dinero(c.tax, c.currency)}</dd></div></>}
              <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd>{dinero(c.total, c.currency)}</dd></div>
            </dl>
          </Panel>
          {c.terms && <Panel titulo="Condiciones"><p className="px-5 py-4 whitespace-pre-line">{c.terms}</p></Panel>}
        </div>

        <div className="space-y-6">
          {puedeEscribir && borrador && (
            <Panel titulo="Emitir">
              <Formulario accion={cambiarEstado} className="p-5">{oculto}<input type="hidden" name="estado" value="sent" />
                <p className="text-sm text-gris">Recibe su número y ya no se edita. Después descargas el PDF y se lo mandas a tu cliente por correo o WhatsApp.</p>
                {c.total === 0 && <p className="text-sm text-ambar">El total es {dinero(0, c.currency)}. Revisa los precios antes de emitir.</p>}
                <Enviar enviando="Emitiendo…" className="w-full">Emitir cotización</Enviar>
              </Formulario>
            </Panel>
          )}
          {puedeEscribir && enviada && (
            <Panel titulo="¿Qué respondió?">
              {c.state === "expired" && <p className="px-5 pt-5 text-sm text-ambar">Venció el {fechaLarga(c.valid_until)}. Crea una nueva versión para renovarla.</p>}
              <Formulario accion={cambiarEstado} className="p-5">{oculto}
                <div className="grid grid-cols-2 gap-3"><Enviar name="estado" value="accepted" enviando="…">Aceptó</Enviar><Enviar name="estado" value="rejected" variante="secundario" enviando="…">Rechazó</Enviar></div>
              </Formulario>
            </Panel>
          )}
          {cerrada && (
            <Panel titulo={ESTADOS[c.state].texto}>
              <div className="p-5"><p className="text-gris">{c.closed_at && `Registrado el ${fechaLarga(c.closed_at)}.`}{c.state === "accepted" && !conVentas && " El stock no se descuenta solo: registra la salida cuando entregues."}</p>
                {venta ? <p className="mt-3">Vendida en <Link href={`/dashboard/ventas/${venta.id}`} className="text-rojo underline underline-offset-4">{venta.code}</Link>.</p>
                  : conVentas && c.state === "accepted" && puedeEscribir && <BotonEnlace href={`/dashboard/ventas/nueva?cotizacion=${id}`} className="mt-3 w-full">Convertir en venta</BotonEnlace>}
                {puedeEscribir && !venta && <Formulario accion={cambiarEstado} className="mt-3">{oculto}<input type="hidden" name="estado" value="sent" /><Enviar variante="secundario">Volver a «Enviada»</Enviar></Formulario>}</div>
            </Panel>
          )}
          {(borrador || enviada) && (puedeEscribir || c.next_action) && (
            <Panel titulo="Seguimiento">
              {puedeEscribir ? (
                <Formulario accion={guardarSeguimiento} className="p-5">{oculto}
                  <CampoF name="accion" etiqueta="Próxima acción" autoComplete="off" maxLength={200} defaultValue={c.next_action ?? ""} placeholder="Llamar para confirmar" />
                  <CampoF name="fecha" type="date" etiqueta="Cuándo" defaultValue={c.next_action_on ?? ""} />
                  <Enviar variante="secundario">Guardar seguimiento</Enviar>
                </Formulario>
              ) : <p className="p-5">{c.next_action}{c.next_action_on && <span className="block text-sm text-gris">{fechaCorta(c.next_action_on)}</span>}</p>}
            </Panel>
          )}
          {otras.length > 0 && <Panel titulo="Otras versiones"><ul>{otras.map((o) => <li key={o.id} className="border-b border-borde last:border-0"><Link href={`/dashboard/cotizaciones/${o.id}`} className="flex justify-between gap-4 px-5 py-3 hover:bg-fondo"><span>Versión {o.version}</span><EtiquetaCotizacion estado={o.state} /></Link></li>)}</ul></Panel>}
          {puedeEscribir && (
            <div className="flex flex-wrap items-start gap-3">
              {(enviada || c.state === "rejected") && <Formulario accion={copiarCotizacion} alIrse="Copia creada. Ya puedes editarla.">{oculto}<Enviar name="version" value="si" variante="secundario" enviando="Creando…">Crear nueva versión</Enviar></Formulario>}
              <Formulario accion={copiarCotizacion} alIrse="Copia creada. Ya puedes editarla.">{oculto}<Enviar variante="secundario" enviando="Duplicando…">Duplicar</Enviar></Formulario>
              {borrador && <Formulario accion={eliminarBorrador} alIrse="Borrador eliminado.">{oculto}<Enviar variante="peligro" enviando="Eliminando…" confirmar="¿Eliminar este borrador? No se puede recuperar.">Eliminar borrador</Enviar></Formulario>}
            </div>
          )}
          {c.created_by_email && <p className="text-sm text-gris">Creada por {c.created_by_email}</p>}
        </div>
      </div>
    </>
  );
}
