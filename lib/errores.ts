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
  pago_invalido: "Revisa los pagos: falta el importe o el método.",
  pago_excede: "Lo pagado supera el total de la venta.",
  credito_sin_app: "Para vender al crédito necesitas la aplicación Cuentas por cobrar en tu plan.",
  credito_sin_cliente: "Para vender al crédito elige a quién le vendes.",
  vencimiento_invalido: "Revisa las fechas: el vencimiento no puede ser anterior a la venta o la deuda.",
  cotizacion_no_aceptada: "Solo se vende una cotización aceptada. Márcala como aceptada primero.",
  cotizacion_vendida: "Esta cotización ya se convirtió en venta.",
  falta_motivo: "Escribe el motivo, con al menos 3 letras.",
  venta_con_abonos: "El cliente ya abonó a esta venta. Anula primero los abonos en Cuentas por cobrar.",
  venta_con_comprobante: "Esta venta tiene un comprobante vigente. Anúlalo o emite su nota de crédito primero.",
  abono_excede: "El abono supera lo que falta pagar.",
  fecha_invalida: "Revisa la fecha.",
  ya_suscrito: "Ya tienes una suscripción activa que cubre esto. Cancélala antes de contratar otra.",
  facturacion_sin_configurar: "Falta configurar la facturación electrónica.",
  faltan_credenciales: "Escribe la RUTA y el TOKEN de tu cuenta de Nubefact.",
  solo_peru: "La facturación electrónica está disponible solo para empresas de Perú.",
  comprobante_solo_soles: "Por ahora solo emitimos comprobantes de ventas en soles.",
  comprobante_en_cero: "Una venta en cero no lleva comprobante de venta.",
  comprobante_emitido_aqui: "Esta venta ya tiene un comprobante emitido desde DeveloClick.",
  venta_anulada: "Esta venta está anulada y ya no se puede cambiar.",
  numero_largo: "Escribe como máximo 40 caracteres.",
  comprobante_ya_existe: "Esta venta ya tiene otro tipo de comprobante en curso.",
  comprobante_no_emitido: "Primero tiene que existir una factura o boleta emitida.",
  numero_repetido: "Ese número ya se usó. Corrige el siguiente número en la configuración de facturación.",
  reporte_invalido: "Revisa el número de operación: entre 4 y 40 letras o números.",
  reporte_pendiente: "Ya informaste un pago y lo estamos revisando.",
  reporte_revisado: "Este pago ya se revisó.",
  operacion_repetida: "Ese número de operación ya se usó para otro pago confirmado.",
  descuento_excedido: "Ese precio baja más de lo que tu rol permite. Pide a un administrador que registre la venta.",
  cotizacion_sin_autorizar: "Esta cotización baja el precio más de lo que tu rol permite. Queda en borrador: pide a un administrador que la emita.",
  costo_solo_admin: "Solo un administrador cambia el costo.",
  precio_solo_admin: "Solo un administrador cambia el precio de venta.",
  importe_invalido: "Escribe un importe válido.",
  caja_ya_abierta: "La caja ya está abierta. Recarga la página para verla.",
  caja_cerrada: "Esta caja ya se cerró. Recarga la página.",
  ultimo_propietario: "La empresa necesita al menos un propietario.",
};

type ErrorBase = { code?: string; message?: string; details?: string | null };

export const codigoDe = (e: ErrorBase) => (e.message && MENSAJES[e.message] ? e.message : e.code === "23505" ? (e.message?.includes("customers_tax_idx") ? "cliente_repetido" : "codigo_repetido") : null);

/** Traduce el error de la base. Lo desconocido se registra y no se muestra. */
export function mensajeDe(e: ErrorBase) {
  const c = codigoDe(e);
  if (c === "stock_insuficiente" && e.details) return `No hay stock suficiente de «${e.details}». Revisa la cantidad.`;
  if ((c === "descuento_excedido" || c === "cotizacion_sin_autorizar") && e.details) return `«${e.details}»: ${MENSAJES[c][0].toLowerCase()}${MENSAJES[c].slice(1)}`;
  if (c) return MENSAJES[c];
  if (e.code === "42501") return MENSAJES.sin_permiso;
  console.error("Error de base de datos", e.code, e.message);
  return "No pudimos completar la operación. Vuelve a intentarlo.";
}
