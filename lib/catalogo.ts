import guia from "./guia-nubefact.json";
/**
 * Catálogo comercial: fuente única de la web pública.
 * Los planes se repiten en la tabla `plans`, que es la que aplica los límites;
 * tests/db/catalogo.test.ts falla si dejan de coincidir.
 */

/** Se anuncia solo donde está encendida: la misma clave que cifra las credenciales de Nubefact. */
export const FACTURA_ELECTRONICA = Boolean(process.env.CLAVE_CIFRADO);

export type Estado = "disponible" | "acceso-anticipado" | "en-desarrollo";
export type Categoria = "Inventario" | "Ventas" | "Administración" | "Finanzas";

export type App = {
  slug: string;
  nombre: string;
  estado: Estado;
  categorias: Categoria[];
  icono: "cajas" | "documento" | "personas" | "calendario" | "enlace";
  resumen: string;
  titular: string;
  entrada: string;
  tituloSeo: string;
  descripcionSeo: string;
  problema: string[];
  funciones: { titulo: string; texto: string }[];
  pasos: { titulo: string; texto: string }[];
  paraQuien: string[];
  noEs: string[];
  preguntas: { p: string; r: string }[];
  lecturas: { href: string; texto: string }[];
  /** Solo las aplicaciones que ya funcionan tienen capturas. */
  capturas?: { principal: ImagenApp; uso: ImagenApp };
};
type ImagenApp = { archivo: string; ancho: number; alto: number; alt: string };

export const ETIQUETA_ESTADO: Record<Estado, string> = {
  disponible: "Disponible",
  "acceso-anticipado": "Acceso anticipado",
  "en-desarrollo": "En desarrollo",
};

export const APPS: App[] = [
  {
    slug: "inventario",
    nombre: "Inventario",
    estado: "acceso-anticipado",
    categorias: ["Inventario", "Administración"],
    icono: "cajas",
    resumen: "Qué tienes, qué falta y quién movió cada producto.",
    titular: "Sabe cuánto stock tienes sin ir al almacén a contarlo.",
    entrada:
      "Registra entradas, salidas y conteos desde el celular o la computadora. El saldo se actualiza solo y cada movimiento queda con fecha y responsable.",
    tituloSeo: "Programa de inventario para pequeñas empresas",
    descripcionSeo:
      "Controla stock, entradas, salidas y productos por reponer. Pega tu lista desde Excel y empieza el mismo día. Desde S/ 45 al mes.",
    problema: [
      "La hoja de Excel dice 14 y en el estante hay 9. Nadie sabe en qué momento dejó de cuadrar.",
      "Te enteras de que un producto se acabó cuando un cliente lo pide.",
      "Dos personas editan el archivo a la vez y una borra lo que hizo la otra.",
    ],
    funciones: [
      { titulo: "Kardex automático", texto: "Cada entrada, salida o ajuste guarda cantidad, saldo, fecha y responsable. Los movimientos no se editan ni se borran: un error se corrige con otro movimiento." },
      { titulo: "Aviso de reposición", texto: "Pon un mínimo por producto y mira en una sola lista lo que toca comprar." },
      { titulo: "Pega desde Excel", texto: "Copia las celdas de tu hoja y pégalas. Ves una vista previa con los errores marcados antes de guardar." },
      { titulo: "Búsqueda rápida", texto: "Encuentra por nombre, SKU o código de barras. Un lector USB funciona como un teclado: apunta y listo." },
      { titulo: "Compras y proveedores", texto: "Registras la factura completa: sube el stock, cambia el costo y queda anotado lo que le debes a cada proveedor." },
      { titulo: "Por caja y por unidad", texto: "El mismo clavo por kilo y por caja, con un solo stock. Y un precio por mayor desde cierta cantidad o para tus clientes de siempre." },
      { titulo: "Costo, precio y margen", texto: "Mira cuánto dinero tienes en mercadería y qué margen deja cada producto." },
      { titulo: "Tus datos salen cuando quieras", texto: "Exporta productos y movimientos a Excel o CSV en cualquier momento." },
    ],
    pasos: [
      { titulo: "Pega tu lista", texto: "Nombre, SKU, costo, precio y stock. Si no tienes lista, crea los productos uno a uno." },
      { titulo: "Registra lo que se mueve", texto: "Compra, venta o merma: eliges el producto, la cantidad y guardas." },
      { titulo: "Cuenta y corrige", texto: "Al contar el almacén escribes lo que hay. La diferencia queda registrada como ajuste." },
    ],
    paraQuien: [
      "Ferreterías, distribuidoras y tiendas que hoy llevan el stock en Excel o en un cuaderno.",
      "Equipos de 1 a 20 personas que trabajan sobre un mismo almacén.",
    ],
    noEs: [
      FACTURA_ELECTRONICA ? "No emite facturas ni boletas: eso se hace desde Clientes y ventas." : "No emite facturas ni boletas electrónicas.",
      "Todavía no maneja varios almacenes, lotes ni fechas de vencimiento.",
    ],
    preguntas: [
      { p: "¿Tengo que instalar algo?", r: "No. Funciona en el navegador del celular, la tablet o la computadora." },
      { p: "¿Puedo traer mis productos de Excel?", r: "Sí. Copias las celdas y las pegas. Antes de guardar ves qué filas tienen un problema y cuál es." },
      { p: "¿Funciona sin internet?", r: "No. Necesitas conexión para registrar y consultar movimientos." },
      { p: "¿Reemplaza a mi sistema de facturación?", r: "No. Lleva el control de stock y convive con el sistema con el que hoy emites tus comprobantes." },
      { p: "¿Qué pasa con mis datos si dejo de pagar?", r: "No se borran al vencer el plan. Si renuevas los encuentras como estaban, y si te vas puedes pedirnos una copia por correo." },
    ],
    lecturas: [
      { href: "/blog/como-controlar-inventario-pequena-empresa", texto: "Cómo controlar el inventario de una pequeña empresa" },
      { href: "/blog/excel-o-sistema-de-inventario", texto: "Excel o sistema de inventario: cuándo conviene cambiar" },
      { href: "/recursos/punto-de-reposicion", texto: "Calculadora de punto de reposición" },
      { href: "/recursos/formato-kardex-excel", texto: "Formato de kardex en Excel, gratis" },
      { href: "/recursos/plantilla-inventario-excel", texto: "Plantilla de inventario en Excel, gratis" },
    ],
    capturas: {
      principal: { archivo: "productos.png", ancho: 2400, alto: 1440, alt: "Lista de productos con existencias, mínimos, costo y precio." },
      uso: { archivo: "kardex.png", ancho: 2000, alto: 1300, alt: "Kardex de un producto: cada movimiento con su cantidad, saldo, responsable y nota." },
    },
  },
  {
    slug: "cotizaciones",
    nombre: "Cotizaciones",
    estado: "acceso-anticipado",
    categorias: ["Ventas"],
    icono: "documento",
    resumen: "Cotiza en minutos y sabe cuáles siguen sin respuesta.",
    titular: "Envía la cotización antes de que el cliente pregunte en otro lado.",
    entrada:
      "Arma la cotización con los precios de tu catálogo, descárgala en PDF con tu logo y mira en una lista cuáles esperan respuesta y cuáles están por vencer.",
    tituloSeo: "Software de cotizaciones y presupuestos para pymes",
    descripcionSeo:
      "Haz cotizaciones en PDF con tu logo, impuestos, descuentos y vencimiento, y dales seguimiento. Toma los precios de tu inventario. Desde S/ 45 al mes.",
    problema: [
      "Cada cotización empieza copiando la anterior, con el riesgo de dejar el nombre o el precio de otro cliente.",
      "Nadie recuerda qué cotizaciones se enviaron la semana pasada ni cuáles están por vencer.",
      "Cotizas un producto y descubres después que no hay stock.",
    ],
    funciones: [
      { titulo: "Precios de tu catálogo", texto: "Con Inventario, buscas el producto y entra con su precio y el stock a la vista. Sin él, escribes las líneas a mano." },
      { titulo: "PDF con tu logo", texto: "Descuentos por línea, impuesto incluido o por agregar, condiciones y fecha de vencimiento, en soles o dólares." },
      { titulo: "Números sin saltos", texto: "Cada cotización recibe su número al emitirla. Puedes continuar la numeración que ya usabas." },
      { titulo: "Lo enviado no cambia", texto: "Si subes un precio mañana, la cotización de hoy queda igual. Para corregirla creas otra versión y la anterior se conserva." },
      { titulo: "Seguimiento", texto: "Sin respuesta, aceptada, rechazada o vencida. Anotas la próxima acción y la ves el día que toca." },
      { titulo: "Historial por cliente", texto: "Sus datos y todo lo que le cotizaste, en una ficha que comparte tu equipo." },
    ],
    pasos: [
      { titulo: "Elige al cliente", texto: "O créalo en el momento. Solo hace falta el nombre." },
      { titulo: "Agrega lo que cotizas", texto: "Cantidad, precio y descuento. El total se calcula solo." },
      { titulo: "Emite y da seguimiento", texto: "Descargas el PDF, se lo mandas por correo o WhatsApp y registras qué respondió." },
    ],
    paraQuien: [
      "Distribuidoras y ferreterías que cotizan listas largas a empresas, obras o instituciones.",
      "Empresas de servicios que envían presupuestos todas las semanas.",
    ],
    noEs: [
      "No es un comprobante de pago: una cotización no reemplaza a la factura.",
      "No envía el PDF por ti ni recibe pagos o firmas en línea.",
      "No reserva stock al aceptarse. Con Clientes y ventas la conviertes en venta y el stock se descuenta ahí.",
    ],
    preguntas: [
      { p: "¿Tengo que cargar mis productos primero?", r: "No. Puedes escribir las líneas a mano. Si los cargas en Inventario, los buscas y ves el stock." },
      { p: "¿Puedo cotizar en dólares?", r: "Sí, en la moneda de tu empresa o en dólares. No convierte precios: el tipo de cambio lo decides tú." },
      { p: "¿Qué pasa si el cliente pide un cambio?", r: "Creas una nueva versión con el mismo número. Al emitirla reemplaza a la anterior, que se conserva para consulta." },
      { p: "¿Puedo poner mis condiciones y mi cuenta bancaria?", r: "Sí. Las escribes una vez en los ajustes y aparecen en cada cotización nueva, donde puedes cambiarlas." },
      { p: "¿Se envía sola al cliente?", r: "No. Descargas el PDF y lo mandas por el canal que ya usas." },
    ],
    lecturas: [{ href: "/recursos/formato-cotizacion-excel", texto: "Formato de cotización en Excel, gratis" }, { href: "/recursos/calculadora-igv", texto: "Calculadora de IGV" }, { href: "/recursos/margen-de-ganancia", texto: "Calculadora de margen y precio de venta" }],
    capturas: {
      principal: { archivo: "cotizacion.png", ancho: 2400, alto: 1500, alt: "Cotización emitida a un cliente, con sus líneas, impuesto, total y opciones para registrar la respuesta." },
      uso: { archivo: "cotizaciones.png", ancho: 2000, alto: 1300, alt: "Lista de cotizaciones con su estado, vencimiento y próxima acción." },
    },
  },
  {
    slug: "ventas",
    nombre: "Clientes y ventas",
    estado: "acceso-anticipado",
    categorias: ["Ventas", "Administración"],
    icono: "personas",
    resumen: "El historial de cada cliente y lo que vendiste hoy.",
    titular: "Lo que cada cliente compró, en un solo lugar.",
    entrada:
      "Registra la venta con sus productos y cómo te pagaron. El stock se descuenta en el mismo paso y la compra queda en la ficha del cliente.",
    tituloSeo: "Control de ventas y clientes para pequeñas empresas",
    descripcionSeo:
      "Registra ventas que descuentan stock, guarda el historial de cada cliente y mira lo vendido por día, producto y vendedor. Desde S/ 45 al mes.",
    problema: [
      "Los datos de los clientes están repartidos entre el celular de cada vendedor.",
      "Para saber cuánto se vendió en el día hay que juntar cuadernos y mensajes.",
      "Se vende algo y nadie lo descuenta del inventario hasta el próximo conteo.",
    ],
    funciones: [
      { titulo: "Descuenta el stock", texto: "Con Inventario, la venta y la salida son un solo paso. Si no hay stock suficiente, avisa antes de registrar." },
      { titulo: "Varios métodos en un pago", texto: "Parte en efectivo, parte por Yape o transferencia. Calcula el vuelto mientras cobras." },
      { titulo: "De la cotización a la venta", texto: "Con Cotizaciones, una cotización aceptada se convierte en venta sin volver a escribirla." },
      { titulo: "Ficha de cliente", texto: "Contacto, notas de tu equipo y todo lo que compró. También puedes vender sin registrar al cliente." },
      { titulo: "Reportes", texto: "Lo vendido por día, producto, cliente, vendedor y método de pago, con la ganancia bruta de tus productos." },
      ...(FACTURA_ELECTRONICA ? [{ titulo: "Boletas y facturas", texto: "En Perú, eliges boleta o factura al registrar la venta, se emite con tu cuenta de Nubefact y descargas su PDF y XML." }, { titulo: "Pregunta a SUNAT por ti", texto: "Cada mañana consultamos los comprobantes que siguen sin respuesta. Si SUNAT rechaza uno, te avisamos por correo y en el inicio." }, { titulo: "El mes, listo para tu contador", texto: "Un Excel con boletas, facturas, notas de crédito y compras, y una lista de lo que falta resolver antes de declarar." }] : []),
      { titulo: "Nada se borra", texto: "Una venta mal hecha se anula con su motivo: devuelve el stock y queda en el historial." },
      { titulo: "Devoluciones", texto: "Te devuelven 1 de 10: dices cuál, si vuelve al stock y cuánto dinero entregas. Si te debía, primero baja su deuda." },
    ],
    pasos: [
      { titulo: "Agrega lo que vendes", texto: "Buscas el producto y pones la cantidad. El total sale solo." },
      { titulo: "Registra el pago", texto: "Un método, varios, al crédito o con un link de pago por WhatsApp." },
      { titulo: "Revisa el día", texto: "Total vendido, qué salió y quién lo vendió." },
    ],
    paraQuien: ["Negocios con dos o más vendedores que necesitan compartir clientes y stock.", "Tiendas y distribuidoras que hoy anotan las ventas en un cuaderno o en Excel."],
    noEs: [
      FACTURA_ELECTRONICA
        ? "La factura electrónica es solo para Perú, en soles y con tu propia cuenta de Nubefact, que se paga aparte. No cubre detracciones, percepciones, exportación, anticipos ni guías de remisión."
        : "Todavía no emite facturas ni boletas electrónicas: sigue usando el sistema con el que hoy las haces. Sí descargas una nota de venta en PDF, que no las reemplaza.",
      "Lleva una sola caja a la vez por empresa: no maneja varias cajas ni turnos en paralelo, y no abre la gaveta de dinero.",
      "No cobra tarjetas ni billeteras: registra cómo te pagaron.",
      ...(FACTURA_ELECTRONICA ? ["La nota de crédito por una devolución parcial se hace en el panel de Nubefact."] : []),
    ],
    preguntas: [
      { p: "¿Tengo que cargar mis productos primero?", r: "No. Puedes escribir a mano lo que vendes. Si los cargas en Inventario, los buscas y el stock se descuenta." },
      { p: "¿Puedo vender al crédito?", r: "Sí. El saldo pasa a Cuentas por cobrar con su fecha de vencimiento." },
      { p: "¿Puedo cerrar la caja del día?", r: "Sí. Abres con tu sencillo, anotas gastos y retiros, y al cerrar escribes cuánto contaste. El dueño y los administradores ven si sobró o faltó." },
      { p: "¿Imprime tickets?", r: "Sí. Abres el ticket de 80 mm en PDF y lo imprimes desde el navegador, con cualquier impresora que tengas instalada en tu equipo. No reemplaza a la boleta o factura." },
      { p: "¿Mis vendedores ven mis costos?", r: "No, salvo que tú lo permitas. También decides cuánto pueden rebajar." },
      { p: "¿Puedo corregir una venta?", r: "No se edita. Si te devuelven una parte, registras la devolución. Si estaba mal hecha, la anulas con un motivo, el stock vuelve, y registras la correcta. Solo el dueño y los administradores pueden devolver o anular." },
      ...(FACTURA_ELECTRONICA ? [{ p: "¿Qué le entrego a mi contador?", r: "Un Excel por mes con tus comprobantes, sus notas de crédito y las compras que anotaste, con el IGV aparte. Marca las ventas sin comprobante y lo que SUNAT rechazó. Es un resumen: no reemplaza al SIRE ni la revisión de tu contador." }] : []),
      { p: "¿Es un CRM?", r: "Cubre lo básico: clientes, historial y notas. No incluye campañas ni automatizaciones de marketing." },
    ],
    lecturas: [{ href: "/blog/cuanto-cuesta-un-sistema-de-ventas-en-peru", texto: "Cuánto cuesta un sistema de ventas en Perú" }, { href: "/recursos/cierre-de-caja-excel", texto: "Formato de cierre de caja en Excel, gratis" }, { href: "/blog/crm-para-empresas-guia", texto: "Cómo elegir e implementar un CRM" }, { href: "/recursos/margen-de-ganancia", texto: "Calculadora de margen y precio de venta" }],
    capturas: {
      principal: { archivo: "venta.png", ancho: 2400, alto: 1500, alt: "Venta registrada con sus productos, impuesto, total, pago inicial y saldo al crédito." },
      uso: { archivo: "reportes.png", ancho: 2000, alto: 1300, alt: "Reporte de ventas del mes con totales, ganancia bruta y ventas por día y por producto." },
    },
  },
  {
    slug: "cuentas-por-cobrar",
    nombre: "Cuentas por cobrar",
    estado: "acceso-anticipado",
    categorias: ["Finanzas"],
    icono: "calendario",
    resumen: "Quién te debe, cuánto y desde cuándo.",
    titular: "Cobra a tiempo porque sabes a quién llamar hoy.",
    entrada:
      "Cada deuda con su vencimiento, sus abonos y lo que te respondió el cliente. La lista empieza por lo que más tiempo lleva vencido.",
    tituloSeo: "Control de cuentas por cobrar para pymes",
    descripcionSeo:
      "Créditos, abonos y vencimientos por cliente en una lista ordenada por atraso, con el registro de cada llamada. Desde S/ 45 al mes.",
    problema: [
      "Las deudas se anotan en un cuaderno y los pagos parciales, en otro.",
      "Se le vuelve a vender al crédito a quien ya tiene una deuda vencida.",
      "Cobras cuando te falta efectivo, no cuando vence el plazo.",
    ],
    funciones: [
      { titulo: "Lista por prioridad", texto: "Lo vencido, lo que vence en 7 días y a quién toca llamar hoy, cada uno en su vista." },
      { titulo: "Abonos parciales", texto: "Anotas cuánto pagó, cómo y cuándo. El saldo se recalcula y no acepta más de lo que falta." },
      { titulo: "Registro de gestiones", texto: "Qué te respondió y cuándo volver a llamar. Si acuerdan otra fecha, la anterior queda guardada." },
      { titulo: "Cuánto y hace cuánto", texto: "Lo vencido separado en 1 a 30 días, 31 a 60 y más de 60, en soles y en dólares." },
      { titulo: "Aviso al vender", texto: "Con Clientes y ventas, al elegir a un cliente ves si todavía te debe y cuántos días lleva atrasado." },
      { titulo: "Exporta a Excel", texto: "Descarga la lista con teléfonos, saldos y días de atraso." },
    ],
    pasos: [
      { titulo: "Trae tus deudas", texto: "Cliente, saldo y vencimiento. Las ventas al crédito nuevas llegan solas si usas Clientes y ventas." },
      { titulo: "Anota los abonos", texto: "El saldo se actualiza con cada pago." },
      { titulo: "Cobra por prioridad", texto: "Empieza por lo que más días lleva vencido." },
    ],
    paraQuien: ["Distribuidoras y mayoristas que venden a 7, 15 o 30 días.", "Negocios de barrio que fían y hoy lo llevan en un cuaderno."],
    noEs: [
      "No envía recordatorios por su cuenta: te deja el mensaje de WhatsApp escrito y tú lo mandas.",
      "No calcula intereses ni moras.",
      "No reporta a centrales de riesgo ni gestiona cobranza judicial.",
    ],
    preguntas: [
      { p: "¿Funciona sola?", r: "Sí. Anotas las deudas a mano. Con Clientes y ventas, cada venta al crédito crea la suya." },
      { p: "¿Puedo cargar deudas que ya están vencidas?", r: "Sí. Escribes el saldo de hoy y la fecha en que debió pagar, y aparece con sus días de atraso." },
      { p: "¿Envía recordatorios por WhatsApp?", r: "Con un botón se abre WhatsApp con el saldo y la fecha ya escritos; tú lo revisas y lo envías desde tu número. No se manda nada solo." },
      { p: "¿Quién puede anular un abono?", r: "El dueño y los administradores, con un motivo. El abono anulado queda a la vista." },
    ],
    lecturas: [{ href: "/blog/mensajes-para-cobrar-a-un-cliente", texto: "Mensajes para cobrar a un cliente por WhatsApp" }, { href: "/recursos/cuentas-por-cobrar-excel", texto: "Control de cuentas por cobrar en Excel, gratis" }],
    capturas: {
      principal: { archivo: "cobranzas.png", ancho: 2400, alto: 1500, alt: "Lista de deudas ordenada por atraso, con los totales por cobrar y vencidos." },
      uso: { archivo: "deuda.png", ancho: 2000, alto: 1300, alt: "Deuda de un cliente con su saldo, abonos y registro de llamadas." },
    },
  },
  {
    slug: "links-de-pago",
    nombre: "Links de pago",
    estado: "acceso-anticipado",
    categorias: ["Finanzas", "Ventas"],
    icono: "enlace",
    resumen: "Manda el importe exacto y a dónde pagarlo.",
    titular: "Cobra por WhatsApp con un link, sin dictar tu cuenta.",
    entrada:
      "Escribes el concepto y el importe, y mandas el link. Tu cliente ve cuánto y a qué cuenta pagar, te avisa con su número de operación y tú confirmas cuando ves el dinero.",
    tituloSeo: "Links de pago con Yape, Plin o transferencia",
    descripcionSeo:
      "Crea un link de pago con tu Yape, Plin o cuenta bancaria y mándalo por WhatsApp. El dinero va directo a tu cuenta, sin comisión por cobro. Desde S/ 45 al mes.",
    problema: [
      "Dictas tu número de cuenta en cada chat y a veces te pagan de menos.",
      "Llegan capturas de pago sueltas y no sabes a qué pedido corresponden.",
      "Das por pagado algo que nunca entró a tu cuenta.",
    ],
    funciones: [
      { titulo: "Página de pago con tu nombre", texto: "Importe, concepto, fecha límite y tus cuentas, con botones para copiar el número y el monto. Se abre en el celular, sin registrarse." },
      { titulo: "Tu QR de Yape o Plin", texto: "Súbelo una vez y sale en todos tus links. Tu cliente lo escanea y escribe el importe, que está al lado." },
      { titulo: "Directo a tu cuenta", texto: "Tu cliente paga a tu Yape, Plin o banco. DeveloClick no recibe el dinero ni cobra comisión por cada pago." },
      { titulo: "Aviso con número de operación", texto: "Tu cliente informa que pagó y te llega un correo. El link queda por confirmar, no pagado." },
      { titulo: "Tú confirmas", texto: "Compruebas en tu banco o billetera y confirmas. Si no llegó, lo rechazas con un motivo que tu cliente lee en el mismo link." },
      { titulo: "Desde la venta", texto: "Con Clientes y ventas, registras el pedido y el link sale con sus productos. Al confirmar, la venta pasa a pagada." },
      { titulo: "Abono registrado solo", texto: "Si el link cobra una deuda, al confirmar baja el saldo en Cuentas por cobrar. No acepta más de lo que falta." },
      { titulo: "Alerta de operación repetida", texto: "Si ese número ya figura en otro cobro, lo ves antes de confirmar." },
    ],
    pasos: [
      { titulo: "Agrega tus cuentas", texto: "Yape, Plin o banco, con el nombre del titular. Solo el dueño y los administradores las cambian." },
      { titulo: "Crea el link y mándalo", texto: "Desde cero o desde una deuda. El mensaje de WhatsApp sale escrito." },
      { titulo: "Confirma cuando llegue", texto: "Revisas tu cuenta y lo marcas como pagado." },
    ],
    paraQuien: ["Negocios que cierran pedidos por WhatsApp y cobran adelantos.", "Quien vende al crédito y quiere cobrar sin llamadas largas."],
    noEs: [
      "No cobra con tarjeta ni procesa pagos: muestra tus cuentas y ordena los avisos.",
      "No se conecta con tu banco, Yape ni Plin. Que el dinero llegó lo compruebas tú.",
      "No emite el comprobante. Para eso registra la venta en Clientes y ventas.",
    ],
    preguntas: [
      { p: "¿Cuánto cobran por cada pago?", r: "Nada. El pago va de tu cliente a tu cuenta y DeveloClick no participa. Tu banco o billetera puede tener sus propios límites o cargos." },
      { p: "¿Mi cliente necesita una cuenta en DeveloClick?", r: "No. Abre el link, paga desde su app de siempre y escribe su número de operación." },
      { p: "¿El link se marca pagado solo?", r: "No. El aviso de tu cliente lo deja por confirmar. Se marca pagado cuando tú lo confirmas, porque una captura se puede falsificar." },
      { p: "¿Acepta tarjetas?", r: "Todavía no." },
      { p: "¿Qué pasa si anulo el link o vence?", r: "Quien lo abra ve que ya no está vigente y tus cuentas dejan de mostrarse ahí." },
    ],
    lecturas: [{ href: "/blog/mensajes-para-cobrar-a-un-cliente", texto: "Mensajes para cobrar a un cliente por WhatsApp" }, { href: "/apps/cuentas-por-cobrar", texto: "Cuentas por cobrar: quién te debe y desde cuándo" }],
    capturas: {
      principal: { archivo: "link.png", ancho: 2400, alto: 1500, alt: "Link de pago con el aviso de un cliente, su número de operación y el botón para confirmar." },
      uso: { archivo: "links.png", ancho: 2000, alto: 1300, alt: "Lista de links de pago con los totales por confirmar, por pagar y pagados en el mes." },
    },
  },
];

export const appPorSlug = (slug: string) => APPS.find((a) => a.slug === slug);

export type Plan = {
  id: string;
  nombre: string;
  usd: number;
  pen: number;
  usuarios: number;
  productos: number;
  para: string;
  incluye: string[];
};

export const DIAS_PRUEBA = 14;

/** Quien paga el año paga 10 meses y usa 12. La misma cuenta está en `report_payment`. */
export const MESES_DEL_ANUAL = 10;
export const totalDe = (p: { pen: number }, meses: number) => p.pen * (meses === 12 ? MESES_DEL_ANUAL : meses);

export const PLANES: Plan[] = [
  {
    id: "basico",
    nombre: "Básico",
    usd: 12,
    pen: 45,
    usuarios: 2,
    productos: 1000,
    para: "Para el negocio que atiende el dueño, solo o con una persona más.",
    incluye: ["Todas las aplicaciones", "2 usuarios", "1,000 productos", "Exportación a Excel y CSV", "Soporte por correo"],
  },
  {
    id: "business",
    nombre: "Negocio",
    usd: 29,
    pen: 109,
    usuarios: 5,
    productos: 10000,
    para: "Para la empresa que ya tiene vendedores, almacén y un catálogo grande.",
    incluye: ["Todas las aplicaciones", "5 usuarios", "10,000 productos", "Exportación a Excel y CSV", "Soporte por correo"],
  },
];

/** Lo que cuesta emitir con Nubefact, que se contrata aparte. Publicado en su web el día indicado. */
export const NUBEFACT = guia.nubefact;

/** Meta interna de ingreso mensual por suscripciones, en dólares. No es un pronóstico. */
export const META_MRR = 5000;

/** Lo que el equipo puede activar. Pro no se publica: se cotiza a quien necesita más usuarios o productos. */
export const PLANES_ASIGNABLES = [
  ...PLANES.map(({ id, nombre, usd, pen }) => ({ id, nombre, usd, pen })),
  { id: "pro", nombre: "Pro (a medida)", usd: 79, pen: 289 },
];
/** Los planes de «Una aplicación» ya no se venden, pero pueden aparecer en el historial. */
export const nombreDePlan = (id: string) => PLANES_ASIGNABLES.find((p) => p.id === id)?.nombre ?? "Una aplicación (plan anterior)";

export type Sector = {
  slug: string;
  nombre: string;
  tituloSeo: string;
  descripcionSeo: string;
  titular: string;
  entrada: string;
  situaciones: { titulo: string; hoy: string; con: string }[];
  empezar: string[];
  limites: string;
  preguntas: { p: string; r: string }[];
};

const PRECIO_SECTOR = `Desde S/ ${PLANES[0].pen} al mes por empresa, con todas las aplicaciones, ${PLANES[0].usuarios} usuarios y ${PLANES[0].productos.toLocaleString("en-US")} productos. Con ${PLANES[1].usuarios} usuarios y hasta ${PLANES[1].productos.toLocaleString("en-US")} productos, S/ ${PLANES[1].pen}. Hay ${DIAS_PRUEBA} días de prueba sin tarjeta.`;

export const SECTORES: Sector[] = [
  {
    slug: "ferreterias",
    nombre: "Ferreterías",
    tituloSeo: "Sistema para ferreterías: inventario y ventas",
    descripcionSeo:
      "Sistema para ferreterías en Perú: stock por metro, kilo o unidad, cotizaciones, ventas y fiados. Desde S/ 45 al mes, con 14 días de prueba sin tarjeta.",
    titular: "Sistema para ferreterías con miles de productos.",
    entrada:
      "Tornillos por unidad, cable por metro, cemento por bolsa. Una ferretería mueve muchos ítems de poco valor, y ahí es donde el Excel deja de cuadrar.",
    situaciones: [
      { titulo: "Productos que se parecen", hoy: "«Codo PVC 1/2» aparece tres veces en la hoja, escrito de tres formas, y ningún saldo es el correcto.", con: "Cada producto tiene su SKU único. Si intentas repetirlo, el sistema te avisa." },
      { titulo: "Venta por metro o por kilo", hoy: "Quedan 37.5 metros de cable y se anotan como «casi un rollo».", con: "Cada producto lleva su unidad y acepta decimales. Si además lo vendes por caja o por rollo, el stock es el mismo." },
      { titulo: "Precio al maestro", hoy: "Cada vendedor recuerda, o no, a quién se le cobra menos.", con: "Marcas al cliente una vez y sus ventas salen con el precio por mayor." },
      { titulo: "Reposición", hoy: "El proveedor pasa y pides de memoria.", con: "Abres la lista de productos por reponer y la descargas en Excel para hacer el pedido. Cuando llega, registras la factura completa y sube todo el stock." },
      { titulo: "Diferencias al contar", hoy: "Falta mercadería y no hay forma de saber desde cuándo.", con: "El kardex muestra cada movimiento con fecha y responsable. El conteo queda como ajuste." },
      { titulo: "Listas de obra", hoy: "El maestro manda treinta materiales por WhatsApp y armar el precio toma media hora.", con: "En Cotizaciones buscas cada producto, sale con tu precio y descargas el PDF con tu logo." },
      { titulo: "Ventas al fiado", hoy: "Lo que debe cada maestro está en un cuaderno del mostrador.", con: "Cuentas por cobrar muestra el saldo, los abonos y los días de atraso de cada cliente." },
    ],
    empezar: ["Elige una familia de productos, por ejemplo electricidad.", "Cuéntala y pega la lista desde Excel.", "Trabaja una semana solo con esa familia antes de sumar las demás."],
    limites: "Hoy la aplicación trabaja con un almacén por empresa." + (FACTURA_ELECTRONICA ? "" : " No emite comprobantes electrónicos."),
    preguntas: [
      { p: "¿Cuánto cuesta un sistema para una ferretería?", r: PRECIO_SECTOR },
      { p: "¿Funciona con lector de código de barras?", r: "Sí. Un lector USB escribe como un teclado: apuntas y encuentra el producto por su código." },
      { p: "¿Puedo vender cable por metro o clavos por kilo?", r: "Sí. Cada producto tiene su unidad y el stock acepta decimales, por ejemplo 37.5 metros. También puedes vender el mismo producto por caja o por rollo, cada uno con su precio." },
      { p: "¿Emite boletas y facturas?", r: FACTURA_ELECTRONICA ? "Sí, desde Clientes y ventas, con tu propia cuenta de Nubefact, que se paga aparte. Inventario por sí solo no emite comprobantes." : "Todavía no. Convive con el sistema con el que hoy emites tus comprobantes." },
      { p: "¿Es un punto de venta con caja?", r: "Registra ventas y pagos, cierra la caja del día e imprime tickets de 80 mm desde el navegador. Maneja una sola caja a la vez y no cobra tarjetas." },
      { p: "¿Hay una versión gratis?", r: "Hay 14 días de prueba sin tarjeta. Si recién empiezas, también puedes usar nuestra plantilla de inventario en Excel, que es gratuita." },
    ],
  },
  {
    slug: "distribuidoras",
    nombre: "Distribuidoras y mayoristas",
    tituloSeo: "Sistema para distribuidoras y mayoristas",
    descripcionSeo:
      "Sistema para distribuidoras y mayoristas: stock al día, cotizaciones, ventas al crédito y cobranza por días de atraso. Desde S/ 45 al mes, 14 días de prueba.",
    titular: "Para distribuidoras que ya no pueden llevar el almacén en Excel.",
    entrada:
      "Cuando compras por volumen y vendes por caja, un error de stock no es una unidad: es un pedido que no sale. El primer paso es que todos miren el mismo número.",
    situaciones: [
      { titulo: "Ventas promete lo que no hay", hoy: "El vendedor consulta el stock por teléfono o confía en la hoja de ayer.", con: "Consulta el saldo desde su celular con un usuario de solo lectura." },
      { titulo: "Costo que cambia en cada compra", hoy: "El precio de venta se calcula con un costo de hace tres meses.", con: "Al registrar la factura del proveedor ves cuánto subió el costo y puedes cambiar ahí mismo el precio de venta." },
      { titulo: "Capital detenido", hoy: "Sabes que hay dinero en el almacén, pero no cuánto.", con: "El panel muestra el valor del inventario a costo y a precio de venta." },
      { titulo: "Varias personas en almacén", hoy: "Si algo falta, nadie recuerda quién lo sacó.", con: "Cada salida queda con la persona, la hora y una nota." },
      { titulo: "Crédito a 15 y 30 días", hoy: "Se despacha otro pedido a quien todavía debe el anterior.", con: "Clientes y ventas, junto con Cuentas por cobrar, avisa antes de vender si el cliente tiene deuda y cuántos días lleva atrasado." },
    ],
    empezar: ["Exporta tu lista actual con SKU, costo, precio y stock.", "Pégala en Inventario y corrige las filas que el sistema marque.", "Da acceso de solo lectura a ventas y de empleado a almacén."],
    limites: "Todavía no hay varios almacenes, lotes ni rutas de reparto. Si los necesitas desde el primer día, un ERP te servirá mejor.",
    preguntas: [
      { p: "¿Cuánto cuesta?", r: PRECIO_SECTOR },
      { p: "¿Mis vendedores pueden ver el stock sin cambiarlo?", r: "Sí. Les das un usuario de solo lectura y consultan el saldo desde su celular." },
      { p: "¿Controla lo que me deben los clientes?", r: "Sí, con Cuentas por cobrar: vencimientos, abonos parciales y lo vencido separado en 1 a 30, 31 a 60 y más de 60 días." },
      { p: "¿Maneja varios almacenes o lotes?", r: "Todavía no. Trabaja con un almacén por empresa y no controla lotes ni fechas de vencimiento." },
      { p: "¿Puedo traer mis productos desde Excel?", r: "Sí. Copias las celdas, las pegas y ves una vista previa con los errores antes de guardar." },
    ],
  },
  {
    slug: "librerias",
    nombre: "Librerías y útiles de oficina",
    tituloSeo: "Sistema para librerías: inventario y ventas",
    descripcionSeo:
      "Sistema para librerías y útiles de oficina en Perú: stock por unidad y por caja, precio por mayor, cotizaciones y ventas. Desde S/ 45 al mes, 14 días de prueba.",
    titular: "Sistema para librerías que venden por unidad y por caja.",
    entrada:
      "Un lapicero suelto, una caja de cincuenta, la lista completa de un colegio. Son muchos productos baratos, y el stock se pierde de a poco sin que nadie lo note.",
    situaciones: [
      { titulo: "Unidad, docena y caja", hoy: "Abres una caja para vender suelto y el cuaderno sigue diciendo que hay una caja cerrada.", con: "El mismo lapicero se vende por unidad o por caja, cada uno con su precio, y descuenta de un solo stock." },
      { titulo: "La lista del colegio", hoy: "Buscas veinte útiles uno por uno y sumas con calculadora.", con: "Armas la cotización con tus precios y la envías en PDF. Para el siguiente pedido parecido, la duplicas y cambias cantidades." },
      { titulo: "Empresas que compran cada mes", hoy: "Cada vendedor les da un precio distinto.", con: "Marcas al cliente una vez y sus ventas salen con tu precio por mayor." },
      { titulo: "Precio desde cierta cantidad", hoy: "Hay que recordar desde cuántos cuadernos baja el precio.", con: "Lo defines en el producto y se aplica solo al llegar a esa cantidad." },
      { titulo: "Lo que se acaba en plena temporada", hoy: "Te enteras de que no hay papel cuando el cliente ya está en la puerta.", con: "Pones un mínimo a cada producto y ves en una lista lo que toca reponer." },
      { titulo: "Pedidos que se pagan después", hoy: "La oficina paga a 15 días y nadie apuntó desde cuándo.", con: "Cuentas por cobrar muestra el saldo, la fecha y los días de atraso de cada cliente." },
    ],
    empezar: ["Empieza por lo que más sale: papel, cuadernos y lapiceros.", "Pega la lista desde Excel y agrega la presentación por caja donde la uses.", "Prueba una semana vendiendo solo esa familia desde el sistema."],
    limites: "Hoy trabaja con un almacén por empresa y una caja abierta a la vez. No controla fotocopias por contador ni datos de libros como autor o editorial.",
    preguntas: [
      { p: "¿Cuánto cuesta un sistema para una librería?", r: PRECIO_SECTOR },
      { p: "¿Puedo vender lo mismo por unidad y por caja?", r: "Sí. Creas la caja como presentación del producto, con su cantidad y su precio. El stock es uno solo." },
      { p: "¿Sirve para una librería que vende libros?", r: "Puedes llevar cada título como producto, con su ISBN en el código de barras. No tiene campos de autor o editorial ni maneja libros en consignación." },
      { p: "¿Funciona con lector de código de barras?", r: "Sí, con un lector USB: apuntas y encuentra el producto por su código." },
      { p: "¿Emite boletas y facturas?", r: FACTURA_ELECTRONICA ? "Sí, desde Clientes y ventas, en soles y con tu propia cuenta de Nubefact, que se paga aparte." : "Todavía no. Convive con el sistema con el que hoy emites tus comprobantes." },
    ],
  },
  {
    slug: "repuestos",
    nombre: "Repuestos y autopartes",
    tituloSeo: "Sistema para tiendas de repuestos y autopartes",
    descripcionSeo:
      "Sistema para tiendas de repuestos en Perú: stock por código, cotizaciones, ventas al taller y créditos por cobrar. Desde S/ 45 al mes, 14 días de prueba.",
    titular: "Sistema para tiendas de repuestos con miles de códigos.",
    entrada:
      "Dos piezas casi iguales, una letra distinta en el código y un cliente esperando. Saber si la tienes, a cuánto y cuándo entró no debería depender de quién atiende.",
    situaciones: [
      { titulo: "¿La tenemos o no?", hoy: "Alguien sube al almacén a revisar mientras el cliente espera.", con: "Escribes parte del nombre o del código, desde el celular, y ves el saldo y el precio." },
      { titulo: "Códigos que se parecen", hoy: "La misma pieza está dos veces en la hoja, con dos saldos.", con: "Cada producto tiene su SKU único. Si intentas repetirlo, el sistema te avisa." },
      { titulo: "Precio para el taller", hoy: "El mecánico de siempre reclama porque hoy le cobraron distinto.", con: "Marcas al taller como cliente por mayor y sus ventas salen con ese precio." },
      { titulo: "Cotizar una reparación", hoy: "Mandas los precios por WhatsApp y después nadie sabe qué se ofreció.", con: "Envías la cotización en PDF, queda con su número y, si la aceptan, pasa a venta sin escribirla otra vez." },
      { titulo: "La pieza que no era", hoy: "La devuelven y el stock queda mal porque solo se cambió el dinero.", con: "Registras la devolución sobre la venta original y decides si la pieza vuelve al stock. Queda quién lo hizo y cuándo." },
      { titulo: "Talleres que pagan a fin de mes", hoy: "Se les sigue vendiendo sin saber cuánto deben.", con: "Antes de vender ves si el cliente tiene deuda y cuántos días lleva atrasado." },
    ],
    empezar: ["Elige una línea, por ejemplo frenos o filtros.", "Pega tu lista con código, nombre, costo y precio. Escribe la marca y el modelo en el nombre para encontrarla después.", "Cuenta solo esa línea y trabaja una semana con ella."],
    limites: "No busca por placa, año ni modelo de vehículo, ni enlaza códigos equivalentes: lo que quieras encontrar debe estar en el nombre o en el código. Trabaja con un almacén por empresa.",
    preguntas: [
      { p: "¿Cuánto cuesta un sistema para una tienda de repuestos?", r: PRECIO_SECTOR },
      { p: "¿Puedo buscar por modelo de auto?", r: "Solo si lo escribes en el nombre del producto, por ejemplo «Pastilla de freno delantera Yaris 2015». No trae un catálogo de vehículos ni de piezas compatibles." },
      { p: "¿Controla números de serie o garantías?", r: "No. Puedes dejar una nota en la venta, pero no hay un registro de series ni de garantías." },
      { p: "¿Puedo traer mi lista desde Excel?", r: "Sí. Copias las celdas, las pegas y ves una vista previa con los errores antes de guardar." },
      { p: "¿Emite boletas y facturas?", r: FACTURA_ELECTRONICA ? "Sí, desde Clientes y ventas, en soles y con tu propia cuenta de Nubefact, que se paga aparte." : "Todavía no. Convive con el sistema con el que hoy emites tus comprobantes." },
    ],
  },
  {
    slug: "limpieza-y-embalaje",
    nombre: "Limpieza y embalaje",
    tituloSeo: "Sistema para venta de limpieza y embalaje",
    descripcionSeo:
      "Sistema para negocios de artículos de limpieza y embalaje en Perú: stock por litro, rollo o caja, cotizaciones y cobranza. Desde S/ 45 al mes, 14 días de prueba.",
    titular: "Sistema para negocios de limpieza y embalaje.",
    entrada:
      "Lejía por galón, bolsas por ciento, cinta por rollo o por caja. Tus clientes repiten el pedido, pagan a crédito y esperan el mismo precio de la última vez.",
    situaciones: [
      { titulo: "Litro, galón y bidón", hoy: "Vendes del bidón y al final del día nadie sabe cuánto queda.", con: "Llevas el stock en litros, con decimales, y vendes por litro, galón o bidón desde el mismo saldo." },
      { titulo: "El pedido de siempre", hoy: "El restaurante pide «lo mismo del mes pasado» y hay que buscarlo en el chat.", con: "En la ficha del cliente están sus compras: abres la última y ves cada producto con su precio. Si se lo cotizaste, duplicas la cotización." },
      { titulo: "Precio por volumen", hoy: "Se negocia en cada compra y a veces se vende sin ganar.", con: "Defines desde qué cantidad rige el precio por mayor y ves el margen de cada producto." },
      { titulo: "Costo que sube", hoy: "Llega la factura del proveedor más cara y sigues vendiendo al precio anterior.", con: "Al registrar la compra ves cuánto subió el costo y puedes cambiar ahí mismo el precio de venta." },
      { titulo: "Clientes a crédito", hoy: "Hoteles y oficinas pagan a 30 días y la cobranza se hace de memoria.", con: "La lista empieza por lo más vencido. Puedes enviar un recordatorio por WhatsApp con un link para pagarte por Yape, Plin o transferencia." },
    ],
    empezar: ["Elige los veinte productos que más rotan.", "Decide en qué unidad cuentas cada uno: la más chica que vendes, como litro, rollo o bolsa.", "Pega la lista, agrega las presentaciones que vendes y trabaja una semana con ellos."],
    limites: "No controla lotes ni fechas de vencimiento, no calcula fórmulas si preparas tus propios productos y no arma rutas de reparto. Trabaja con un almacén por empresa.",
    preguntas: [
      { p: "¿Cuánto cuesta?", r: PRECIO_SECTOR },
      { p: "¿Puedo comprar por bidón y vender por litro?", r: "Sí. Registras el producto en litros y el bidón como presentación, con los litros que trae y su precio de venta." },
      { p: "¿Sirve si fabrico mis propios productos de limpieza?", r: "Solo para lo ya terminado: registras la entrada y lo vendes. No descuenta insumos ni calcula fórmulas de producción." },
      { p: "¿Avisa cuando un producto está por vencer?", r: "No. Si necesitas controlar vencimientos o lotes, todavía no es para ti." },
      { p: "¿Emite boletas y facturas?", r: FACTURA_ELECTRONICA ? "Sí, desde Clientes y ventas, en soles y con tu propia cuenta de Nubefact, que se paga aparte." : "Todavía no. Convive con el sistema con el que hoy emites tus comprobantes." },
    ],
  },
];

export const sectorPorSlug = (slug: string) => SECTORES.find((s) => s.slug === slug);
