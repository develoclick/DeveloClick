import "server-only";
import writeXlsxFile from "write-excel-file/node";
import { aCsv, type Celda } from "@/modulos/inventario/exportar";

/** Responde con una tabla para descargar, en Excel o CSV. */
export async function descargar(que: string, titulos: string[], filas: Celda[][], formato: string | null) {
  const nombre = `${que}-${new Date().toISOString().slice(0, 10)}`;
  const cabeceras = (tipo: string, ext: string) => ({ "Content-Type": tipo, "Content-Disposition": `attachment; filename="${nombre}.${ext}"`, "Cache-Control": "private, no-store" });
  if (formato === "csv") return new Response(aCsv(titulos, filas), { headers: cabeceras("text/csv; charset=utf-8", "csv") });

  const hoja = [
    titulos.map((value) => ({ value, fontWeight: "bold" as const })),
    ...filas.map((f) => f.map((c) => (c === null ? null : typeof c === "number" ? { value: c, type: Number } : { value: c, type: String }))),
  ];
  const buffer = await writeXlsxFile(hoja).toBuffer();
  return new Response(new Uint8Array(buffer), { headers: cabeceras("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx") });
}
