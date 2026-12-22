# Estado del proyecto

Actualizado: 22 de diciembre de 2026. La versión 2.0 está en `main`. Incluye Cotizaciones, que necesita su migración en Supabase.

## Fases

| Fase | Estado |
| --- | --- |
| 1. Auditoría y estrategia | Hecha |
| 2. Arquitectura, diseño y web | Hecha y probada en local |
| 3. Catálogo y SEO | Hecha y probada en local |
| 4. Acceso, empresas y roles | Hecha y probada con emulador. **Falta Supabase real** |
| 5. Inventario | Hecha y probada con emulador. **Falta Supabase real** |
| 6. Cotizaciones | Hecha y probada con emulador. **Falta Supabase real** |
| 7. Integración entre aplicaciones | Cotizaciones usa productos, precios y stock de Inventario. Falta convertir en venta |
| 8. Suscripciones y pagos | Planes y límites funcionan; se activan a mano. **No hay cobro en línea** |
| 9. CRM y captación | Leads con origen, estado y próxima acción. Sin automatizaciones |
| 10. Lanzamiento | Pruebas listas; lanzamiento pendiente |

## Verificado

| Comprobación | Resultado |
| --- | --- |
| Tipos, lint y build | Sin errores |
| Pruebas unitarias y de base de datos | 119 de 119 |
| Recorridos en Chrome, escritorio y móvil | 22 de 22 |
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

- **Una salida se guardaba como entrada** si el intento anterior había fallado.
- Los desplegables de contacto perdían lo elegido tras un error.
- El buscador de productos se aplastaba en el celular.
- Un archivo con mayúsculas distintas habría roto el build en Vercel.

## No verificado

- Supabase real: registro, correos, permisos y migraciones, incluida la de Cotizaciones.
- Dos personas emitiendo cotizaciones a la vez: la base lo ordena con un bloqueo, pero el Postgres de pruebas admite una sola conexión.
- Envío real del formulario al receptor de AWS. Cambió de navegador a servidor; no se probó para no generar correos falsos.
- Resend.
- Safari, Firefox y celulares físicos.

## Lo que necesita al propietario

1. Crear el proyecto de Supabase y cargar las variables ([README](README.md)).
2. Decidir sobre los artículos antiguos: autores sin confirmar, cifras sin fuente y «casos de éxito» de empresas que no son clientes. Siguen publicados, sin destacar.
3. Confirmar precios y lo que promete el plan Pro ([pricing-strategy.md](docs/business/pricing-strategy.md)).
4. Revisión legal de privacidad y términos.
5. Confirmar con un contador lo relativo a SUNAT.
6. Hacer las 15 entrevistas ([niche-selection.md](docs/business/niche-selection.md)).

## Volver atrás

La rama `backup/pre-2.0` guarda el proyecto tal como estaba, incluidos los cambios que no tenían commit. Se retiraron de la rama nueva las páginas de agencia, el modo oscuro y la versión en inglés. `public/imagenes` (47 MB) no se tocó; casi ninguna imagen se usa ya.

## Siguiente paso recomendado

Conectar Supabase, repetir las pruebas ahí y abrir el acceso anticipado a cinco ferreterías antes de construir otra aplicación. Orden al publicar Cotizaciones: **primero la migración `20261222000001_cotizaciones.sql`, después el código**.
