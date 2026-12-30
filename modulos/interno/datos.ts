/** Lo que muestra el panel interno: tipos y textos. Nunca incluye el contenido de las empresas. */

export const ETAPAS = { activo: "Activo", prueba: "En prueba", pendiente: "Pago pendiente", cancelado: "Cancelado, aún vigente", vencido: "Vencido", sin_plan: "Sin plan", cerrada: "Cuenta cerrada" } as const;
export type Etapa = keyof typeof ETAPAS;
export const TONO_ETAPA: Record<Etapa, string> = {
  activo: "bg-verde/10 text-verde", prueba: "bg-navy/8 text-navy", pendiente: "bg-ambar/10 text-ambar", cancelado: "bg-ambar/10 text-ambar", vencido: "bg-rojo-tenue text-rojo", sin_plan: "bg-rojo-tenue text-rojo", cerrada: "bg-navy/8 text-gris",
};

export const AREAS = {
  ventas: "Ventas", inventario: "Inventario", cotizaciones: "Cotizaciones", compras: "Compras", caja: "Caja", cobranzas: "Cuentas por cobrar",
  comprobantes: "Boletas y facturas", links: "Links de pago", equipo: "Equipo", empresa: "Datos de la empresa", plan: "Plan y pagos", otros: "Otros",
} as const;
export type Area = keyof typeof AREAS;

const TEXTOS: Record<string, string> = {
  "registrar venta": "Registró una venta", "anular venta": "Anuló una venta", "devolver venta": "Registró una devolución", "anotar comprobante externo": "Anotó un comprobante de otro sistema",
  "crear cotizacion": "Creó una cotización", "emitir cotizacion": "Emitió una cotización", "aceptar cotizacion": "Marcó aceptada una cotización", "rechazar cotizacion": "Marcó rechazada una cotización", "reabrir cotizacion": "Reabrió una cotización", "configurar cotizaciones": "Cambió los ajustes de cotizaciones",
  "crear producto": "Agregó productos", "editar producto": "Editó un producto", "archivar producto": "Archivó un producto", "reactivar producto": "Reactivó un producto", "editar presentaciones": "Cambió presentaciones o precio por mayor", "registrar movimiento": "Movió stock a mano",
  "registrar compra": "Registró una compra", "anular compra": "Anuló una compra", "pagar compra": "Pagó una compra", "anular_pago compra": "Anuló el pago de una compra",
  "abrir caja": "Abrió la caja", "cerrar caja": "Cerró la caja", "anotar movimiento de caja": "Anotó un ingreso o retiro de caja",
  "crear deuda": "Registró una deuda", "abonar deuda": "Registró un abono", "abonar cuenta": "Registró un abono a cuenta", "anular_abono deuda": "Anuló un abono", "cancelar deuda": "Canceló una deuda", "anotar gestion": "Anotó una gestión de cobro",
  "crear link_de_pago": "Creó un link de pago", "anular link_de_pago": "Anuló un link de pago", "confirmar_pago link_de_pago": "Confirmó el pago de un link", "rechazar_aviso link_de_pago": "Rechazó un aviso de pago", "crear cuenta_de_cobro": "Agregó una cuenta de cobro", "quitar cuenta_de_cobro": "Quitó una cuenta de cobro", "agregar_qr cuenta_de_cobro": "Puso el QR de una cuenta", "quitar_qr cuenta_de_cobro": "Quitó el QR de una cuenta",
  "reservar comprobante": "Emitió un comprobante", "estado comprobante": "Cambió el estado de un comprobante", "descartar comprobante": "Descartó un comprobante", "configurar facturacion": "Configuró la facturación",
  "invitar usuario": "Invitó a alguien", "aceptar_invitacion usuario": "Se unió al equipo", "cambiar_rol usuario": "Cambió un rol", "retirar usuario": "Retiró a alguien del equipo",
  "crear organizacion": "Creó la empresa", "editar organizacion": "Editó los datos de la empresa", "cerrar organizacion": "Cerró la cuenta", "reabrir organizacion": "Reabrió la cuenta", "salir usuario": "Salió del equipo",
  "suscripcion suscripcion": "Cambió la suscripción", "cobro suscripcion": "Pago del plan recibido", "informar_pago suscripcion": "Informó el pago del plan", "rechazar_pago suscripcion": "Pago del plan rechazado",
};
export const describir = (accion: string, entidad: string) => TEXTOS[`${accion} ${entidad}`] ?? `${accion} ${entidad}`.replaceAll("_", " ");

export type EventoInterno = { key: string; at: string; org_id: string; company: string; email: string | null; area: Area; action: string; entity: string };
export type PuntoDiario = { d: string; ops: number };
export type Tablero = {
  days: number; companies: number; users: number; seats: number; invites: number;
  ops: number; ops_prev: number; active: number; active_prev: number; active_users: number; active_users_prev: number; signups: number; signups_prev: number;
  stages: Partial<Record<Etapa, number>>;
  plans: { plan: string; active: number; trial: number }[];
  daily: (PuntoDiario & { companies: number; signups: number })[];
  areas: { area: Area; ops: number; companies: number }[];
  top: { id: string; name: string; ops: number; users: number }[];
  idle: { id: string; name: string; stage: Etapa; last_use: string | null }[];
  funnel: { created: number; loaded: number; sold: number; paid: number };
  leads: { period: number; prev: number; status: Record<string, number> };
};
type Roles = { owner: number; admin: number; employee: number; viewer: number };
export type EmpresaInterna = {
  id: string; name: string; country: string; created_at: string; owner: string | null; own: boolean; members: number; roles: Roles | null; max_users: number | null;
  products: number; max_products: number | null; stage: Etapa; plan: string | null; ends: string | null; provider: string | null; paid: number; ops: number; users: number; areas: Area[]; last_use: string | null;
};
export type FichaEmpresa = {
  id: string; name: string; tax_id: string | null; phone: string | null; country: string; created_at: string; stage: Etapa; plan: string | null; ends: string | null; provider: string | null;
  max_users: number | null; max_products: number | null; products: number; invites: number; ops: number; last_use: string | null;
  members: { email: string; role: keyof Roles; since: string; ops: number; last_use: string | null }[];
  daily: PuntoDiario[]; areas: { area: Area; ops: number; last_use: string }[];
  subscriptions: { id: string; plan: string; status: string; ends: string; provider: string; created_at: string }[];
  payments: Pago[];
};
export type Pago = { key: string; at: string; amount: number; currency: string; method: string; plan: string; months: number };
export type Ingresos = { total: number; months: { m: string; amount: number; n: number }[]; methods: { method: string; amount: number; n: number }[]; payments: (Pago & { org_id: string; company: string; deleted: boolean })[] };
export type Cierre = { closed_at: string; by: string | null; reason: string | null; delete_after: string; ready: boolean; waiting: number };

export const METODOS: Record<string, string> = { mercadopago: "Mercado Pago", yape: "Yape", plin: "Plin", transferencia: "Transferencia" };
export const ESTADOS_SUSCRIPCION: Record<string, string> = { trialing: "En prueba", active: "Activo", past_due: "Pago pendiente", canceled: "Cancelado", expired: "Vencido" };

/** «Hace 3 días»: para ver de un vistazo quién dejó de usarlo. */
export function haceCuanto(iso: string | null, ahora = Date.now()) {
  if (!iso) return "Nunca";
  const min = Math.max(0, Math.floor((ahora - Date.parse(iso)) / 60_000));
  const f = new Intl.RelativeTimeFormat("es-PE", { numeric: "auto" });
  if (min < 60) return min < 2 ? "Ahora" : f.format(-min, "minute");
  if (min < 1440) return f.format(-Math.floor(min / 60), "hour");
  return f.format(-Math.floor(min / 1440), "day");
}

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");
const fechaValida = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s) ? s : "");
export type FiltroOperaciones = { empresa: string; area: string; persona: string; desde: string; hasta: string };
/** Lo que no es válido se ignora: una dirección mal escrita muestra todo, no un error. */
export function leerFiltro(q: Record<string, string | string[] | undefined>): FiltroOperaciones {
  const empresa = uno(q.empresa), area = uno(q.area);
  return {
    empresa: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(empresa) ? empresa : "",
    area: Object.hasOwn(AREAS, area) ? area : "", persona: uno(q.persona).slice(0, 100), desde: fechaValida(uno(q.desde)), hasta: fechaValida(uno(q.hasta)),
  };
}
export const aRpc = (f: FiltroOperaciones) => ({ p_org: f.empresa || null, p_area: f.area || null, p_email: f.persona || null, p_from: f.desde || null, p_to: f.hasta || null });

export const SEGMENTOS = {
  todas: "Todas", activo: "Pagan", prueba: "En prueba", porvencer: "Terminan en 7 días", vencidas: "Vencidas o sin plan", dormidas: "Sin uso en 7 días", limite: "Cerca de su límite", cerradas: "Cerradas",
} as const;
export type Segmento = keyof typeof SEGMENTOS;
const DIA = 86_400_000;
const vigente = (e: EmpresaInterna) => e.stage !== "vencido" && e.stage !== "sin_plan" && e.stage !== "cerrada";
const cerca = (n: number, max: number | null) => max !== null && max > 0 && n / max >= 0.8;
export function enSegmento(e: EmpresaInterna, s: Segmento, ahora = Date.now()) {
  switch (s) {
    case "todas": return true;
    case "activo": return e.stage === "activo" || e.stage === "pendiente" || e.stage === "cancelado";
    case "prueba": return e.stage === "prueba";
    case "porvencer": return vigente(e) && e.ends !== null && Date.parse(e.ends) - ahora < 7 * DIA;
    case "vencidas": return e.stage === "vencido" || e.stage === "sin_plan";
    case "cerradas": return e.stage === "cerrada";
    case "dormidas": return vigente(e) && (e.last_use === null || ahora - Date.parse(e.last_use) > 7 * DIA);
    case "limite": return vigente(e) && (cerca(e.members, e.max_users) || cerca(e.products, e.max_products));
  }
}
export const ORDENES = { recientes: "Más nuevas", uso: "Más uso", equipo: "Más trabajadores", vence: "Vence antes", nombre: "Nombre" } as const;
export type Orden = keyof typeof ORDENES;
export function ordenar(lista: EmpresaInterna[], o: Orden) {
  const por: Record<Orden, (a: EmpresaInterna, b: EmpresaInterna) => number> = {
    recientes: (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at), uso: (a, b) => b.ops - a.ops, equipo: (a, b) => b.members - a.members,
    vence: (a, b) => (a.ends ? Date.parse(a.ends) : Infinity) - (b.ends ? Date.parse(b.ends) : Infinity) || 0, nombre: (a, b) => a.name.localeCompare(b.name, "es"),
  };
  return [...lista].sort(por[o]);
}
