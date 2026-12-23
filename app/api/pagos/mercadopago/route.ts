import type { NextRequest } from "next/server";
import { firmaValida } from "@/modulos/pagos/firma";
import { PAGOS_ACTIVOS, procesarAviso, SECRETO_AVISOS } from "@/modulos/pagos/mercadopago";

/** Avisos de Mercado Pago. Se verifica la firma antes de leer el cuerpo o tocar la base. */
export async function POST(request: NextRequest) {
  if (!PAGOS_ACTIVOS) return new Response(null, { status: 404 });
  const q = request.nextUrl.searchParams;
  const id = q.get("data.id");
  if (!firmaValida({ firma: request.headers.get("x-signature"), peticion: request.headers.get("x-request-id"), id, secreto: SECRETO_AVISOS })) {
    return new Response(null, { status: 401 });
  }
  const tema = q.get("type") ?? ((await request.json().catch(() => null)) as { type?: string } | null)?.type ?? "";
  if (!id || !/^[\w-]{1,80}$/.test(id)) return Response.json({ resultado: "ignorado" });
  try {
    return Response.json({ resultado: await procesarAviso(tema, id) });
  } catch (e) {
    console.error("Aviso de Mercado Pago sin procesar", tema, e instanceof Error ? e.message : e);
    return new Response(null, { status: 500 });
  }
}
