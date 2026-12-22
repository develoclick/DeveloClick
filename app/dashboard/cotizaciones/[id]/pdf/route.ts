import type { NextRequest } from "next/server";
import { exigirApp } from "@/lib/sesion";
import { leerCliente, leerCotizacion, leerLogo } from "@/modulos/cotizaciones/datos";
import { crearPdf } from "@/modulos/cotizaciones/pdf";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa } = await exigirApp("cotizaciones");
  const { id } = await params;
  const x = await leerCotizacion(supabase, empresa.id, id);
  if (!x) return new Response("No encontrada", { status: 404 });
  const { cotizacion: c, lineas } = x;
  // Emitida: los datos copiados ese día. Borrador: los actuales.
  const [cliente, logo] = await Promise.all([c.customer_data ?? leerCliente(supabase, empresa.id, c.customer_id), leerLogo(supabase, empresa.id)]);
  if (!cliente) return new Response("No encontrada", { status: 404 });
  const pdf = await crearPdf(c, lineas, cliente, c.issuer_data ?? empresa, logo);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${c.code ?? "borrador"}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
