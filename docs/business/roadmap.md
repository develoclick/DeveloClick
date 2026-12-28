# Hoja de ruta

El orden manda; las fechas dependen de la validación.

| Fase | Contenido | Estado |
| --- | --- | --- |
| 1 | Auditoría, investigación, estrategia | Hecha |
| 2 | Arquitectura, diseño, web | Hecha en local |
| 3 | Catálogo y SEO | Hecha en local |
| 4 | Acceso, empresas, roles | Hecha en local; base creada en Supabase, falta probar la aplicación conectada |
| 5 | Inventario | Hecha en local; base creada en Supabase, falta probar la aplicación conectada |
| — | **Abrir acceso anticipado y hacer 15 entrevistas** | **Siguiente** |
| 6 | Cotizaciones | Hecha en local; base creada en Supabase, falta probar la aplicación conectada |
| 7 | Integración entre aplicaciones | Hecha en local: cotización → venta → stock y deuda |
| — | Clientes y ventas, Cuentas por cobrar | Hechas en local |
| 8 | Pagos con Mercado Pago | Probado con cuentas de prueba; falta activarlo con la cuenta real |
| — | Facturación electrónica con Nubefact | Código hecho y apagado: falta cuenta de prueba |
| 9 | CRM y captación | Leads y seguimiento hechos; sin automatizaciones |
| — | Links de pago | Publicada, por decisión del propietario |
| 10 | Pruebas y lanzamiento | Pruebas automáticas hechas; lanzamiento pendiente |

## Sobre el orden

Cotizaciones se adelantó por decisión del propietario, antes de las entrevistas. Ventas, Cuentas por cobrar, el cobro en línea y la facturación también. Links de pago también. Con cinco aplicaciones construidas, **no conviene construir otra hasta que tres empresas usen alguna durante dos semanas.**

## Ideas para enriquecer el sistema

Son hipótesis, sin demanda comprobada. Orden sugerido por lo que ya aprovechan:

| Idea | Qué resuelve | Se apoya en |
| --- | --- | --- |
| Catálogo con pedidos por WhatsApp | El cliente pregunta precio y stock producto por producto | Inventario, Cotizaciones, Links de pago |
| Recordatorios de cobro del día | Una lista para enviar en minutos, con el link de pago dentro | Cuentas por cobrar, Links de pago |
| Pedidos y entregas | Qué se despacha hoy, a dónde y qué falta cobrar | Ventas, Cuentas por cobrar |
| Reporte para el contador | Ventas y compras del mes en un archivo | Ventas, Compras, Facturación |
| Consulta de RUC y DNI | Escribir a mano los datos del cliente | Clientes. Necesita un proveedor externo |
| Escanear con la cámara | Buscar a mano un producto con código de barras | Inventario, Ventas |

Cómo elegir: mostrar la lista a cinco ferreterías y preguntar cuál usarían esta semana, no cuál les gusta.

## Fuera de alcance por ahora

Varios almacenes, lotes y vencimientos, punto de venta con caja, app nativa y modo sin conexión.
