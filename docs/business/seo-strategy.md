# SEO

No se incluyen volúmenes de búsqueda: no tenemos una fuente fiable. Se obtendrán de Search Console cuando haya impresiones.

## Qué página responde a cada intención

| Intención | Página |
| --- | --- |
| Sistema de inventario, ventas y cobranzas para pymes | `/` |
| Programa de inventario para pequeñas empresas | `/apps/inventario` |
| Sistema para ferreterías | `/soluciones/ferreterias` |
| Sistema para distribuidoras | `/soluciones/distribuidoras` |
| Software de cotizaciones | `/apps/cotizaciones` |
| Control de ventas y clientes | `/apps/ventas` |
| Control de cuentas por cobrar | `/apps/cuentas-por-cobrar` |
| Cómo controlar el inventario | `/blog/como-controlar-inventario-pequena-empresa` |
| Excel o sistema de inventario | `/blog/excel-o-sistema-de-inventario` |
| Formato de kardex en Excel | `/recursos/formato-kardex-excel` |
| Plantilla de inventario en Excel | `/recursos/plantilla-inventario-excel` |
| Formato de cotización en Excel | `/recursos/formato-cotizacion-excel` |
| Cuentas por cobrar en Excel | `/recursos/cuentas-por-cobrar-excel` |
| Calculadora de IGV | `/recursos/calculadora-igv` |
| Calcular margen / precio de venta | `/recursos/margen-de-ganancia` |
| Punto de reposición | `/recursos/punto-de-reposicion` |
| Desarrollo de software a medida en Perú | `/software-a-medida` |
| Cuánto cuesta un sistema de ventas en Perú | `/blog/cuanto-cuesta-un-sistema-de-ventas-en-peru` |
| Mensajes para cobrar una deuda por WhatsApp | `/blog/mensajes-para-cobrar-a-un-cliente` |
| Formato de cierre de caja en Excel, arqueo de caja | `/recursos/cierre-de-caja-excel` |
| Lista de productos de ferretería en Excel | `/recursos/lista-de-productos-de-ferreteria-excel` |
| Sistema para librerías, repuestos, limpieza y embalaje | `/soluciones/…` |

## Mercado objetivo

1. **Principal:** comercios pequeños del Perú con mostrador y almacén, de una a cinco personas: ferreterías, distribuidoras, librerías, repuestos, limpieza y embalaje. Busca el dueño, casi siempre por un problema (cobrar, cuadrar la caja, ordenar el stock) antes que por un sistema.
2. **Secundario:** empresas del Perú con un proceso propio que ningún programa cubre. Buscan «software a medida» y piden cotización. Es un servicio, no suma a la meta de suscripciones.

## Palabras clave, por cercanía a la compra

Autocompletado de Google Perú, 28 de diciembre de 2026. Muestra qué se escribe, no cuánto.

| Etapa | Frases vistas |
| --- | --- |
| Quiere contratar | sistema de ventas para negocio Perú; sistema de ventas e inventario Perú; sistema para ferretería; sistema para librería; sistema de inventario para repuestos; desarrollo de software a medida en Perú, en Lima, para empresas |
| Compara | cuánto cuesta un sistema de ventas en Perú; mejor sistema para ferretería |
| Tiene el problema | mensaje para cobrar una deuda; cómo cobrar a un cliente moroso; formato de cierre de caja diario en Excel; lista de productos de ferretería en Excel; app para anotar fiados |

**Candidatas sin página todavía:** app para anotar fiados, nota de venta, lista de productos de librería en Excel. Se deciden con datos de Search Console.

«Software a medida en Arequipa» o «en Lima» no tienen página propia: sin oficina ni contenido distinto por ciudad sería contenido repetido.

## Cómo medirlo

Search Console, cada mes: impresiones y posición por página. A los 90 días, las páginas con impresiones y sin clics cambian título y descripción; las que no tienen impresiones se revisan o se retiran. En GA4, `file_download` y `ir_a_registro` por página, y los contactos con motivo «Software a medida».

Los precios de otros proveedores del artículo se revisaron el 28 de diciembre de 2026 en sus webs. **Volver a revisarlos cada tres meses** y cambiar la fecha.

## Por qué plantillas de Excel

El 24 de diciembre de 2026 se revisó el autocompletado de Google Perú para unas 30 búsquedas del rubro. En kardex, inventario, cotizaciones y cuentas por cobrar dominan «formato», «plantilla», «Excel» y «gratis». Indica qué escribe la gente, no cuántas personas: el volumen sigue sin conocerse.

**Hipótesis:** quien descarga la plantilla hoy es quien necesita el sistema cuando la hoja se le queda corta. **Cómo comprobarla:** en GA4, comparar `file_download` con `ir_a_registro` desde `/recursos/*` tras 90 días.

Los archivos salen de `scripts/plantillas.py`, que comprueba los resultados de sus fórmulas. Las tasas de `/recursos/calculadora-igv` se revisan cada enero con SUNAT.

## Base técnica, comprobada por pruebas

`tests/e2e/sitio.spec.ts` recorre todo el sitemap en escritorio y móvil y falla si alguna página no da 200, repite título, no tiene descripción, canónica u Open Graph, tiene más de un `h1`, desborda, incumple una regla de axe o contiene un enlace interno roto.

- Redirecciones permanentes: `/servicios` → `/software-a-medida`, `/proceso` → `/nosotros`.
- Datos estructurados: Organization (con contacto), WebSite, BreadcrumbList, Article y FAQPage. Google ya casi no muestra las preguntas como resultado enriquecido; se publican porque describen la página, no para ganar espacio. `Service` describe el software a medida. `SoftwareApplication` **no** se emite mientras las aplicaciones estén en acceso anticipado; aparece solo al cambiar su estado a `disponible`.

## Siguiente

1. Dar de alta la propiedad en Search Console y enviar el sitemap (lo hace el propietario).
2. Un artículo útil cada dos semanas, a partir de preguntas de las entrevistas.
3. No crear páginas por ciudad ni por sector sin contenido propio.
