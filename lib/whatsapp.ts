/** Prefijo y largo del número nacional. Solo los países que se pueden elegir al crear la empresa. */
const PAISES: Record<string, [prefijo: string, largo: number]> = { PE: ["51", 9], MX: ["52", 10], CO: ["57", 10], CL: ["56", 9], EC: ["593", 9], ES: ["34", 9] };

/** Número con prefijo de país, o nulo si no parece un celular completo. */
export function numeroWhatsapp(telefono: string | null | undefined, pais: string) {
  const escrito = (telefono ?? "").trim();
  let n = escrito.replace(/\D/g, "");
  const internacional = escrito.startsWith("+") || n.startsWith("00");
  n = n.replace(/^0+/, "");
  if (internacional) return n.length >= 8 && n.length <= 15 ? n : null;
  const [prefijo, largo] = PAISES[pais] ?? ["", 0];
  if (n.length === largo) return prefijo + n;
  return n.length === largo + prefijo.length && n.startsWith(prefijo) ? n : null;
}

/** Abre WhatsApp con el mensaje escrito. Sin número válido, la persona elige el contacto allí. */
export const enlaceWhatsapp = (telefono: string | null | undefined, pais: string, texto: string) =>
  `https://wa.me/${numeroWhatsapp(telefono, pais) ?? ""}?text=${encodeURIComponent(texto)}`;
