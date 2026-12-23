import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { enviarAvisos } from "@/modulos/pagos/avisos";

export const maxDuration = 60;
const huella = (s: string) => createHash("sha256").update(s).digest();

/** Tarea diaria de Vercel Cron (vercel.json). Vercel manda CRON_SECRET en la cabecera. */
export async function GET(request: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return new Response(null, { status: 404 });
  if (!timingSafeEqual(huella(request.headers.get("authorization") ?? ""), huella(`Bearer ${secreto}`))) return new Response(null, { status: 401 });
  try {
    return Response.json(await enviarAvisos());
  } catch (e) {
    console.error("Avisos sin enviar", e instanceof Error ? e.message : e);
    return new Response(null, { status: 500 });
  }
}
