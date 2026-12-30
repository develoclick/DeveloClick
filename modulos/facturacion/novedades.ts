export type Novedad = { nombre: string; motivo: string | null; /** SUNAT no aceptó anularlo, así que sigue vigente. */ baja: boolean };

/** Correo para el dueño cuando SUNAT rechaza algo. Sin datos del cliente. */
export function redactarRechazo(empresa: string, lista: Novedad[], sitio: string) {
  const lineas = lista.map((n) => `- ${n.nombre}: ${n.baja ? "SUNAT no aceptó la baja, así que sigue vigente." : "rechazado, no tiene validez."}${n.motivo && !n.baja ? ` Motivo: ${n.motivo}` : ""}`);
  return {
    asunto: lista.length === 1 ? `SUNAT no aceptó ${lista[0].baja ? "la baja de " : ""}${lista[0].nombre}` : `SUNAT no aceptó ${lista.length} comprobantes`,
    texto: `Hola:\n\nEn la consulta diaria de ${empresa} encontramos esto:\n\n${lineas.join("\n")}\n\nAbre cada uno para ver qué hacer:\n${sitio}/dashboard/ventas/comprobantes?ver=pendientes\n\nSi el motivo no es claro, consúltalo con tu contador.\n\nDeveloClick`,
  };
}
