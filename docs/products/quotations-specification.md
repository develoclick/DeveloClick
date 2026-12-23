# Cotizaciones

**Problema:** cada cotización se copia de la anterior y nadie sabe cuáles siguen sin respuesta.

**Estado:** construida y probada en local el 22 de diciembre de 2026. Sus tablas ya están en Supabase; falta probar la aplicación conectada.

## Qué hace

- Clientes con identificación fiscal, contacto, teléfono, correo y dirección. Se crean aparte o mientras se cotiza.
- Líneas desde Inventario o libres, con cantidad, precio y descuento. Hasta 200.
- Impuesto configurable, incluido o por agregar. Moneda de la empresa o dólares.
- Estados: borrador, enviada, aceptada, rechazada, vencida y reemplazada.
- PDF con logo, condiciones y vencimiento.
- Próxima acción con fecha, y una vista con lo que toca hoy.
- Versiones, duplicado y exportación a Excel y CSV.

## Reglas

- **El número se asigna al emitir**, no al crear. Así, borrar un borrador no deja un salto. Se puede empezar desde un número propio.
- **Lo emitido no se edita ni se borra.** Conserva una copia de líneas, cliente y datos de la empresa. El logo sí es el actual.
- Una corrección es otra versión con el mismo número (`COT-000012-V2`). La anterior sigue vigente hasta emitir la nueva.
- Si el cliente ya aceptó una versión, no se puede emitir otra sin reabrirla.
- Los totales los calcula la base. El impuesto se redondea una vez, sobre la suma de las líneas.
- «Vencida» se calcula con la fecha del país de la empresa.
- Muestra el stock, pero no lo reserva ni lo descuenta.
- No convierte precios entre monedas.
- Un producto sin precio de venta entra con el precio en blanco. Se puede cotizar en cero a propósito, con aviso antes de emitir.
- El PDF dice que no es un comprobante de pago. Los caracteres que la fuente no tiene, como emojis, salen como «?».

## Datos

`customers`, `quotes`, `quote_items` y `quote_settings`. Vista `quote_list`. Funciones `save_quote`, `set_quote_status`, `copy_quote`, `save_quote_settings`, `set_quote_logo` y `quotes_summary`. Código en `modulos/cotizaciones/`.

## Por validar con usuarios

- Que alguien envíe su primera cotización en menos de cinco minutos sin ayuda.
- Que los precios «con impuesto incluido» sean el mejor valor inicial.
- Que haga falta convertirla en venta con un clic. Hoy la salida de stock se registra aparte.

## Fuera

Firma electrónica, pago en línea, envío automático, enlace público para el cliente y tipo de cambio.
