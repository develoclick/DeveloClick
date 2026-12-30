import type { NextRequest } from "next/server";
import { reporteContador } from "@/modulos/contador/datos";
import { excelContador } from "@/modulos/contador/excel";

export async function GET(request: NextRequest) {
  const r = await reporteContador(request.nextUrl.searchParams.get("mes"));
  return new Response(await excelContador(r), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="contador-${r.mes}.xlsx"`, "Cache-Control": "private, no-store",
  } });
}
