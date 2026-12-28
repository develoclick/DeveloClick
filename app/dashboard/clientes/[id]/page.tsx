import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampoF, Formulario, SelectorF } from "@/componentes/panel/formulario";
import { Encabezado, Panel } from "@/componentes/panel/piezas";
import { Whatsapp } from "@/componentes/panel/whatsapp";
import { BotonEnlace } from "@/componentes/ui/boton";
import { Aviso } from "@/componentes/ui/campo";
import { Enviar } from "@/componentes/ui/enviar";
import { fechaEn } from "@/lib/cotizacion";
import { dinero } from "@/lib/formato";
import { mensajeDeuda } from "@/lib/mensajes";
import { CON_CLIENTES, exigirApp } from "@/lib/sesion";
import { abonarCuenta } from "@/modulos/cobranzas/acciones";
import { listarDeudas, pendientesDe, saldoPorMoneda } from "@/modulos/cobranzas/datos";
import { TablaDeudas } from "@/modulos/cobranzas/tabla";
import { archivarCliente, guardarCliente } from "@/modulos/cotizaciones/acciones";
import { CamposCliente } from "@/modulos/cotizaciones/campos-cliente";
import { leerCliente, listarCotizaciones } from "@/modulos/cotizaciones/datos";
import { TablaCotizaciones } from "@/modulos/cotizaciones/tabla";
import { PAISES } from "@/modulos/organizacion/paises";
import { listarVentas } from "@/modulos/ventas/datos";
import { listaMetodos } from "@/modulos/ventas/metodos";
import { TablaVentas } from "@/modulos/ventas/tabla";

export const metadata: Metadata = { title: "Cliente" };

export default async function PaginaCliente({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, tope } = await exigirApp(...CON_CLIENTES);
  const { id } = await params;
  const c = await leerCliente(supabase, empresa.id, id);
  if (!c) notFound();
  const con = (a: string) => apps.includes(a);
  const [cot, ven, deu, debe] = await Promise.all([
    con("cotizaciones") ? listarCotizaciones(supabase, empresa.id, { cliente: id }, 1, 20) : null,
    con("ventas") ? listarVentas(supabase, empresa.id, { cliente: id }, 1, 20) : null,
    con("cuentas-por-cobrar") ? listarDeudas(supabase, empresa.id, { cliente: id }, 1, 20) : null,
    con("cuentas-por-cobrar") ? pendientesDe(supabase, empresa.id, id) : [],
  ]);
  const verTodas = (ruta: string, total: number) => total > 20 && <Link href={`${ruta}?q=${encodeURIComponent(c.name)}`} className="text-sm text-rojo underline underline-offset-4">Buscar todas</Link>;
  const saldos = saldoPorMoneda(debe), hoy = fechaEn(empresa.country);
  const oculto = <input type="hidden" name="id" value={id} />;
  return (
    <>
      <Encabezado titulo={c.name} volver={{ href: "/dashboard/clientes", texto: "Clientes" }} descripcion={[c.tax_id, c.contact, c.phone, c.email, c.address, c.wholesale && "Precio por mayor"].filter(Boolean).join(" · ")}>
        {puedeEscribir && !c.archived_at && <>
          {con("cuentas-por-cobrar") && !con("ventas") && <BotonEnlace href={`/dashboard/cobranzas/nueva?cliente=${id}`}>Anotar deuda</BotonEnlace>}
          {con("cotizaciones") && <BotonEnlace href={`/dashboard/cotizaciones/nueva?cliente=${id}`} variante={con("ventas") ? "secundario" : "primario"}>Cotizarle</BotonEnlace>}
          {con("ventas") && <BotonEnlace href={`/dashboard/ventas/nueva?cliente=${id}`}>Venderle</BotonEnlace>}
        </>}
      </Encabezado>
      {c.archived_at && <div className="mb-5"><Aviso tipo="info">Este cliente está archivado: no aparece al cotizar ni al vender.</Aviso></div>}
      <div className="space-y-6">
        {c.notes && <Panel titulo="Notas"><p className="px-5 py-4 whitespace-pre-line">{c.notes}</p></Panel>}
        {debe.length > 0 && (
          <Panel titulo={`Debe ${saldos.map(([m, n]) => dinero(n, m)).join(" + ")}`} accion={<Whatsapp telefono={c.phone} pais={empresa.country} texto={mensajeDeuda({ empresa: empresa.name, cliente: c.name, deudas: debe, hoy })}>Recordar por WhatsApp</Whatsapp>}>
            {puedeEscribir && (
              <Formulario accion={abonarCuenta} className="p-5">
                <input type="hidden" name="cliente" value={id} /><input type="hidden" name="clave" value={randomUUID()} />
                <p id="abonar" className="scroll-mt-6 text-sm text-gris">{debe.length > 1 ? `Tiene ${debe.length} deudas. Registra el pago una sola vez: se reparte desde la que vence antes.` : "Registra aquí lo que te paga."}</p>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {saldos.length > 1 ? <SelectorF name="moneda" etiqueta="Moneda">{saldos.map(([m, n]) => <option key={m} value={m}>{m}: debe {dinero(n, m)}</option>)}</SelectorF> : <input type="hidden" name="moneda" value={saldos[0][0]} />}
                  <CampoF name="importe" etiqueta={saldos.length > 1 ? "Importe" : `Importe en ${saldos[0][0]}`} inputMode="decimal" autoComplete="off" />
                  <SelectorF name="metodo" etiqueta="Método de pago" defaultValue="cash">{listaMetodos.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</SelectorF>
                  <CampoF name="referencia" etiqueta="Número de operación" opcional maxLength={80} autoComplete="off" />
                  <CampoF name="fecha" type="date" etiqueta="Cuándo pagó" max={hoy} defaultValue={hoy} />
                </div>
                <Enviar>Registrar pago</Enviar>
              </Formulario>
            )}
          </Panel>
        )}
        {deu && (deu.total > 0 || !ven) && <Panel titulo="Por cobrar" accion={verTodas("/dashboard/cobranzas", deu.total)}>{deu.deudas.length ? <TablaDeudas deudas={deu.deudas} sinCliente /> : <p className="px-5 py-6 text-gris">No te debe nada.</p>}</Panel>}
        {ven && <Panel titulo="Compras" accion={verTodas("/dashboard/ventas", ven.total)}>{ven.ventas.length ? <TablaVentas ventas={ven.ventas} sinCliente /> : <p className="px-5 py-6 text-gris">Todavía no te ha comprado.</p>}</Panel>}
        {cot && <Panel titulo="Cotizaciones" accion={verTodas("/dashboard/cotizaciones", cot.total)}>{cot.cotizaciones.length ? <TablaCotizaciones cotizaciones={cot.cotizaciones} sinCliente /> : <p className="px-5 py-6 text-gris">Todavía no le has cotizado.</p>}</Panel>}
      </div>
      {puedeEscribir && (
        <details className="mt-6 rounded-panel border border-borde bg-white">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Editar datos del cliente</summary>
          <Formulario accion={guardarCliente} className="max-w-3xl px-5 pb-6">{oculto}<CamposCliente c={c} fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} conMayor={con("inventario") && tope === null} /><Enviar>Guardar cambios</Enviar></Formulario>
          <Formulario accion={archivarCliente} className="border-t border-borde px-5 py-5">{oculto}<Enviar variante="secundario" name="archivar" value={c.archived_at ? "no" : "si"}>{c.archived_at ? "Reactivar cliente" : "Archivar cliente"}</Enviar></Formulario>
        </details>
      )}
    </>
  );
}
