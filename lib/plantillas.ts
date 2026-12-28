/** Plantillas de Excel de /recursos. Los archivos los genera scripts/plantillas.py; el ejemplo de cada página es el mismo del archivo. */
export type Plantilla = {
  slug: string;
  archivo: string;
  nombre: string;
  resumen: string;
  tituloSeo: string;
  descripcionSeo: string;
  titular: string;
  entrada: string;
  trae: string[];
  ejemplo: { titulo: string; cabeceras: string[]; filas: string[][]; nota: string };
  pasos: string[];
  secciones: { titulo: string; parrafos: string[] }[];
  limite: string;
  app: string;
  cierre: { titulo: string; texto: string };
  preguntas: { p: string; r: string }[];
  lecturas: { href: string; texto: string }[];
};

export const PLANTILLAS: Plantilla[] = [
  {
    slug: "formato-kardex-excel",
    archivo: "kardex.xlsx",
    nombre: "Formato de kardex",
    resumen: "Valorizado por promedio ponderado y en unidades, con las fórmulas puestas.",
    tituloSeo: "Formato de kardex en Excel gratis, con fórmulas",
    descripcionSeo: "Descarga un kardex en Excel con promedio ponderado: entradas, salidas y saldo con fórmulas, un ejemplo resuelto y una hoja solo en unidades. Sin registro.",
    titular: "Formato de kardex en Excel, con fórmulas.",
    entrada: "Anota la cantidad y el costo de lo que entra, y la cantidad de lo que sale. El saldo y el costo promedio se calculan solos.",
    trae: ["Kardex valorizado con el método de promedio ponderado.", "Kardex en unidades, para quien solo controla cantidades.", "200 filas por hoja y el saldo en rojo si sacas más de lo que hay."],
    ejemplo: {
      titulo: "Ejemplo resuelto: martillo de 16 oz",
      cabeceras: ["Fecha", "Detalle", "Entra", "Sale", "Costo unit.", "Saldo", "Costo promedio", "Valor"],
      filas: [
        ["2 dic", "Stock inicial", "20", "", "18.00", "20", "18.00", "360.00"],
        ["3 dic", "Venta", "", "6", "18.00", "14", "18.00", "252.00"],
        ["5 dic", "Compra", "30", "", "19.10", "44", "18.75", "825.00"],
        ["9 dic", "Venta", "", "10", "18.75", "34", "18.75", "637.50"],
        ["12 dic", "Ajuste por conteo", "", "2", "18.75", "32", "18.75", "600.00"],
      ],
      nota: "La compra del 5 de diciembre cambia el promedio: (252 + 573) ÷ 44 = 18.75. Las ventas nunca lo cambian.",
    },
    pasos: ["Borra los datos de ejemplo de las celdas blancas. Las grises tienen fórmulas.", "Duplica la hoja: una por cada producto.", "Escribe el stock inicial como primera entrada, con su costo.", "En cada compra anota cantidad y costo unitario. En cada venta, solo la cantidad.", "Cuando cuentes y no cuadre, registra la diferencia como ajuste."],
    secciones: [
      { titulo: "Qué es un kardex", parrafos: ["Es la historia de un producto: cada entrada, cada salida y cuánto quedó después. Un saldo suelto te dice que hay 32 martillos. El kardex te dice por qué hay 32 y cuándo empezó a faltar uno."] },
      { titulo: "Cómo se calcula el promedio ponderado", parrafos: ["Después de cada compra sumas el valor de lo que tenías y el de lo que llegó, y lo divides entre el total de unidades. Con ese costo salen las siguientes ventas, hasta la próxima compra.", "La alternativa más usada es PEPS (primeras entradas, primeras salidas): cada venta sale con el costo del lote más antiguo. Es más exacta cuando los precios cambian mucho, pero obliga a seguir cada lote por separado. Esta plantilla usa promedio."] },
      { titulo: "Kardex físico o valorizado", parrafos: ["El físico cuenta unidades y alcanza para saber qué comprar. El valorizado agrega el costo y te dice cuánto dinero tienes en mercadería y cuánto te costó lo que vendiste."] },
    ],
    limite: "Es una hoja por producto. Con diez productos funciona bien; con doscientos, nadie la mantiene al día.",
    app: "inventario",
    cierre: { titulo: "El kardex de todos tus productos, sin llenar hojas.", texto: "Inventario arma el kardex de cada producto con lo que registras, y puedes empezar pegando tu lista de Excel." },
    preguntas: [
      { p: "¿Es el formato oficial de SUNAT?", r: "No. Es una plantilla para gestionar tu negocio. SUNAT tiene sus propios formatos para el registro de inventario permanente; si tu empresa está obligada a llevarlo, confírmalo con tu contador." },
      { p: "¿Tengo que dejar mi correo para descargarlo?", r: "No. El archivo se descarga directamente, sin registro." },
      { p: "¿Funciona en Google Sheets?", r: "Las fórmulas que usa existen también en Google Sheets. Sube el archivo a Drive y ábrelo con Hojas de cálculo. Lo hemos preparado para Excel, así que revisa el ejemplo antes de usarlo." },
      { p: "¿Tiene macros?", r: "No. Solo fórmulas, así que Excel no te pedirá permisos especiales." },
    ],
    lecturas: [{ href: "/recursos/plantilla-inventario-excel", texto: "Plantilla de inventario con entradas y salidas" }, { href: "/blog/como-controlar-inventario-pequena-empresa", texto: "Cómo controlar el inventario de una pequeña empresa" }],
  },
  {
    slug: "plantilla-inventario-excel",
    archivo: "inventario.xlsx",
    nombre: "Inventario con entradas y salidas",
    resumen: "Stock actual, valor del almacén y qué toca reponer, a partir de una lista de movimientos.",
    tituloSeo: "Plantilla de inventario en Excel con entradas y salidas",
    descripcionSeo: "Plantilla de inventario en Excel gratis: registra entradas y salidas y mira el stock actual, el valor y lo que toca reponer. Sin macros y sin registro.",
    titular: "Plantilla de inventario en Excel, con entradas y salidas.",
    entrada: "Escribes tus productos una vez y anotas cada compra o venta. El stock, el valor del almacén y lo que falta comprar salen solos.",
    trae: ["Hoja de productos con stock actual, mínimo, costo y valor.", "Hoja de movimientos con lista para elegir código y tipo.", "Aviso «Reponer» cuando un producto llega a su mínimo.", "Espacio para 300 productos y 900 movimientos."],
    ejemplo: {
      titulo: "Así se ve la hoja de productos",
      cabeceras: ["Código", "Producto", "Inicial", "Entradas", "Salidas", "Stock", "Mínimo", "Estado", "Valor"],
      filas: [
        ["HER-001", "Martillo 16 oz", "24", "0", "5", "19", "6", "OK", "351.50"],
        ["OBR-001", "Cemento 42.5 kg", "40", "0", "31", "9", "30", "Reponer", "246.60"],
        ["ELE-014", "Cable THW 14 AWG (metro)", "100", "300", "49.5", "350.5", "100", "OK", "420.60"],
      ],
      nota: "Nadie escribe la columna Stock: es el inicial más las entradas menos las salidas.",
    },
    pasos: ["Borra los ejemplos de las celdas blancas en las dos hojas.", "En «Productos», escribe código, nombre, stock contado, mínimo y costo.", "En «Movimientos», anota cada entrada y salida el mismo día.", "Revisa la columna Estado antes de llamar al proveedor.", "Cuenta una parte del almacén por semana y corrige con un movimiento."],
    secciones: [
      { titulo: "Por qué registrar movimientos y no saldos", parrafos: ["La mayoría de hojas de inventario falla porque alguien borra un 14 y escribe 9. El número queda bien ese día, pero ya nadie sabe qué pasó con las otras cinco unidades. Si anotas la salida, el saldo se corrige y la explicación se conserva."] },
      { titulo: "Cómo poner un buen código", parrafos: ["Corto, único y sin datos que cambien, como el precio o el proveedor. Por ejemplo, HER-001 para herramientas y ELE-014 para electricidad. La plantilla te avisa si repites uno."] },
      { titulo: "Qué mínimo poner", parrafos: ["Lo que vendes en un día por los días que tarda el proveedor, más una reserva. Si vendes 8 al día, tarda 5 días y quieres 3 de reserva: 64 unidades."] },
    ],
    limite: "Excel funciona mientras una sola persona edita el archivo. Si dos lo abren a la vez, o cada vendedor tiene su copia, el stock deja de ser confiable.",
    app: "inventario",
    cierre: { titulo: "¿Ya son varios anotando en la misma hoja?", texto: "En Inventario cada persona registra desde su celular y todos ven el mismo stock. Pegas tu lista de Excel y sigues donde te quedaste." },
    preguntas: [
      { p: "¿La plantilla es gratis?", r: "Sí. Se descarga sin registro y puedes modificarla para tu negocio." },
      { p: "¿Puedo usar un lector de código de barras?", r: "Un lector USB escribe como un teclado: pon el cursor en la columna Código de «Movimientos» y lee la etiqueta. El código debe ser el mismo que escribiste en «Productos»." },
      { p: "¿Qué hago si tengo más de 300 productos?", r: "Puedes copiar las filas con sus fórmulas hacia abajo y ampliar los rangos. A partir de ese tamaño el archivo se vuelve lento de mantener y suele convenir un sistema." },
      { p: "¿Sirve para ferretería, bodega o tienda?", r: "Sí, para cualquier negocio que compra y vende productos con un solo almacén. No maneja lotes ni fechas de vencimiento." },
    ],
    lecturas: [{ href: "/recursos/formato-kardex-excel", texto: "Formato de kardex en Excel" }, { href: "/recursos/punto-de-reposicion", texto: "Calculadora de punto de reposición" }, { href: "/blog/excel-o-sistema-de-inventario", texto: "Excel o sistema de inventario: cuándo conviene cambiar" }],
  },
  {
    slug: "formato-cotizacion-excel",
    archivo: "cotizacion.xlsx",
    nombre: "Formato de cotización",
    resumen: "Con descuento por línea, IGV y total, lista para guardar en PDF.",
    tituloSeo: "Formato de cotización en Excel con IGV, gratis",
    descripcionSeo: "Descarga un formato de cotización en Excel con IGV, descuentos, vigencia y condiciones. Calcula el total solo y sale en una hoja A4 para enviar en PDF.",
    titular: "Formato de cotización en Excel, con el IGV calculado.",
    entrada: "Pon cantidades y precios. El descuento, el subtotal, el IGV y el total se calculan solos, y la hoja sale en un A4 para enviarla en PDF.",
    trae: ["20 líneas con descuento por producto.", "Subtotal, IGV y total, con la tasa en una celda que puedes cambiar.", "Fecha de vigencia, forma de pago y plazo de entrega.", "Ajustada a una hoja A4."],
    ejemplo: {
      titulo: "Ejemplo: materiales eléctricos para una obra",
      cabeceras: ["Descripción", "Cantidad", "Precio sin IGV", "Dscto.", "Importe"],
      filas: [
        ["Cable THW 14 AWG (metro)", "200", "1.78", "", "356.00"],
        ["Tomacorriente doble", "24", "8.50", "5 %", "193.80"],
        ["Interruptor simple", "12", "6.90", "", "82.80"],
        ["Subtotal", "", "", "", "632.60"],
        ["IGV 18 %", "", "", "", "113.87"],
        ["Total", "", "", "", "S/ 746.47"],
      ],
      nota: "Si tus precios ya incluyen IGV, divídelos entre 1.18 antes de escribirlos.",
    },
    pasos: ["Escribe los datos de tu empresa o inserta tu logo.", "Completa el cliente, el número y hasta cuándo respetas el precio.", "Llena descripción, cantidad y precio sin IGV.", "Revisa las condiciones y guárdala como PDF.", "Para la siguiente, guarda una copia con otro número."],
    secciones: [
      { titulo: "Qué debe llevar una cotización", parrafos: ["Tus datos, los del cliente, un número, la fecha, el detalle de lo que ofreces, el total y si incluye IGV. Agrega siempre la vigencia: sin ella, el cliente puede pedirte en marzo el precio de diciembre."] },
      { titulo: "Di claro si el precio incluye IGV", parrafos: ["Es la causa más común de discusiones. Un total de S/ 632.60 «más IGV» termina en S/ 746.47. Muestra las tres cifras: subtotal, IGV y total."] },
      { titulo: "Después de enviarla", parrafos: ["Anota cuándo volverás a preguntar. Muchas cotizaciones no se pierden por precio, sino porque nadie las siguió."] },
    ],
    limite: "La plantilla hace el documento, pero no te dice cuáles siguen sin respuesta ni cuáles vencen mañana.",
    app: "cotizaciones",
    cierre: { titulo: "Cotiza y sabe cuáles siguen sin respuesta.", texto: "Cotizaciones numera cada una, genera el PDF con tu logo y te muestra las que están por vencer." },
    preguntas: [
      { p: "¿Una cotización reemplaza a la factura?", r: "No. Es una oferta de precio. Cuando vendes, debes emitir el comprobante de pago que corresponda." },
      { p: "¿Cotización y proforma son lo mismo?", r: "En el uso diario de muchos negocios en Perú, sí: ambas informan precio y condiciones antes de vender." },
      { p: "¿Puedo cambiar la tasa del IGV?", r: "Sí. Está en una celda junto al IGV. Cámbiala si a tu negocio le corresponde una tasa distinta del 18 %." },
      { p: "¿Cómo la convierto en PDF?", r: "En Excel: Archivo, Guardar como, y elige PDF. Está ajustada para caber en una hoja A4." },
    ],
    lecturas: [{ href: "/recursos/calculadora-igv", texto: "Calculadora de IGV" }, { href: "/recursos/margen-de-ganancia", texto: "Calculadora de margen y precio de venta" }],
  },
  {
    slug: "cuentas-por-cobrar-excel",
    archivo: "cuentas-por-cobrar.xlsx",
    nombre: "Control de cuentas por cobrar",
    resumen: "Quién te debe, cuánto y con cuántos días de atraso, con abonos parciales.",
    tituloSeo: "Control de cuentas por cobrar en Excel, gratis",
    descripcionSeo: "Plantilla gratis de cuentas por cobrar en Excel: ventas al crédito, abonos parciales, saldo por documento y días de atraso calculados cada día. Sin registro.",
    titular: "Control de cuentas por cobrar en Excel.",
    entrada: "Anota tus ventas al crédito y los pagos que recibes. La hoja calcula el saldo de cada una, cuándo vence y cuántos días lleva atrasada.",
    trae: ["Vencimiento y días de atraso, actualizados al abrir el archivo.", "Abonos parciales en su propia hoja.", "Totales por cobrar, vencido y vencido hace más de 30 días.", "Espacio para 200 documentos y 400 abonos."],
    ejemplo: {
      titulo: "Ejemplo al 20 de diciembre",
      cabeceras: ["Documento", "Cliente", "Vence", "Importe", "Abonado", "Saldo", "Atraso", "Estado"],
      filas: [
        ["F001-120", "Constructora de ejemplo", "5 dic", "850.00", "300.00", "550.00", "15 días", "Vencido"],
        ["F001-131", "Bodega de ejemplo", "16 dic", "420.00", "0.00", "420.00", "4 días", "Vencido"],
        ["F001-140", "Taller de ejemplo", "9 ene", "1,200.00", "600.00", "600.00", "0", "Al día"],
        ["F001-098", "Bodega de ejemplo", "4 nov", "380.00", "380.00", "0.00", "0", "Pagado"],
      ],
      nota: "Por cobrar: S/ 1,570.00. Vencido: S/ 970.00. En tu archivo los días de atraso cambian según la fecha en que lo abras.",
    },
    pasos: ["Borra los ejemplos de las celdas blancas en las dos hojas.", "Registra cada venta al crédito con su documento, fecha, días de crédito e importe.", "Anota cada pago en «Abonos», aunque sea parcial.", "Filtra por «Vencido» y ordena por días de atraso.", "Llama en ese orden y anota qué te respondieron."],
    secciones: [
      { titulo: "Por qué separar ventas y abonos", parrafos: ["Si restas el pago directamente del importe, pierdes la historia: ya no sabes cuánto debía al inicio ni cuándo pagó. Con los abonos aparte puedes mostrarle al cliente cada pago, y las discusiones terminan rápido."] },
      { titulo: "A quién cobrar primero", parrafos: ["Empieza por lo que lleva más días vencido, no por lo más grande. Mientras más tiempo pasa, más cuesta cobrar. Luego llama a quien vence esta semana: un aviso a tiempo evita el atraso."] },
      { titulo: "Antes de volver a fiar", parrafos: ["Filtra por el nombre del cliente y mira si tiene algo vencido. Define una regla simple y cúmplela con todos, por ejemplo: con una deuda vencida, la siguiente venta es al contado."] },
    ],
    limite: "Depende de que alguien abra el archivo. Si el vendedor no lo mira antes de vender, le vuelve a dar crédito a quien ya debe.",
    app: "cuentas-por-cobrar",
    cierre: { titulo: "Que la deuda se vea antes de vender.", texto: "Cuentas por cobrar ordena a quién llamar hoy y, con Clientes y ventas, avisa si el cliente todavía te debe." },
    preguntas: [
      { p: "¿Calcula intereses o mora?", r: "No. Muestra el saldo y los días de atraso. Si cobras mora, agrégala como un documento aparte." },
      { p: "¿Sirve para lo que fío en una bodega?", r: "Sí. En vez del número de factura escribe un número propio para cada fiado. Lo importante es que no se repita." },
      { p: "¿Puedo registrar un pago que cubre varias facturas?", r: "Sí. Divídelo en una fila de abono por cada factura, con la parte que le corresponde." },
      { p: "¿Necesito registrarme?", r: "No. El archivo se descarga directamente." },
    ],
    lecturas: [{ href: "/blog/mensajes-para-cobrar-a-un-cliente", texto: "Mensajes para cobrar a un cliente por WhatsApp" }, { href: "/recursos/margen-de-ganancia", texto: "Calculadora de margen y precio de venta" }],
  },
  {
    slug: "cierre-de-caja-excel",
    archivo: "cierre-de-caja.xlsx",
    nombre: "Formato de cierre de caja",
    resumen: "Apertura, arqueo por billetes y monedas, diferencia y resumen del mes.",
    tituloSeo: "Formato de cierre de caja diario en Excel, gratis",
    descripcionSeo: "Descarga un formato de apertura y cierre de caja en Excel: arqueo de billetes y monedas en soles, diferencia automática, Yape y tarjeta, y resumen del mes.",
    titular: "Formato de cierre de caja diario en Excel.",
    entrada: "Escribe con cuánto abriste, lo que entró y lo que salió en efectivo, y cuenta los billetes. La hoja te dice si cuadra, falta o sobra.",
    trae: ["Arqueo con todos los billetes y monedas en soles.", "Diferencia entre lo que debe haber y lo contado.", "Comparación aparte de Yape, Plin, tarjeta y transferencia.", "Resumen del mes con 31 cierres y espacio para firmas."],
    ejemplo: {
      titulo: "Un cierre resuelto",
      cabeceras: ["Efectivo", "Importe S/"],
      filas: [["Efectivo al abrir", "100.00"], ["+ Ventas en efectivo", "845.50"], ["+ Abonos de clientes en efectivo", "120.00"], ["− Gastos pagados de la caja", "35.00"], ["− Retiros del dueño", "500.00"], ["− Devoluciones en efectivo", "18.00"], ["Debe haber", "512.50"], ["Contado", "512.00"], ["Diferencia", "−0.50 (falta)"]],
      nota: "Son los datos de ejemplo del archivo. Los S/ 310 que entraron por Yape no aparecen aquí: no están en el cajón.",
    },
    pasos: ["Al abrir, cuenta el sencillo y anótalo.", "Durante el día guarda un papel por cada gasto o retiro.", "Al cerrar, cuenta los billetes y las monedas antes de mirar cuánto debe haber.", "Escribe las ventas en efectivo, los gastos y los retiros.", "Anota la causa de la diferencia y pasa la fila al resumen del mes."],
    secciones: [
      { titulo: "Cómo se hace un cierre de caja", parrafos: ["Suma lo que había al abrir, las ventas en efectivo, los abonos y otros ingresos. Resta gastos, retiros y devoluciones. El resultado es lo que debe haber en el cajón. Después cuenta el dinero y compara."] },
      { titulo: "Arqueo y cierre no son lo mismo", parrafos: ["El arqueo es contar el dinero y compararlo con lo esperado; puedes hacerlo a cualquier hora y sin avisar. El cierre es el arqueo del final del día o del turno, con el que se entrega la caja."] },
      { titulo: "Por qué no cuadra la caja", parrafos: ["Lo más común: un vuelto mal dado, un gasto sin anotar, una venta por Yape registrada como efectivo o un retiro del dueño que nadie escribió. Revisa en ese orden. Si la falta se repite el mismo día o turno, ya no es un descuido aislado."] },
    ],
    limite: "La hoja cree lo que escribes. Si una venta no se anotó, no la ve: la diferencia aparece, pero no te dice cuál fue.",
    app: "ventas",
    cierre: { titulo: "Que la caja se arme sola.", texto: "En Clientes y ventas, cada cobro en efectivo entra a la caja abierta. Al cerrar solo cuentas el dinero y ves la diferencia." },
    preguntas: [
      { p: "¿Puedo cambiar los billetes y monedas?", r: "Sí. Vienen los del sol peruano. En otro país, cambia los valores de la primera columna del conteo." },
      { p: "¿Yape y Plin se suman a la caja?", r: "No al efectivo, porque ese dinero no está en el cajón. La hoja los compara aparte con lo que muestra cada aplicación." },
      { p: "¿Qué hago si falta dinero?", r: "Anota la diferencia tal como salió y busca la causa. No la completes de tu bolsillo ni la escondas: si no queda escrita, no verás que se repite." },
      { p: "¿Necesito registrarme?", r: "No. El archivo se descarga directamente." },
    ],
    lecturas: [{ href: "/recursos/cuentas-por-cobrar-excel", texto: "Control de cuentas por cobrar en Excel" }, { href: "/blog/cuanto-cuesta-un-sistema-de-ventas-en-peru", texto: "Cuánto cuesta un sistema de ventas en Perú" }],
  },
  {
    slug: "lista-de-productos-de-ferreteria-excel",
    archivo: "lista-ferreteria.xlsx",
    nombre: "Lista de productos de ferretería",
    resumen: "187 productos con código, categoría y unidad, para no empezar de cero.",
    tituloSeo: "Lista de productos de ferretería en Excel, gratis",
    descripcionSeo: "Descarga una lista de 187 productos de ferretería en Excel, con código, categoría y unidad de venta. Completa tus costos, precios y stock. Sin registro.",
    titular: "Lista de productos de ferretería en Excel.",
    entrada: "187 productos de uso común, ordenados en nueve categorías. Borras lo que no vendes, agregas lo tuyo y completas costo, precio y stock.",
    trae: ["Código único por producto, con el prefijo de su categoría.", "Unidad de venta: metro, kilo, bolsa, galón o par.", "Columnas para costo, precio, stock y mínimo.", "Aviso si repites un código y filas libres para agregar."],
    ejemplo: {
      titulo: "Una muestra de la lista",
      cabeceras: ["Nombre", "Código", "Categoría", "Unidad"],
      filas: [["Tubo PVC 1/2\" x 5 m", "GAS-001", "Gasfitería", "unidad"], ["Cable THW 14 AWG", "ELE-001", "Electricidad", "metro"], ["Clavo para madera 2\"", "FIJ-001", "Fijación", "kilo"], ["Cemento Portland tipo I 42.5 kg", "OBR-001", "Obra", "bolsa"], ["Pintura látex blanca 1 gal", "PIN-001", "Pinturas", "galón"], ["Martillo de uña 16 oz", "HER-001", "Herramientas", "unidad"]],
      nota: "También hay cerrajería, adhesivos y seguridad. No trae marcas ni precios.",
    },
    pasos: ["Filtra por categoría y borra lo que no vendes.", "Cambia los nombres por los que usa tu equipo.", "Escribe tu costo y tu precio.", "Cuenta una categoría por día y anota el stock.", "Pon un mínimo a lo que más se vende."],
    secciones: [
      { titulo: "Por qué no trae precios", parrafos: ["El precio de un cable o de un saco de cemento cambia con la ciudad, la marca, el proveedor y la semana. Una lista con precios ajenos te haría vender mal. Pon tu costo y calcula el precio con el margen que necesitas."] },
      { titulo: "Cómo nombrar los productos", parrafos: ["Usa siempre el mismo orden: qué es, material, medida y marca. «Codo PVC 1/2\" x 90°» se encuentra; «codo chico» no. Así evitas tener el mismo producto escrito de tres formas, cada uno con su propio saldo."] },
      { titulo: "Por dónde empezar a contar", parrafos: ["No intentes contar toda la ferretería en un domingo. Empieza por la categoría que más se vende, termínala y ponla en uso. Con electricidad o gasfitería al día ya notarás la diferencia."] },
    ],
    limite: "Es una lista, no un control de stock: la cantidad no baja cuando vendes. Para anotar entradas y salidas usa la plantilla de inventario.",
    app: "inventario",
    cierre: { titulo: "Pégala y empieza a vender.", texto: "Inventario lee esta lista tal como está: copias las filas desde Excel, revisas la vista previa y guardas." },
    preguntas: [
      { p: "¿Trae precios de Perú?", r: "No, y no los inventamos. Las columnas están listas para que pongas los tuyos." },
      { p: "¿Puedo agregar más productos?", r: "Sí. Al final hay 60 filas libres. Usa un código que no esté en la lista." },
      { p: "¿Cómo la paso a DeveloClick?", r: "Copia desde la fila de títulos hasta la última y pégala en Productos, en «Pegar desde Excel». Verás una vista previa antes de guardar." },
      { p: "¿Necesito registrarme?", r: "No. El archivo se descarga directamente." },
    ],
    lecturas: [{ href: "/soluciones/ferreterias", texto: "Sistema para ferreterías" }, { href: "/recursos/plantilla-inventario-excel", texto: "Plantilla de inventario con entradas y salidas" }, { href: "/recursos/margen-de-ganancia", texto: "Calculadora de margen y precio de venta" }],
  },
];

export const plantillaPorSlug = (slug: string) => PLANTILLAS.find((p) => p.slug === slug);
