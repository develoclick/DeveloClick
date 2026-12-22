const MENSAJES: Record<string, string> = {
  sin_permiso: "Tu rol no permite hacer esto. Pídeselo a un administrador.",
  app_no_contratada: "Tu plan no está activo para esta aplicación.",
  stock_insuficiente: "No hay stock suficiente para esa salida. Revisa la cantidad o registra un conteo.",
  cantidad_invalida: "Escribe una cantidad mayor que cero.",
  sin_cambios: "El conteo coincide con el saldo actual: no hay nada que ajustar.",
  no_encontrado: "No encontramos ese registro. Puede que se haya archivado o retirado.",
  codigo_repetido: "Ya existe un producto con ese SKU o código de barras.",
  limite_productos: "Llegaste al límite de productos de tu plan. Archiva alguno o cambia de plan.",
  limite_usuarios: "Llegaste al límite de usuarios de tu plan, contando las invitaciones pendientes.",
  limite_organizaciones: "Llegaste al máximo de empresas por cuenta.",
  ya_es_miembro: "Esa persona ya forma parte del equipo.",
  invitacion_invalida: "La invitación venció o ya se usó. Pide una nueva.",
  correo_distinto: "Esta invitación es para otro correo. Entra con la cuenta invitada.",
  sin_lineas: "Agrega al menos una línea a la cotización.",
  moneda_invalida: "Elige la moneda de tu empresa o dólares.",
  cliente_invalido: "Elige un cliente de la lista o crea uno nuevo.",
  cliente_repetido: "Ya tienes un cliente con esa identificación fiscal. Búscalo en la lista.",
  cotizacion_emitida: "Esta cotización ya se emitió y no se puede editar. Crea una nueva versión.",
  importe_excesivo: "El importe es demasiado grande. Revisa cantidades y precios.",
  vigencia_pasada: "La fecha de vencimiento ya pasó. Edita el borrador y elige otra.",
  version_aceptada: "El cliente ya aceptó otra versión de esta cotización. Reábrela antes de emitir esta.",
  estado_invalido: "La cotización cambió mientras la mirabas. Recarga la página.",
  sin_ajustes: "Guarda primero los ajustes de cotizaciones.",
  ultimo_propietario: "La empresa necesita al menos un propietario.",
};

type ErrorBase = { code?: string; message?: string };

export const codigoDe = (e: ErrorBase) => (e.message && MENSAJES[e.message] ? e.message : e.code === "23505" ? (e.message?.includes("customers_tax_idx") ? "cliente_repetido" : "codigo_repetido") : null);

/** Traduce el error de la base. Lo desconocido se registra y no se muestra. */
export function mensajeDe(e: ErrorBase) {
  const c = codigoDe(e);
  if (c) return MENSAJES[c];
  if (e.code === "42501") return MENSAJES.sin_permiso;
  console.error("Error de base de datos", e.code, e.message);
  return "No pudimos completar la operación. Vuelve a intentarlo.";
}
