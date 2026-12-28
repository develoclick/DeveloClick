import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Encabezado } from "@/componentes/panel/piezas";
import { fechaEn } from "@/lib/cotizacion";
import { exigirApp } from "@/lib/sesion";
import { leerAjustes, leerCliente } from "@/modulos/cotizaciones/datos";
import { FormularioCotizacion } from "@/modulos/cotizaciones/formulario";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Nueva cotización" };

export default async function Nueva({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { supabase, empresa, apps, puedeEscribir, tope } = await exigirApp("cotizaciones");
  if (!puedeEscribir) redirect("/dashboard/cotizaciones");
  const [a, c] = await Promise.all([leerAjustes(supabase, empresa), leerCliente(supabase, empresa.id, (await searchParams).cliente ?? "")]);
  return (
    <>
      <Encabezado titulo="Nueva cotización" volver={{ href: "/dashboard/cotizaciones", texto: "Cotizaciones" }} />
      <FormularioCotizacion tope={tope}
        pais={empresa.country} monedaEmpresa={empresa.currency} fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"}
        conInventario={apps.includes("inventario")} hoy={fechaEn(empresa.country)}
        inicial={{
          cliente: c && { id: c.id, nombre: c.name, detalle: [c.tax_id, c.contact].filter(Boolean).join(" · ") },
          asunto: "", moneda: empresa.currency, impuesto: a.tax_name, tasa: String(a.tax_rate), incluido: a.tax_included,
          vence: fechaEn(empresa.country, a.validity_days), condiciones: a.terms ?? "", lineas: [],
        }}
      />
    </>
  );
}
