import type { NextRequest } from "next/server";
import { exigirApp } from "@/lib/sesion";
import { deudaDeVenta } from "@/modulos/cobranzas/datos";
import { leerLogo } from "@/modulos/cotizaciones/datos";
import { leerVenta } from "@/modulos/ventas/datos";
import { crearTicket } from "@/modulos/ventas/ticket";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { supabase, empresa } = await exigirApp("ventas");
  const { id } = await params;
  const x = await leerVenta(supabase, empresa.id, id);
  if (!x) return new Response("No encontrada", { status: 404 });
  const [deuda, logo] = await Promise.all([x.venta.credit > 0 ? deudaDeVenta(supabase, empresa.id, id) : null, leerLogo(supabase, empresa.id)]);
  const pdf = await crearTicket(x.venta, x.lineas, x.pagos, deuda?.due_on ?? null, empresa, logo);
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${x.venta.code}-ticket.pdf"`, "Cache-Control": "private, no-store" },
  });
}
