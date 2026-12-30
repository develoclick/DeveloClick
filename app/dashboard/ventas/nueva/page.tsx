import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Aviso } from "@/componentes/ui/campo";
import { Encabezado } from "@/componentes/panel/piezas";
import { fechaEn } from "@/lib/cotizacion";
import { exigirApp } from "@/lib/sesion";
import { comoHallado, leerCliente, leerCotizacion, stockDe } from "@/modulos/cotizaciones/datos";
import { PAISES } from "@/modulos/organizacion/paises";
import { deudaDe } from "@/modulos/ventas/acciones";
import { estadoCaja } from "@/modulos/caja/datos";
import { ajustesFactura, FACTURACION_ACTIVA } from "@/modulos/facturacion/datos";
import { impuestoHabitual, ventaDeCotizacion } from "@/modulos/ventas/datos";
import { listarCuentas } from "@/modulos/links/datos";
import { FormularioVenta } from "@/modulos/ventas/formulario";

export const metadata: Metadata = { title: "Nueva venta" };
// Emitir el comprobante al registrar puede esperar a Nubefact más que el límite normal.
export const maxDuration = 60;

export default async function Nueva({ searchParams }: { searchParams: Promise<{ cliente?: string; cotizacion?: string }> }) {
  const { supabase, usuario, empresa, apps, puedeEscribir, puedeGestionar, tope } = await exigirApp("ventas");
  if (!puedeEscribir) redirect("/dashboard/ventas");
  const p = await searchParams;
  const q = p.cotizacion && apps.includes("cotizaciones") ? await leerCotizacion(supabase, empresa.id, p.cotizacion) : null;
  if (q) {
    const ya = await ventaDeCotizacion(supabase, empresa.id, q.cotizacion.id);
    if (ya) redirect(`/dashboard/ventas/${ya.id}`);
    if (q.cotizacion.state !== "accepted") redirect(`/dashboard/cotizaciones/${q.cotizacion.id}`);
  }
  const idCliente = q?.cotizacion.customer_id ?? p.cliente ?? "";
  const conLink = apps.includes("links-de-pago") && apps.includes("cuentas-por-cobrar");
  const [c, i, stock, caja, ajustes, cuentas] = await Promise.all([leerCliente(supabase, empresa.id, idCliente), q ? q.cotizacion : impuestoHabitual(supabase, empresa), stockDe(supabase, empresa.id, q?.lineas ?? []), estadoCaja(supabase, empresa.id),
    empresa.country === "PE" && FACTURACION_ACTIVA ? ajustesFactura(supabase, empresa.id) : null, conLink ? listarCuentas(supabase, empresa.id) : null]);
  const deuda = c && (await deudaDe(c.id));
  return (
    <>
      <Encabezado titulo={q ? `Vender ${q.cotizacion.code}` : "Nueva venta"} volver={q ? { href: `/dashboard/cotizaciones/${q.cotizacion.id}`, texto: "Volver a la cotización" } : { href: "/dashboard/ventas", texto: "Ventas" }}
        descripcion={q ? "Revisa lo que entregas y registra cómo te pagan." : undefined} />
      {!caja.session && caja.last_counted !== null && <div className="mb-6"><Aviso tipo="info">La caja está cerrada: el efectivo de esta venta no entrará en ningún cierre. <Link href="/dashboard/caja" className="text-rojo underline underline-offset-4">Abrir caja</Link></Aviso></div>}
      <FormularioVenta tope={tope} monedasLink={cuentas && [...new Set(cuentas.map((x) => x.currency))]} configurar={puedeGestionar && !ajustes && empresa.country === "PE" && FACTURACION_ACTIVA} facturacion={ajustes && { prueba: ajustes.is_demo }}
        donde={`dc_venta:${empresa.id}:${usuario.id}:${q?.cotizacion.id ?? c?.id ?? ""}`}
        pais={empresa.country} monedaEmpresa={empresa.currency} fiscal={PAISES.find((x) => x.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"}
        conInventario={apps.includes("inventario")} conCredito={apps.includes("cuentas-por-cobrar")} hoy={fechaEn(empresa.country)}
        inicial={{
          clave: randomUUID(), cotizacion: q?.cotizacion.id, cliente: c && comoHallado(c), deuda,
          moneda: q?.cotizacion.currency ?? empresa.currency, impuesto: i.tax_name, tasa: String(i.tax_rate), incluido: i.tax_included, vence: fechaEn(empresa.country, 30), vale: fechaEn(empresa.country, 7),
          lineas: (q?.lineas ?? []).map((l) => ({
            producto: l.product_id ?? undefined, sku: l.sku ?? undefined, descripcion: l.description, unidad: l.unit, cantidad: String(l.quantity), precio: String(l.unit_price),
            descuento: l.discount ? String(l.discount) : "", ...(l.product_id ? stock.get(l.product_id) : undefined), aprobado: { neto: l.unit_price * (1 - l.discount / 100), unidad: l.unit },
            manual: true, // el precio cotizado se respeta
          })),
        }}
      />
    </>
  );
}
