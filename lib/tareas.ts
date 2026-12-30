import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const huella = (s: string) => createHash("sha256").update(s).digest();

/** Tarea diaria de Vercel Cron (vercel.json). Vercel manda CRON_SECRET en la cabecera. */
export async function correrTarea(request: Request, nombre: string, tarea: () => Promise<object>) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return new Response(null, { status: 404 });
  if (!timingSafeEqual(huella(request.headers.get("authorization") ?? ""), huella(`Bearer ${secreto}`))) return new Response(null, { status: 401 });
  try {
    return Response.json(await tarea());
  } catch (e) {
    console.error(`${nombre}: tarea sin completar`, e instanceof Error ? e.message : e);
    return new Response(null, { status: 500 });
  }
}
