# SEO

No se incluyen volúmenes de búsqueda: no tenemos una fuente fiable. Se obtendrán de Search Console cuando haya impresiones.

## Qué página responde a cada intención

| Intención | Página |
| --- | --- |
| Sistema de inventario, ventas y cobranzas para pymes | `/` |
| Programa de inventario para pequeñas empresas | `/apps/inventario` |
| Sistema de inventario para ferreterías | `/soluciones/ferreterias` |
| Software de inventario para distribuidoras | `/soluciones/distribuidoras` |
| Software de cotizaciones | `/apps/cotizaciones` |
| Control de ventas y clientes | `/apps/ventas` |
| Control de cuentas por cobrar | `/apps/cuentas-por-cobrar` |
| Cómo controlar el inventario | `/blog/como-controlar-inventario-pequena-empresa` |
| Excel o sistema de inventario | `/blog/excel-o-sistema-de-inventario` |
| Calcular margen / precio de venta | `/recursos/margen-de-ganancia` |
| Punto de reposición | `/recursos/punto-de-reposicion` |

## Base técnica, comprobada por pruebas

`tests/e2e/sitio.spec.ts` recorre todo el sitemap en escritorio y móvil y falla si alguna página no da 200, repite título, no tiene descripción, canónica u Open Graph, tiene más de un `h1`, desborda, incumple una regla de axe o contiene un enlace interno roto.

- Redirecciones permanentes: `/servicios` → `/apps`, `/proceso` → `/nosotros`.
- Datos estructurados: Organization (con contacto), WebSite, BreadcrumbList, Article y FAQPage. Google ya casi no muestra las preguntas como resultado enriquecido; se publican porque describen la página, no para ganar espacio. `SoftwareApplication` **no** se emite mientras las aplicaciones estén en acceso anticipado; aparece solo al cambiar su estado a `disponible`.

## Siguiente

1. Dar de alta la propiedad en Search Console y enviar el sitemap (lo hace el propietario).
2. Un artículo útil cada dos semanas, a partir de preguntas de las entrevistas.
3. No crear páginas por ciudad ni por sector sin contenido propio.
