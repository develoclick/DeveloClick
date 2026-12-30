# Estado del proyecto

Actualizado: 28 de diciembre de 2026. La versión 2.0 está en `main`. Ventas, Cuentas por cobrar, el cobro con Mercado Pago y la facturación están publicados. Las ocho migraciones están aplicadas en Supabase; el registro funciona desde local contra esa base; el correo propio (Resend) funciona: llegó la confirmación en español y el enlace sirvió; faltan las claves en Vercel, así que la plataforma sigue cerrada.

## Fases

| Fase | Estado |
| --- | --- |
| 1. Auditoría y estrategia | Hecha |
| 2. Arquitectura, diseño y web | Hecha y probada en local |
| 3. Catálogo y SEO | Hecha y probada en local |
| 4. Acceso, empresas y roles | Hecha y probada con emulador. **Con Supabase real, recorrida solo en parte** |
| 5. Inventario | Hecha y probada con emulador. **Con Supabase real, recorrida solo en parte** |
| 6. Cotizaciones | Hecha y probada con emulador. **Con Supabase real, recorrida solo en parte** |
| — Clientes y ventas, Cuentas por cobrar | Hechas y probadas con emulador. Con Supabase real se registró una venta al contado y descontó bien el stock; **falta una al crédito con su abono** |
| 7. Integración entre aplicaciones | Hecha y probada con emulador: cotización → venta → stock y deuda |
| 8. Suscripciones y pagos | Mercado Pago encendido en producción el 23/12/2026, sin cobro real todavía. Probado el 23/12/2026 con cuentas de prueba de Mercado Pago: el cobro aprobado activó el plan, el rechazado no, y la baja conservó el acceso pagado. Falta cobrar con la cuenta real. Mientras tanto: Yape o transferencia, confirmado en `/admin` |
| — Facturación electrónica | Construida; se enciende con `CLAVE_CIFRADO`. Encendida en producción el 23/12/2026. En Nubefact DEMO se aceptaron facturas, nota de crédito y baja; las boletas quedaron enviadas. **Sin probar: emisión real** |
| 9. CRM y captación | Leads, avisos por correo al terminar la prueba y resumen interno con la meta mensual |
| — Mejoras de la auditoría, etapa 1 | Hechas y probadas con emulador: buscador, venta sin internet, celular, señal de carga. Pendientes: medir la región nueva tras desplegar y las copias de seguridad |
| 10. Lanzamiento | Pruebas listas; lanzamiento pendiente |

## 30 de diciembre: web lista para anuncios

- Botón de WhatsApp en la web pública, con un mensaje distinto según la página, y píxel de Meta con permiso del visitante. Ambos se encienden con variables en Vercel: `NEXT_PUBLIC_WHATSAPP` y `NEXT_PUBLIC_META_PIXEL_ID`.
- Los anuncios llevan a la web, no a WhatsApp: la variable de WhatsApp queda sin definir. Se mide la cuenta creada (`CompleteRegistration`), que es el resultado que debe buscar la campaña.
- Los formularios que llegan con `fbclid` y sin UTM se registran como «Facebook o Instagram».
- **Sin verificar:** la recepción de eventos en una cuenta real de Meta. Las pruebas usan un script vacío.

## 30 de diciembre: eliminar la cuenta

- La persona dueña cierra su cuenta desde Empresa, con descarga de datos, cancelación del cobro y 30 días para reabrirla. Quien fue invitado puede salir. El borrado definitivo lo confirma el equipo en `/admin/clientes/[id]`.
- Migración `20270107000001_cierre_de_cuenta`: agrega tres columnas, una tabla privada y seis funciones, y amplía siete que ya existían; no cambia datos. Se aplica **antes** que la web.
- **Sin verificar:** una cancelación real en Mercado Pago al cerrar y, con un contador, cuánto tiempo se guardan los comprobantes.

## 29 de diciembre: consulta diaria a SUNAT y reporte para el contador

- Tarea diaria que consulta los comprobantes sin respuesta, avisa al dueño de los rechazos y los muestra en el inicio. Migración `20270106000001_consulta_diaria_y_contador`: agrega una columna, un índice y tres funciones; no cambia datos.
- Excel mensual con ventas, notas de crédito, compras y lo que falta resolver.
- Avisos antes de emitir por las reglas de SUNAT de 2027.
- **Sin verificar:** la tarea corriendo en Vercel, un rechazo real de SUNAT y la opinión de un contador sobre el Excel.

## 29 de diciembre: el comprobante espera al pago

- Una venta hecha con «Cobrar con link» no emite boleta ni factura hasta que el pago esté confirmado. Excepción: el dueño o un administrador confirma que ya entregó, y queda registrado. Migración `20270104000001_comprobante_tras_el_pago`.
- Las ventas al crédito y al contado no cambian. Las ventas con link anteriores a esta migración tampoco quedan bloqueadas.

## 29 de diciembre: ventas cobradas con link

- «Cobrar con link» al vender, o «Generar link de pago» en una venta al crédito. El cliente ve el detalle, paga y avisa; al confirmar, la venta pasa a pagada y se emite la boleta o factura elegida.
- Estado de cobro en la lista, la ficha y la exportación de ventas. Migración `20270103000001_venta_con_link`: agrega una columna, una función, un disparador y dos vistas ampliadas; no cambia datos.
- **Sin verificar:** emisión real en SUNAT, y con un contador, cuándo corresponde emitir si se entrega antes de cobrar.

## 29 de diciembre: código QR en los links de pago

- Cada billetera (Yape, Plin u otra) puede llevar su QR. El navegador lo lee de la captura; se guarda el texto y la página lo dibuja nítido. Migración `20270102000001_qr_de_cobro`: agrega una columna y una función, y no cambia datos.
- La página de pago muestra el QR con el importe en computadora, y en celular permite copiar número y monto y guardar el QR.
- El importe no va dentro del QR: lo escribe quien paga y el negocio confirma a mano.
- **Sin verificar:** un QR real de Yape o Plin, ni su lectura desde un celular físico. Las pruebas usan un código ficticio que se lee de vuelta desde la pantalla y desde el archivo descargado.

## 28 de diciembre: software a medida, SEO y panel de inicio

- El inicio del panel abre con «Para atender hoy»: pagos por confirmar, clientes por llamar, deudas vencidas, cotizaciones por retomar o por vencer y productos por reponer, cada uno con su botón. Usa datos que ya se cargaban; no hay migración.
- Página `/software-a-medida`, sección en la portada y enlaces en menú, pie, precios y negocios. No publica precios, plazos ni clientes: no hay datos reales que mostrar.
- Dos plantillas de Excel (cierre de caja y lista de ferretería) y dos guías (precios de sistemas y mensajes de cobranza). Palabras clave y público en `docs/business/seo-strategy.md`.
- Sin verificar: las plantillas se recalcularon con una biblioteca, no se abrieron en Microsoft Excel. No se conoce el volumen de búsqueda.

## Verificado

| Comprobación | Resultado |
| --- | --- |
| Tipos, lint y build | Sin errores |
| Pruebas unitarias y de base de datos | 195 de 195 |
| Recorridos en Chrome, escritorio y móvil | 44 de 44. Mercado Pago y Nubefact son servidores falsos |
| `npm audit` | 0 avisos |
| Accesibilidad automática (axe, WCAG 2.1 AA) | Sin infracciones en las páginas del sitemap ni en las del panel recorridas |

### Rendimiento de la home

Móvil simulado, CPU ×4, 1.6 Mbps, mediana de 3.

| | Web actual | Web nueva (local) |
| --- | --- | --- |
| Peso total | 480 KB | 276–313 KB |
| JavaScript | 257 KB | 162–168 KB |
| LCP | La herramienta no lo registró | 2.0–2.2 s |
| CLS | 0 | 0 |
| Bloqueo del hilo | 788 ms | 418–569 ms |

La web actual se midió por internet y la nueva en local: el peso es comparable; los tiempos, solo orientativos. INP exige usuarios reales y **no está medido**. Repetir tras desplegar.

## Errores encontrados al probar, ya corregidos

- El menú lateral se desbordaba en pantallas bajas y «Salir» quedaba ilegible.
- **Una salida se guardaba como entrada** si el intento anterior había fallado.
- Los desplegables de contacto perdían lo elegido tras un error.
- El buscador de productos se aplastaba en el celular.
- Un archivo con mayúsculas distintas habría roto el build en Vercel.

## No verificado

- La aplicación conectada a Supabase real: invitar a un empleado, roles de empleado y solo lectura, movimientos de stock, recuperar contraseña y una cotización con importes. Sí funcionaron el registro, la confirmación por correo, crear empresa y producto, y emitir y aceptar una cotización (salió en S/ 0 porque el producto no tenía precio). En la base real sí se comprobó el aislamiento entre empresas, el visitante sin sesión y que nadie se asigne un plan (22 de diciembre; todo se deshizo).
- Dos personas emitiendo cotizaciones a la vez: la base lo ordena con un bloqueo, pero el Postgres de pruebas admite una sola conexión.
- Envío real del formulario al receptor de AWS. Cambió de navegador a servidor; no se probó para no generar correos falsos.
- Los avisos de vencimiento con Resend real y la tarea diaria en Vercel.
- Mercado Pago: renovación mensual y un cobro con dinero real. Reembolsos y contracargos se ajustan a mano.
- Nubefact: cualquier comprobante real, y la nota de crédito o baja de una boleta. Lista en [invoicing-specification.md](docs/products/invoicing-specification.md).
- Dos ventas simultáneas del último producto: la base lo bloquea, pero el Postgres de pruebas admite una sola conexión.
- Safari, Firefox y celulares físicos.

## Lo que necesita al propietario

1. Cargar las variables en Vercel ([README](README.md)).
2. Decidir sobre los artículos antiguos: autores sin confirmar, cifras sin fuente y «casos de éxito» de empresas que no son clientes. Siguen publicados, sin destacar.
3. Confirmar precios y lo que promete el plan Pro ([pricing-strategy.md](docs/business/pricing-strategy.md)).
4. Revisión legal de privacidad y términos.
5. Confirmar con un contador lo relativo a SUNAT ([lista](docs/products/invoicing-specification.md)).
6. Mercado Pago: terminar los ensayos y poner las credenciales reales en Production ([pasos](docs/architecture/subscriptions.md)).
7. Nubefact: acompañar la primera emisión real de cada cliente ([pasos](docs/products/invoicing-specification.md)).
8. Hacer las 15 entrevistas ([niche-selection.md](docs/business/niche-selection.md)).

9. Precio decidido: final, con impuestos incluidos. Confirmar con el contador el régimen y el comprobante de cada mensualidad.
10. Libro de Reclamaciones (`NEXT_PUBLIC_LIBRO_RECLAMACIONES`) antes de cobrar.

## Diseño de la web pública (23 de diciembre)

Rediseño visual sin tocar lógica ni panel: bloques azul marino, los anillos del logotipo como único recurso decorativo, recorrido por pestañas en la portada y precios en soles primero. Suma carrusel de situaciones, cuadrícula de integración, calculadora de tiempo (multiplica lo que escribe el visitante, no promete ahorro) y parallax en CSS; con «reducir movimiento» no se anima nada. **No hay testimonios, logotipos de clientes ni cifras de resultados** porque todavía no existen; ese lugar lo ocupan condiciones comprobables. Cuando un cliente autorice por escrito su testimonio, va después del recorrido de aplicaciones.

Las pantallas de acceso usan dos mitades (formulario y producto).

## Acceso con Google

Programado y probado con el emulador; **apagado** hasta poner las credenciales en Supabase ([pasos](docs/architecture/authentication.md)). El botón aparece solo al encenderlo. Sin probar con Google real.

## Mostrador (28 de diciembre)

Caja diaria, abono a toda la cuenta del cliente, ticket de 80 mm, envío por WhatsApp y permisos del empleado (costos ocultos y tope de rebaja). Detalle en [sales-specification.md](docs/products/sales-specification.md) y [permissions.md](docs/architecture/permissions.md).

Publicado el 28/12/2026, con las migraciones `20261228000001_mostrador` y `20261228000002_ocultar_costos` aplicadas. La segunda no es compatible con versiones anteriores de la web: si se vuelve atrás, hay que devolver antes la lectura de costos.

La boleta o factura se elige al registrar la venta y se emite en el mismo paso. Probado con el emulador de Nubefact, no con una cuenta real.

Sin Nubefact se anota el número de la boleta o factura hecha en otro sistema. Necesita la migración `20261228000003_comprobante_externo`, que solo añade y va **antes** que la web. Aplicada y publicada el 28/12/2026.

Sin probar: impresora térmica física, el envío real por WhatsApp y «Compartir PDF» en un celular.

## Ferretería (28 de diciembre)

Presentaciones y precio por mayor, compras y proveedores, y devoluciones parciales. Detalle en [inventory](docs/products/inventory-specification.md), [purchases](docs/products/purchases-specification.md) y [sales](docs/products/sales-specification.md).

Publicado el 28/12/2026, con la migración `20261229000001_ferreteria` aplicada **antes** que la web. Es compatible con la versión anterior: solo añade tablas y columnas, y reemplaza funciones que conservan su forma de llamarse.

El 28/12/2026 pasaron las 250 pruebas de base y unidades y las 51 de navegador, con Postgres embebido y el emulador, no con Supabase real. Sin probar: dos personas comprando o devolviendo a la vez, y la nota de crédito tras devolver todo con Nubefact real.

## Precios (28 de diciembre)

Dos planes con todas las aplicaciones, pago anual de 10 meses por 12 y costo total con Nubefact a la vista. Razones e hipótesis en [pricing-strategy.md](docs/business/pricing-strategy.md); reglas en [subscriptions.md](docs/architecture/subscriptions.md).

Publicado el 28/12/2026, con la migración `20261230000001_precios` aplicada antes que la web.

Para que el cliente informe el pago anual desde su cuenta falta `DATOS_DE_PAGO` en Vercel. Sin ella, la web pide escribir por correo. Pasaron 255 pruebas de base y cálculos y las 51 de navegador, con el emulador y sin dinero real.

## Páginas por rubro (28 de diciembre)

Librerías, repuestos, y limpieza y embalaje se suman a ferreterías y distribuidoras. Solo describen lo que el sistema ya hace y dicen sus límites; no hay funciones nuevas. Que esos rubros quieran pagar es una **hipótesis**: se compara con las visitas, los contactos por rubro y las pruebas. Publicado el 28/12/2026.

## Web para pequeñas empresas del Perú (28 de diciembre)

Solo textos: portada, precios, aplicaciones y blog dicen a quién se dirige el sistema; Negocio lleva la etiqueta «Recomendado con equipo»; una pregunta nueva aclara que hay un solo stock por empresa. Precios, límites y funciones no cambian. Pasaron 263 pruebas de base y los 24 recorridos del sitio. Publicado el 28/12/2026.

## Links de pago (28 de diciembre)

Quinta aplicación, incluida en los dos planes. El negocio manda un link, su cliente paga directo a la cuenta del negocio y avisa; el negocio confirma. Detalle en [payment-links-specification.md](docs/products/payment-links-specification.md).

Publicado el 28/12/2026, con la migración `20261231000001_links_de_pago` aplicada antes que la web. Pasaron 263 pruebas de base y cálculos y los 53 recorridos de navegador, con el emulador; dos de ellos al repetirlos, porque en la primera pasada se agotó su tiempo por fallos de la propia prueba, ya corregidos. Sin probar: Supabase real, el correo de aviso con Resend real y un pago con dinero real. El límite de intentos de la página pública es por instancia de Vercel.

## Panel de administración (29 de diciembre)

`/admin` pasa a tener Resumen, Empresas con su ficha, Operaciones, Ingresos y Leads. Muestra planes, trabajadores, uso por día y por módulo, empresas sin uso y los pagos a DeveloClick. El registro dice qué se hizo, quién y cuándo; **nunca** productos, clientes ni importes de las empresas. La privacidad, los permisos y el manual ya lo dicen. El menú lateral estrena una barra de desplazamiento fina y mantiene a la vista la opción actual.

Migración `20270101000001_administracion`: solo agrega un índice, vistas privadas y funciones de lectura; no cambia datos. Publicado el 29/12/2026, con la migración aplicada antes que la web. Pasaron 275 pruebas de base y cálculos y 60 recorridos de navegador con el emulador, dos de ellos al repetirlos. Las consultas recorren todo el historial: con cientos de empresas activas habrá que guardar un resumen diario.

## Volver atrás

La rama `backup/pre-2.0` guarda el proyecto tal como estaba, incluidos los cambios que no tenían commit. Se retiraron de la rama nueva las páginas de agencia, el modo oscuro y la versión en inglés. `public/imagenes` (47 MB) no se tocó; casi ninguna imagen se usa ya.

## Siguiente paso recomendado

Publicar, repetir las pruebas en Supabase real y abrir el acceso anticipado a cinco negocios antes de construir nada más. En adelante: **primero la migración, después el código**.
