/**
 * Traduce una venta al JSON de Nubefact («NUBEFACT DOC API JSON V1», operación
 * generar_comprobante). Sin red ni base: solo cálculo, para poder probarlo.
 */
export type TipoComprobante = 1 | 2 | 3;
export const TIPOS: Record<TipoComprobante, string> = { 1: "Factura", 2: "Boleta", 3: "Nota de crédito" };

export type VentaFacturable = {
  tax_rate: number; tax_included: boolean; subtotal: number; tax: number; total: number;
  cliente: { name: string; tax_id: string | null; address: string | null; email: string | null } | null;
  lineas: { product_id: string | null; sku: string | null; description: string; unit: string; quantity: number; unit_price: number; discount: number; total: number; /** Distinto de 1 si se vendió por caja, rollo u otra presentación. */ factor?: number }[];
  credito?: { importe: number; vence: string };
};
export type Comprobante = { tipo: TipoComprobante; serie: string; numero: number; fecha: string; motivo?: string | null; modifica?: { tipo: number; serie: string; numero: number } };

/** Dígito verificador del RUC: módulo 11 con pesos 5,4,3,2,7,6,5,4,3,2. */
export function rucValido(ruc: string) {
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false;
  const suma = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((t, p, i) => t + p * Number(ruc[i]), 0);
  return (11 - (suma % 11)) % 10 === Number(ruc[10]);
}

const TOPE_SIN_DOCUMENTO = 700;

/** Tasas de IGV + IPM que SUNAT admite ese día: la general y la de restaurantes y hoteles MYPE (orientacion.sunat.gob.pe/node/1981). */
const tasasValidas = (hoy: string) => [18, hoy < "2027-01-01" ? 10.5 : 15];

/** Qué impide emitir. Vacío si se puede. */
export function impedimento(tipo: 1 | 2, v: { total: number; tax_rate: number; cliente: Pick<NonNullable<VentaFacturable["cliente"]>, "name" | "tax_id" | "address"> | null; lineas: { total: number }[] }, hoy: string): string | null {
  const id = v.cliente?.tax_id?.replace(/\s/g, "") ?? "";
  if (v.lineas.some((l) => l.total <= 0)) return "Hay líneas con importe cero. Un comprobante no las admite como venta: emítelo desde el panel de Nubefact.";
  const tasas = tasasValidas(hoy);
  if (v.tax_rate !== 0 && !tasas.includes(v.tax_rate)) return `SUNAT no admite hoy un IGV de ${v.tax_rate} %. Vale ${tasas[0]} %, o ${tasas[1]} % solo para restaurantes y hoteles MYPE. Revisa el porcentaje de la venta con tu contador.`;
  if (v.cliente && v.cliente.name.trim().length < 3) return "El nombre del cliente es muy corto para SUNAT. Escríbelo completo en su ficha.";
  if (tipo === 1) {
    if (!rucValido(id)) return "Una factura necesita un cliente con RUC válido de 11 dígitos.";
    if (!v.cliente?.address) return "Una factura necesita la dirección del cliente. Complétala en su ficha.";
  } else if (v.total >= TOPE_SIN_DOCUMENTO && !/^\d{8}$/.test(id) && !rucValido(id)) {
    return "Una boleta desde S/ 700 necesita el DNI o RUC del cliente.";
  } else if (/^\d+$/.test(id) && id.length !== 8 && id.length !== 9 && !rucValido(id)) {
    // Con 9 dígitos puede ser un carné de extranjería: sale sin número, como antes.
    return "El documento del cliente está mal escrito: el DNI tiene 8 dígitos y el RUC, 11. Corrígelo en su ficha o déjalo vacío.";
  }
  return null;
}

const cent = (n: number) => Math.round(n * 100);
const soles = (c: number) => (c / 100).toFixed(2);
const unitario = (n: number) => String(Number(n.toFixed(10)));
const diaMesAno = (iso: string) => iso.split("-").reverse().join("-");

/** Reparte el impuesto por línea de modo que la suma dé exactamente los totales de la venta. */
export function repartir(v: Pick<VentaFacturable, "tax_rate" | "tax_included" | "subtotal" | "tax" | "lineas">) {
  const r = v.tax_rate / 100;
  const filas = v.lineas.map((l) => {
    const t = cent(l.total);
    return v.tax_included ? { base: Math.round(t / (1 + r)), igv: t - Math.round(t / (1 + r)) } : { base: t, igv: Math.round(t * r) };
  });
  // Los céntimos que sobran por redondear línea a línea van a la más grande.
  const mayor = filas.reduce((m, f, i) => (f.base > filas[m].base ? i : m), 0);
  if (v.tax_included) {
    const sobra = cent(v.subtotal) - filas.reduce((t, f) => t + f.base, 0);
    filas[mayor].base += sobra;
    filas[mayor].igv -= sobra;
  } else filas[mayor].igv += cent(v.tax) - filas.reduce((t, f) => t + f.igv, 0);
  return filas;
}

export function armar(c: Comprobante, v: VentaFacturable, codigoSinImpuesto: number) {
  const r = v.tax_rate / 100;
  const id = v.cliente?.tax_id?.replace(/\s/g, "") ?? "";
  const documento = rucValido(id) ? "6" : /^\d{8}$/.test(id) ? "1" : "-";
  const partes = repartir(v);
  const alCredito = c.tipo === 1 && v.credito && v.credito.vence > c.fecha ? v.credito : undefined;
  const limpio = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);
  let descuentos = 0;

  const items = v.lineas.map((l, i) => {
    const valor = v.tax_included ? l.unit_price / (1 + r) : l.unit_price;
    const descuento = l.discount > 0 ? Math.max(0, cent(valor * l.quantity) - partes[i].base) : 0;
    descuentos += descuento;
    return {
      unidad_de_medida: !l.product_id && /^serv/i.test(l.unit) ? "ZZ" : "NIU",
      codigo: l.sku ?? "", descripcion: limpio((l.factor ?? 1) === 1 ? l.description : `${l.description} (${l.unit})`, 250), cantidad: String(l.quantity),
      valor_unitario: unitario(valor), precio_unitario: unitario(v.tax_included ? l.unit_price : l.unit_price * (1 + r)),
      descuento: descuento ? soles(descuento) : "", subtotal: soles(partes[i].base),
      tipo_de_igv: v.tax_rate > 0 ? 1 : codigoSinImpuesto, igv: soles(partes[i].igv), total: soles(partes[i].base + partes[i].igv),
      anticipo_regularizacion: false, anticipo_documento_serie: "", anticipo_documento_numero: "",
    };
  });

  return {
    operacion: "generar_comprobante", tipo_de_comprobante: c.tipo, serie: c.serie, numero: c.numero, sunat_transaction: 1,
    cliente_tipo_de_documento: documento, cliente_numero_de_documento: documento === "-" ? "-" : id,
    cliente_denominacion: limpio(v.cliente?.name ?? "CLIENTE VARIOS", 100), cliente_direccion: limpio(v.cliente?.address ?? "", 100),
    cliente_email: "", cliente_email_1: "", cliente_email_2: "",
    fecha_de_emision: diaMesAno(c.fecha), fecha_de_vencimiento: alCredito ? diaMesAno(alCredito.vence) : "",
    moneda: 1, tipo_de_cambio: "", porcentaje_de_igv: (v.tax_rate || 18).toFixed(2),
    descuento_global: "", total_descuento: descuentos ? soles(descuentos) : "", total_anticipo: "",
    total_gravada: v.tax_rate > 0 ? soles(cent(v.subtotal)) : "",
    total_inafecta: v.tax_rate === 0 && codigoSinImpuesto === 9 ? soles(cent(v.subtotal)) : "",
    total_exonerada: v.tax_rate === 0 && codigoSinImpuesto === 8 ? soles(cent(v.subtotal)) : "",
    total_igv: soles(cent(v.tax)), total_gratuita: "", total_otros_cargos: "", total: soles(cent(v.total)),
    percepcion_tipo: "", percepcion_base_imponible: "", total_percepcion: "", total_incluido_percepcion: "", detraccion: false,
    observaciones: c.tipo === 3 ? limpio(c.motivo ?? "", 100) : "",
    documento_que_se_modifica_tipo: c.modifica?.tipo ?? "", documento_que_se_modifica_serie: c.modifica?.serie ?? "", documento_que_se_modifica_numero: c.modifica?.numero ?? "",
    // 1 = anulación de la operación: esta versión solo emite notas por el total.
    tipo_de_nota_de_credito: c.tipo === 3 ? 1 : "", tipo_de_nota_de_debito: "",
    enviar_automaticamente_a_la_sunat: true, enviar_automaticamente_al_cliente: false,
    codigo_unico: "", condiciones_de_pago: "", medio_de_pago: alCredito ? "credito" : "", placa_vehiculo: "", orden_compra_servicio: "",
    tabla_personalizada_codigo: "", formato_de_pdf: "",
    items,
    ...(alCredito && { venta_al_credito: [{ cuota: 1, fecha_de_pago: diaMesAno(alCredito.vence), importe: soles(cent(alCredito.importe)) }] }),
  };
}

export type EstadoDocumento = "pending" | "sent" | "accepted" | "rejected" | "error" | "voiding" | "voided" | "discarded";
export type Respuesta = {
  errors?: string; codigo?: number; enlace?: string; enlace_del_pdf?: string; enlace_del_xml?: string; enlace_del_cdr?: string;
  aceptada_por_sunat?: boolean; sunat_description?: string | null; sunat_note?: string | null; sunat_responsecode?: string | null; sunat_soap_error?: string | null;
  anulado?: boolean; cadena_para_codigo_qr?: string;
};

/** SUNAT rechaza con códigos 2000 a 3999. Sin código, el comprobante sigue en camino. */
export function estadoDe(r: Respuesta): EstadoDocumento {
  if (r.anulado) return "voided";
  if (r.aceptada_por_sunat) return "accepted";
  const codigo = Number(r.sunat_responsecode || 0);
  return codigo >= 2000 && codigo < 4000 ? "rejected" : "sent";
}

/**
 * Cómo va una baja. Si SUNAT la rechaza, el comprobante sigue vigente.
 * El texto cubre lo visto en la cuenta DEMO: rechazo por comprobante no registrado.
 */
export function estadoBaja(r: Respuesta): "voided" | "voiding" | "accepted" {
  if (r.aceptada_por_sunat) return "voided";
  const codigo = Number(r.sunat_responsecode || 0);
  return (codigo >= 2000 && codigo < 4000) || /no se encuentra registrad|no existe/i.test(`${r.sunat_description ?? ""} ${r.sunat_note ?? ""}`) ? "accepted" : "voiding";
}

/**
 * Si Nubefact ya tenía ese número, ¿es este comprobante o uno hecho en su panel?
 * El QR lleva RUC | tipo | serie | número | IGV | total | fecha | …
 */
export function esElMismo(r: Respuesta, total: number): boolean | null {
  const campos = r.cadena_para_codigo_qr?.split("|").map((x) => x.trim());
  const n = Number(campos?.[5]);
  return campos && campos.length >= 7 && Number.isFinite(n) ? cent(n) === cent(total) : null;
}
