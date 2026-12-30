/** País, prefijo y cifras del número nacional (fijo o celular). Perú va primero: es a quien atendemos. */
export const PAISES_TELEFONO = [
  { codigo: "PE", nombre: "Perú", prefijo: "51", min: 8, max: 9 },
  { codigo: "AR", nombre: "Argentina", prefijo: "54", min: 10, max: 11 },
  { codigo: "BO", nombre: "Bolivia", prefijo: "591", min: 8, max: 8 },
  { codigo: "BR", nombre: "Brasil", prefijo: "55", min: 10, max: 11 },
  { codigo: "CL", nombre: "Chile", prefijo: "56", min: 9, max: 9 },
  { codigo: "CO", nombre: "Colombia", prefijo: "57", min: 10, max: 10 },
  { codigo: "CR", nombre: "Costa Rica", prefijo: "506", min: 8, max: 8 },
  { codigo: "EC", nombre: "Ecuador", prefijo: "593", min: 8, max: 9 },
  { codigo: "SV", nombre: "El Salvador", prefijo: "503", min: 8, max: 8 },
  { codigo: "ES", nombre: "España", prefijo: "34", min: 9, max: 9 },
  { codigo: "US", nombre: "Estados Unidos", prefijo: "1", min: 10, max: 10 },
  { codigo: "GT", nombre: "Guatemala", prefijo: "502", min: 8, max: 8 },
  { codigo: "HN", nombre: "Honduras", prefijo: "504", min: 8, max: 8 },
  { codigo: "MX", nombre: "México", prefijo: "52", min: 10, max: 10 },
  { codigo: "NI", nombre: "Nicaragua", prefijo: "505", min: 8, max: 8 },
  { codigo: "PA", nombre: "Panamá", prefijo: "507", min: 7, max: 8 },
  { codigo: "PY", nombre: "Paraguay", prefijo: "595", min: 8, max: 9 },
  { codigo: "PR", nombre: "Puerto Rico", prefijo: "1", min: 10, max: 10 },
  { codigo: "DO", nombre: "República Dominicana", prefijo: "1", min: 10, max: 10 },
  { codigo: "UY", nombre: "Uruguay", prefijo: "598", min: 8, max: 8 },
  { codigo: "VE", nombre: "Venezuela", prefijo: "58", min: 10, max: 10 },
] as const;

type Resultado = { numero: string } | { error: string };

/** Deja el número como «+51 987654321». Si la persona escribió el prefijo con «+» o «00», vale ese y no el país elegido. */
export function telefonoCompleto(escrito: string, codigo: string | undefined): Resultado {
  let n = escrito.replace(/\D/g, "");
  if (/^\s*(\+|00)/.test(escrito)) {
    n = n.replace(/^0+/, "");
    const p = PAISES_TELEFONO.find((x) => n.startsWith(x.prefijo));
    if (n.length < 8 || n.length > 15) return { error: "Revisa el número: parece incompleto" };
    return { numero: p ? `+${p.prefijo} ${n.slice(p.prefijo.length)}` : `+${n}` };
  }
  const p = PAISES_TELEFONO.find((x) => x.codigo === codigo);
  if (!p) return { error: "Escribe el número con el prefijo de tu país, por ejemplo +44" };
  n = n.replace(/^0+/, "");
  if (n.length > p.max && n.startsWith(p.prefijo)) n = n.slice(p.prefijo.length);
  if (n.length < p.min || n.length > p.max) return { error: `Un número de ${p.nombre} tiene ${p.min === p.max ? p.max : `${p.min} o ${p.max}`} cifras. Revisa el número o el país` };
  // En Perú solo los celulares empiezan en 9, y tienen nueve cifras: así se nota si falta o sobra una.
  if (p.codigo === "PE" && n.startsWith("9") !== (n.length === 9)) return { error: "Un celular de Perú tiene 9 cifras y empieza en 9. Revisa el número o el país" };
  return { numero: `+${p.prefijo} ${n}` };
}

/** País de un número guardado con prefijo; nulo si no lo tiene o no está en la lista. */
export function paisDelTelefono(telefono: string | null | undefined): string | null {
  if (!telefono?.startsWith("+")) return null;
  const n = telefono.replace(/\D/g, "");
  // Tres países de la lista comparten el +1: los distingue el código de área.
  if (/^1(809|829|849)/.test(n)) return "República Dominicana";
  if (/^1(787|939)/.test(n)) return "Puerto Rico";
  if (n.startsWith("1")) return "Estados Unidos o Canadá";
  return PAISES_TELEFONO.find((x) => n.startsWith(x.prefijo))?.nombre ?? null;
}
