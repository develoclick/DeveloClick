# Cotizaciones (por construir)

**Problema:** cada cotización se copia de la anterior y nadie sabe cuáles siguen sin respuesta.

## Primera versión

- Clientes: nombre, RUC o DNI, contacto.
- Líneas desde el catálogo de Inventario o texto libre; cantidad, precio y descuento.
- Impuesto configurable, incluido o por agregar. Moneda PEN o USD.
- Numeración correlativa por empresa, sin saltos ni repeticiones en altas simultáneas.
- Estados: borrador, enviada, aceptada, rechazada, vencida.
- PDF con logo, condiciones y vencimiento.
- Próxima acción con fecha.

## Reglas

- Al enviarla se copian nombre y precio: cambiar el catálogo después no altera lo enviado.
- Una enviada no se edita; se crea una nueva versión.
- Los totales se calculan en la base con decimales exactos.
- Muestra el stock actual, pero no lo reserva.
- El PDF dice que no es un comprobante de pago.

## Datos

`customers`, `quotes` y `quote_items`, con `org_id`, RLS y funciones `save_quote` y `set_quote_status`.

## Terminada cuando

Una persona envía su primera cotización en menos de cinco minutos sin ayuda, pasan las pruebas de aislamiento y de redondeo, y funciona sin tener Inventario contratado.

Fuera: firma electrónica, pago en línea, envío automático por WhatsApp.
