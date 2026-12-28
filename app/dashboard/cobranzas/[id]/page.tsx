import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AreaF, CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Whatsapp } from "@/componentes/panel/whatsapp";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaEn } from "@/lib/cotizacion";
import { dinero, fechaCorta, fechaHora, fechaLarga } from "@/lib/formato";
import { mensajeDeuda } from "@/lib/mensajes";
import { exigirApp } from "@/lib/sesion";
import { anotarGestion, anularAbono, cancelarDeuda, registrarAbono } from "@/modulos/cobranzas/acciones";
import { leerDeuda } from "@/modulos/cobranzas/datos";
import { linkDeDeuda, urlDePago } from "@/modulos/links/datos";
import { EstadoDeEsta } from "@/modulos/cobranzas/tabla";
import { listaMetodos, METODOS } from "@/modulos/ventas/metodos";

export const metadata: Metadata = { title: "Deuda" };

export default async function PaginaDeuda({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, puedeGestionar } = await exigirApp("cuentas-por-cobrar");
  const { id } = await params;
  const x = await leerDeuda(supabase, empresa.id, id);
  if (!x) notFound();
  const { deuda: d, abonos, gestiones } = x;
  const hoy = fechaEn(empresa.country);
  const conLinks = d.pending && apps.includes("links-de-pago");
  const link = conLinks ? await linkDeDeuda(supabase, empresa.id, id) : null;
  const recordatorio = d.pending ? mensajeDeuda({ empresa: empresa.name, cliente: d.customer_name, deudas: [d], hoy, link: link?.state === "pending" && link.amount === d.balance ? urlDePago(link.token) : undefined }) : null;
  const telefono = d.customer_phone?.replace(/[^\d+]/g, "");
  const oculto = <input type="hidden" name="id" value={id} />;
  return (
    <>
      <Encabezado titulo={d.customer_name} volver={{ href: "/dashboard/cobranzas", texto: "Cuentas por cobrar" }} descripcion={d.concept}>
        {link ? <BotonEnlace href={`/dashboard/links/${link.id}`} variante="secundario">{link.state === "reported" ? "Pago por confirmar" : "Ver link de pago"}</BotonEnlace>
          : conLinks && puedeEscribir && <BotonEnlace href={`/dashboard/links/nuevo?deuda=${id}`} variante="secundario">Crear link de pago</BotonEnlace>}
        {recordatorio && <Whatsapp telefono={d.customer_phone} pais={empresa.country} texto={recordatorio}>Recordar por WhatsApp</Whatsapp>}
      </Encabezado>
      {d.canceled_at && <div className="mb-5"><Aviso tipo="info">Cancelada el {fechaLarga(d.canceled_at)}. Motivo: {d.cancel_reason}</Aviso></div>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Panel>
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-3">
              <div><dt className="text-sm text-gris">Falta pagar</dt><dd className="mt-0.5 text-2xl font-semibold tabular-nums">{dinero(d.balance, d.currency)}</dd></div>
              <div><dt className="text-sm text-gris">Deuda inicial</dt><dd className="mt-0.5 tabular-nums">{dinero(d.amount, d.currency)}</dd></div>
              <div><dt className="text-sm text-gris">Estado</dt><dd className="mt-0.5"><EstadoDeEsta d={d} /></dd></div>
              <div><dt className="text-sm text-gris">Debe pagar hasta</dt><dd className="mt-0.5">{fechaLarga(d.due_on)}</dd></div>
              <div><dt className="text-sm text-gris">Teléfono</dt><dd className="mt-0.5">{telefono ? <a href={`tel:${telefono}`} className="text-rojo underline underline-offset-4">{d.customer_phone}</a> : <span className="text-gris">Sin teléfono</span>}</dd></div>
              <div><dt className="text-sm text-gris">Ver también</dt><dd className="mt-0.5 flex flex-wrap gap-x-4"><Link href={`/dashboard/clientes/${d.customer_id}`} className="text-rojo underline underline-offset-4">Cliente</Link>{d.sale_id && apps.includes("ventas") && <Link href={`/dashboard/ventas/${d.sale_id}`} className="text-rojo underline underline-offset-4">Venta</Link>}</dd></div>
            </dl>
          </Panel>
          <Panel titulo="Abonos">
            {abonos.length ? <ul>{abonos.map((a) => (
              <li key={a.id} className="border-b border-borde px-5 py-3.5 last:border-0">
                <div className="flex justify-between gap-4"><span>{fechaCorta(a.paid_on)}, {METODOS[a.method]}<span className="block text-sm text-gris">{[a.reference, a.created_by_email].filter(Boolean).join(" · ")}</span></span><span className={`whitespace-nowrap tabular-nums ${a.voided_at ? "text-gris line-through" : "font-medium"}`}>{dinero(a.amount, d.currency)}</span></div>
                {a.voided_at ? <p className="text-sm text-rojo">Anulado: {a.void_reason}</p> : puedeGestionar && !d.canceled_at && (
                  <details><summary className="cursor-pointer py-1 text-sm text-gris underline underline-offset-4">Anular abono</summary>
                    <Formulario accion={anularAbono} className="mt-2 max-w-sm"><input type="hidden" name="id" value={a.id} /><CampoF id={`motivo-${a.id}`} name="motivo" etiqueta="Motivo" maxLength={300} autoComplete="off" /><Enviar variante="peligro" enviando="Anulando…">Anular este abono</Enviar></Formulario></details>
                )}
              </li>
            ))}</ul> : <p className="p-5 text-gris">Todavía no abonó nada.</p>}
          </Panel>
          <Panel titulo="Gestiones">
            {gestiones.length ? <ul>{gestiones.map((g) => (
              <li key={g.id} className="border-b border-borde px-5 py-3.5 last:border-0"><p className="whitespace-pre-line">{g.note}</p>
                {g.new_due_on && <p className="text-sm">Nueva fecha de pago: {fechaCorta(g.new_due_on)} (era {fechaCorta(g.old_due_on!)}).</p>}
                <p className="text-sm text-gris">{fechaHora(g.created_at)}{g.created_by_email && `, ${g.created_by_email}`}{g.next_contact_on && `. Volver a llamar el ${fechaCorta(g.next_contact_on)}`}</p></li>
            ))}</ul> : <p className="p-5 text-gris">Anota qué te respondió cada vez que cobras. Así cualquiera del equipo puede seguir.</p>}
          </Panel>
        </div>
        {puedeEscribir && d.pending && (
          <div className="space-y-6">
            <Panel titulo="Registrar abono">
              <Formulario accion={registrarAbono} className="p-5">{oculto}<input type="hidden" name="clave" value={randomUUID()} />
                <CampoF name="importe" etiqueta={`Importe en ${d.currency}`} inputMode="decimal" autoComplete="off" ayuda={`Falta ${dinero(d.balance, d.currency)}.`} />
                <SelectorF name="metodo" etiqueta="Método de pago" defaultValue="cash">{listaMetodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</SelectorF>
                <CampoF name="referencia" etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" />
                <CampoF name="fecha" type="date" etiqueta="Cuándo pagó" min={d.issued_on} max={hoy} defaultValue={hoy} />
                <Enviar className="w-full">Registrar abono</Enviar>
                <p className="text-sm text-gris">¿Paga varias deudas juntas? <Link href={`/dashboard/clientes/${d.customer_id}#abonar`} className="text-rojo underline underline-offset-4">Abona a toda su cuenta</Link>.</p>
              </Formulario>
            </Panel>
            <Panel titulo="Anotar gestión">
              <Formulario accion={anotarGestion} className="p-5">{oculto}
                <AreaF name="nota" etiqueta="Qué te respondió" rows={3} maxLength={500} placeholder="Paga la mitad el viernes" />
                <CampoF name="llamar" type="date" etiqueta="Volver a llamar" opcional min={hoy} />
                <CampoF name="vence" type="date" etiqueta="Nueva fecha de pago" opcional min={hoy} ayuda="Solo si acordaron otra. Queda registrada la anterior." />
                <Enviar variante="secundario">Guardar gestión</Enviar>
              </Formulario>
            </Panel>
            {puedeGestionar && !d.sale_id && (
              <details className="rounded-panel border border-borde bg-white"><summary className="cursor-pointer px-5 py-4 font-medium">Cancelar la deuda</summary>
                <Formulario accion={cancelarDeuda} className="px-5 pb-5">{oculto}<p className="text-sm text-gris">Para una deuda mal anotada o que ya no cobrarás. Sale de los totales y se conserva el historial.</p><CampoF id="motivo-deuda" name="motivo" etiqueta="Motivo" maxLength={300} autoComplete="off" /><Enviar variante="peligro" enviando="Cancelando…">Cancelar deuda</Enviar></Formulario></details>
            )}
          </div>
        )}
      </div>
    </>
  );
}
