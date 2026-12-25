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

## Por qué plantillas de Excel

El 24 de diciembre de 2026 se revisó el autocompletado de Google Perú para unas 30 búsquedas del rubro. En kardex, inventario, cotizaciones y cuentas por cobrar dominan «formato», «plantilla», «Excel» y «gratis». Indica qué escribe la gente, no cuántas personas: el volumen sigue sin conocerse.

**Hipótesis:** quien descarga la plantilla hoy es quien necesita el sistema cuando la hoja se le queda corta. **Cómo comprobarla:** en GA4, comparar `file_download` con `ir_a_registro` desde `/recursos/*` tras 90 días.

Los archivos salen de `scripts/plantillas.py`, que comprueba los resultados de sus fórmulas. Las tasas de `/recursos/calculadora-igv` se revisan cada enero con SUNAT.

## Base técnica, comprobada por pruebas

`tests/e2e/sitio.spec.ts` recorre todo el sitemap en escritorio y móvil y falla si alguna página no da 200, repite título, no tiene descripción, canónica u Open Graph, tiene más de un `h1`, desborda, incumple una regla de axe o contiene un enlace interno roto.

- Redirecciones permanentes: `/servicios` → `/apps`, `/proceso` → `/nosotros`.
- Datos estructurados: Organization (con contacto), WebSite, BreadcrumbList, Article y FAQPage. Google ya casi no muestra las preguntas como resultado enriquecido; se publican porque describen la página, no para ganar espacio. `SoftwareApplication` **no** se emite mientras las aplicaciones estén en acceso anticipado; aparece solo al cambiar su estado a `disponible`.

## Siguiente

1. Dar de alta la propiedad en Search Console y enviar el sitemap (lo hace el propietario).
2. Un artículo útil cada dos semanas, a partir de preguntas de las entrevistas.
3. No crear páginas por ciudad ni por sector sin contenido propio.
