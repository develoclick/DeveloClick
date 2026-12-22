/**
 * Catálogo comercial: fuente única de la web pública.
 * Los planes se repiten en la tabla `plans`, que es la que aplica los límites;
 * tests/db/catalogo.test.ts falla si dejan de coincidir.
 */

export type Estado = "disponible" | "acceso-anticipado" | "en-desarrollo";
export type Categoria = "Inventario" | "Ventas" | "Administración" | "Finanzas";

export type App = {
  slug: string;
  nombre: string;
  estado: Estado;
  categorias: Categoria[];
  icono: "cajas" | "documento" | "personas" | "calendario";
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
      "Controla stock, entradas, salidas y productos por reponer. Pega tu lista desde Excel y empieza el mismo día. Desde US$ 12 al mes.",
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
      "No emite facturas ni boletas electrónicas.",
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
      "Haz cotizaciones en PDF con tu logo, impuestos, descuentos y vencimiento, y dales seguimiento. Úsala sola o con tu inventario. Desde US$ 12 al mes.",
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
      "No reserva ni descuenta stock al aceptarse. Todavía no convierte la cotización en venta.",
    ],
    preguntas: [
      { p: "¿Funciona sin contratar Inventario?", r: "Sí. Escribes las líneas a mano. Con Inventario, además, buscas tus productos y ves el stock." },
      { p: "¿Puedo cotizar en dólares?", r: "Sí, en la moneda de tu empresa o en dólares. No convierte precios: el tipo de cambio lo decides tú." },
      { p: "¿Qué pasa si el cliente pide un cambio?", r: "Creas una nueva versión con el mismo número. Al emitirla reemplaza a la anterior, que se conserva para consulta." },
      { p: "¿Puedo poner mis condiciones y mi cuenta bancaria?", r: "Sí. Las escribes una vez en los ajustes y aparecen en cada cotización nueva, donde puedes cambiarlas." },
      { p: "¿Se envía sola al cliente?", r: "No. Descargas el PDF y lo mandas por el canal que ya usas." },
    ],
    lecturas: [{ href: "/recursos/margen-de-ganancia", texto: "Calculadora de margen y precio de venta" }],
    capturas: {
      principal: { archivo: "cotizacion.png", ancho: 2400, alto: 1500, alt: "Cotización emitida a un cliente, con sus líneas, impuesto, total y opciones para registrar la respuesta." },
      uso: { archivo: "cotizaciones.png", ancho: 2000, alto: 1300, alt: "Lista de cotizaciones con su estado, vencimiento y próxima acción." },
    },
  },
  {
    slug: "ventas",
    nombre: "Clientes y ventas",
    estado: "en-desarrollo",
    categorias: ["Ventas", "Administración"],
    icono: "personas",
    resumen: "El historial de cada cliente y lo que vendiste hoy.",
    titular: "Lo que cada cliente compró, en un solo lugar.",
    entrada:
      "Una base de clientes con su historial de compras y un registro de ventas sencillo que descuenta el stock. Es lo siguiente en nuestra hoja de ruta.",
    tituloSeo: "Control de ventas y clientes para pequeñas empresas",
    descripcionSeo:
      "Base de clientes, historial y registro de ventas que descuenta stock. En desarrollo: cuéntanos cómo registras tus ventas hoy.",
    problema: [
      "Los datos de los clientes están repartidos entre el celular de cada vendedor.",
      "Para saber cuánto se vendió en el día hay que juntar cuadernos y mensajes.",
      "Cuando un vendedor se va, se lleva la relación con sus clientes.",
    ],
    funciones: [
      { titulo: "Ficha de cliente", texto: "Contacto, notas e historial de compras y cotizaciones." },
      { titulo: "Registro de ventas", texto: "Productos, cantidades y método de pago, con descuento automático del stock." },
      { titulo: "Reportes básicos", texto: "Ventas por día, por producto y por cliente." },
    ],
    pasos: [
      { titulo: "Registra la venta", texto: "Cliente, productos y cómo pagó." },
      { titulo: "El stock se descuenta", texto: "Sin anotarlo dos veces si también usas Inventario." },
      { titulo: "Revisa el día", texto: "Total vendido y qué se vendió." },
    ],
    paraQuien: ["Negocios con dos o más vendedores que necesitan compartir clientes y stock."],
    noEs: ["No será un punto de venta con caja registradora ni emitirá comprobantes electrónicos en su primera versión."],
    preguntas: [
      { p: "¿Cuándo estará lista?", r: "Es la siguiente que construiremos. Publicaremos la fecha cuando esté en pruebas." },
      { p: "¿Es un CRM?", r: "Cubre lo básico: clientes, historial y seguimiento. No incluye campañas ni automatizaciones de marketing." },
    ],
    lecturas: [{ href: "/blog/crm-para-empresas-guia", texto: "Cómo elegir e implementar un CRM" }],
  },
  {
    slug: "cuentas-por-cobrar",
    nombre: "Cuentas por cobrar",
    estado: "en-desarrollo",
    categorias: ["Finanzas"],
    icono: "calendario",
    resumen: "Quién te debe, cuánto y desde cuándo.",
    titular: "Cobra a tiempo porque sabes a quién llamar hoy.",
    entrada:
      "Registro de ventas al crédito, pagos parciales y vencimientos. Queremos construirla con negocios que ya venden al crédito: si es tu caso, conversemos.",
    tituloSeo: "Control de cuentas por cobrar para pymes",
    descripcionSeo:
      "Créditos, pagos parciales y vencimientos por cliente en una lista. En desarrollo: ayúdanos a definirla con tu caso.",
    problema: [
      "Las deudas se anotan en un cuaderno y los pagos parciales, en otro.",
      "Se le vuelve a vender al crédito a quien ya tiene una deuda vencida.",
      "Cobras cuando te falta efectivo, no cuando vence el plazo.",
    ],
    funciones: [
      { titulo: "Deuda por cliente", texto: "Saldo, vencimientos y pagos parciales en una sola ficha." },
      { titulo: "Lista del día", texto: "Lo que vence hoy, esta semana y lo que ya venció." },
      { titulo: "Registro de gestiones", texto: "Qué te respondió el cliente y cuándo volver a llamar." },
    ],
    pasos: [
      { titulo: "Registra el crédito", texto: "Cliente, monto y fecha de vencimiento." },
      { titulo: "Anota los pagos", texto: "El saldo se actualiza con cada abono." },
      { titulo: "Cobra por prioridad", texto: "Empieza por lo que más días lleva vencido." },
    ],
    paraQuien: ["Distribuidoras y mayoristas que venden a 7, 15 o 30 días."],
    noEs: ["No reportará a centrales de riesgo ni gestionará cobranza judicial."],
    preguntas: [
      { p: "¿Cuándo estará lista?", r: "No tiene fecha. La prioridad depende de cuántos negocios nos la pidan." },
      { p: "¿Enviará recordatorios por WhatsApp?", r: "Lo estamos evaluando. No lo incluiremos en la descripción hasta que funcione." },
    ],
    lecturas: [],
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

export const PLANES: Plan[] = [
  {
    id: "inventario",
    nombre: "Una aplicación",
    usd: 12,
    pen: 45,
    usuarios: 2,
    productos: 1000,
    para: "Para resolver una sola cosa: Inventario o Cotizaciones.",
    incluye: ["1 aplicación, la que elijas", "2 usuarios", "1,000 productos con Inventario", "Exportación a Excel y CSV", "Soporte por correo"],
  },
  {
    id: "business",
    nombre: "Business",
    usd: 29,
    pen: 109,
    usuarios: 5,
    productos: 10000,
    para: "Para un equipo que quiere sumar aplicaciones según se publiquen.",
    incluye: ["Todas las aplicaciones publicadas", "5 usuarios", "10,000 productos", "Exportación a Excel y CSV", "Soporte por correo"],
  },
  {
    id: "pro",
    nombre: "Pro",
    usd: 79,
    pen: 289,
    usuarios: 20,
    productos: 50000,
    para: "Para equipos grandes que quieren que los acompañemos al empezar.",
    incluye: ["Todas las aplicaciones publicadas", "20 usuarios", "50,000 productos", "Carga inicial de productos hecha por nosotros", "Sesión de capacitación por videollamada"],
  },
];

/** Lo que el equipo puede activar: «Una aplicación» existe en la base con cada aplicación por separado. */
export const PLANES_ASIGNABLES = [
  { id: "inventario", nombre: "Una aplicación (Inventario)", usd: 12 },
  { id: "cotizaciones", nombre: "Una aplicación (Cotizaciones)", usd: 12 },
  ...PLANES.slice(1).map(({ id, nombre, usd }) => ({ id, nombre, usd })),
];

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
};

export const SECTORES: Sector[] = [
  {
    slug: "ferreterias",
    nombre: "Ferreterías",
    tituloSeo: "Sistema de inventario para ferreterías",
    descripcionSeo:
      "Control de stock para ferreterías: miles de ítems, venta por metro o kilo, reposición y kardex. Sin instalar nada.",
    titular: "Control de stock para ferreterías con miles de productos.",
    entrada:
      "Tornillos por unidad, cable por metro, cemento por bolsa. Una ferretería mueve muchos ítems de poco valor, y ahí es donde el Excel deja de cuadrar.",
    situaciones: [
      { titulo: "Productos que se parecen", hoy: "«Codo PVC 1/2» aparece tres veces en la hoja, escrito de tres formas, y ningún saldo es el correcto.", con: "Cada producto tiene su SKU único. Si intentas repetirlo, el sistema te avisa." },
      { titulo: "Venta por metro o por kilo", hoy: "Quedan 37.5 metros de cable y se anotan como «casi un rollo».", con: "Cada producto lleva su unidad y acepta decimales." },
      { titulo: "Reposición", hoy: "El proveedor pasa y pides de memoria.", con: "Abres la lista de productos por reponer y la descargas en Excel para hacer el pedido." },
      { titulo: "Diferencias al contar", hoy: "Falta mercadería y no hay forma de saber desde cuándo.", con: "El kardex muestra cada movimiento con fecha y responsable. El conteo queda como ajuste." },
    ],
    empezar: ["Elige una familia de productos, por ejemplo electricidad.", "Cuéntala y pega la lista desde Excel.", "Trabaja una semana solo con esa familia antes de sumar las demás."],
    limites: "Hoy la aplicación trabaja con un almacén por empresa y no emite comprobantes electrónicos.",
  },
  {
    slug: "distribuidoras",
    nombre: "Distribuidoras y mayoristas",
    tituloSeo: "Software de inventario para distribuidoras",
    descripcionSeo:
      "Para distribuidoras y mayoristas que controlan el stock en Excel: entradas, salidas, reposición y responsables claros.",
    titular: "Para distribuidoras que ya no pueden llevar el almacén en Excel.",
    entrada:
      "Cuando compras por volumen y vendes por caja, un error de stock no es una unidad: es un pedido que no sale. El primer paso es que todos miren el mismo número.",
    situaciones: [
      { titulo: "Ventas promete lo que no hay", hoy: "El vendedor consulta el stock por teléfono o confía en la hoja de ayer.", con: "Consulta el saldo desde su celular con un usuario de solo lectura." },
      { titulo: "Costo que cambia en cada compra", hoy: "El precio de venta se calcula con un costo de hace tres meses.", con: "Al registrar la compra anotas el costo nuevo y ves el margen que queda." },
      { titulo: "Capital detenido", hoy: "Sabes que hay dinero en el almacén, pero no cuánto.", con: "El panel muestra el valor del inventario a costo y a precio de venta." },
      { titulo: "Varias personas en almacén", hoy: "Si algo falta, nadie recuerda quién lo sacó.", con: "Cada salida queda con la persona, la hora y una nota." },
    ],
    empezar: ["Exporta tu lista actual con SKU, costo, precio y stock.", "Pégala en Inventario y corrige las filas que el sistema marque.", "Da acceso de solo lectura a ventas y de empleado a almacén."],
    limites: "Todavía no hay varios almacenes, lotes ni rutas de reparto. Si los necesitas desde el primer día, un ERP te servirá mejor.",
  },
];

export const sectorPorSlug = (slug: string) => SECTORES.find((s) => s.slug === slug);
