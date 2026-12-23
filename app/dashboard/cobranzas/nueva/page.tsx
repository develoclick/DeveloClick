import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Encabezado } from "@/componentes/panel/piezas";
import { fechaEn } from "@/lib/cotizacion";
import { exigirApp } from "@/lib/sesion";
import { FormularioDeuda } from "@/modulos/cobranzas/formulario";
import { leerCliente } from "@/modulos/cotizaciones/datos";
import { PAISES } from "@/modulos/organizacion/paises";

export const metadata: Metadata = { title: "Anotar una deuda" };

export default async function Nueva({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { supabase, empresa, apps, puedeEscribir } = await exigirApp("cuentas-por-cobrar");
  if (!puedeEscribir) redirect("/dashboard/cobranzas");
  const c = await leerCliente(supabase, empresa.id, (await searchParams).cliente ?? "");
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Anotar una deuda" volver={{ href: "/dashboard/cobranzas", texto: "Cuentas por cobrar" }} descripcion={apps.includes("ventas") ? "Para deudas que ya existían. Si estás vendiendo ahora, registra la venta y elige pago al crédito." : undefined} />
      <FormularioDeuda clave={randomUUID()} monedaEmpresa={empresa.currency} fiscal={PAISES.find((p) => p.codigo === empresa.country)?.fiscal ?? "Identificación fiscal"} hoy={fechaEn(empresa.country)} vence={fechaEn(empresa.country, 30)}
        inicial={c && { id: c.id, nombre: c.name, detalle: [c.tax_id, c.contact].filter(Boolean).join(" · ") }} />
    </div>
  );
}
