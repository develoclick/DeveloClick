import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Encabezado } from "@/componentes/panel/piezas";
import { fechaEn } from "@/lib/cotizacion";
import { precioDe } from "@/lib/precios";
import { exigirApp } from "@/lib/sesion";
import { comoHallado, leerCliente, leerCotizacion, stockDe } from "@/modulos/cotizaciones/datos";
import { FormularioCotizacion } from "@/modulos/cotizaciones/formulario";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Editar cotización" };

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, tope } = await exigirApp("cotizaciones");
  const { id } = await params;
  const x = await leerCotizacion(supabase, empresa.id, id);
  if (!x) notFound();
  const { cotizacion: q, lineas } = x;
  if (!puedeEscribir || q.state !== "draft") redirect(`/dashboard/cotizaciones/${id}`);
  const [c, stock] = await Promise.all([leerCliente(supabase, empresa.id, q.customer_id), stockDe(supabase, empresa.id, lineas)]);
  const precioDeLista = (l: (typeof lineas)[number]) => { const t = l.product_id && q.currency === empresa.currency && stock.get(l.product_id)?.tarifa; return t ? precioDe(t, l.unit, l.quantity, Boolean(c?.wholesale)).precio : null; };
  return (
    <>
      <Encabezado titulo={q.number ? `Versión ${q.version} de la cotización ${q.number}` : "Editar borrador"} volver={{ href: `/dashboard/cotizaciones/${id}`, texto: "Volver a la cotización" }}
        descripcion={q.number ? "La versión anterior sigue vigente hasta que emitas esta." : undefined} />
      <FormularioCotizacion tope={tope}
        pais={empresa.country} monedaEmpresa={empresa.currency} fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"}
        conInventario={apps.includes("inventario")} hoy={fechaEn(empresa.country)}
        inicial={{
          id, cliente: c && comoHallado(c),
          asunto: q.subject ?? "", moneda: q.currency, impuesto: q.tax_name, tasa: String(q.tax_rate), incluido: q.tax_included, vence: q.valid_until, condiciones: q.terms ?? "",
          lineas: lineas.map((l) => ({
            // Un precio que no es el de lista se escribió a mano: no se recalcula al cambiar la cantidad.
            manual: precioDeLista(l) !== l.unit_price,
            producto: l.product_id ?? undefined, sku: l.sku ?? undefined, descripcion: l.description, unidad: l.unit, cantidad: String(l.quantity), precio: String(l.unit_price),
            descuento: l.discount ? String(l.discount) : "", ...(l.product_id ? stock.get(l.product_id) : undefined),
          })),
        }}
      />
    </>
  );
}
