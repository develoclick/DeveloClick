/** Solo rutas internas: evita que ?siguiente= lleve a otro dominio. */
export function rutaSegura(valor: unknown, porDefecto = "/dashboard") {
  if (typeof valor !== "string" || !valor.startsWith("/") || /^\/[/\\]|[\\\r\n\t]/.test(valor)) return porDefecto;
  return valor;
}
