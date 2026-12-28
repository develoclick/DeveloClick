# Cuentas por cobrar

**Problema:** las deudas se anotan en un cuaderno, los abonos en otro, y se vuelve a fiar a quien ya debe.

Estado: construida y probada con emulador. Código en `modulos/cobranzas` y `app/dashboard/cobranzas`.

**Hipótesis sin validar:** que un negocio que fía pague por esta aplicación sola. Se comprueba preguntando a cinco que vendan al crédito cómo lo llevan hoy y pidiéndoles que carguen sus deudas reales. Si no cargan al menos diez en la primera semana, no resuelve algo urgente.

## Qué hace

- Deuda creada a mano o desde una venta al crédito, con abonos parciales.
- Lista ordenada por vencimiento, con vistas: por cobrar, vencidas, vencen en 7 días, llamar hoy, pagadas y canceladas.
- Totales por moneda y antigüedad: 1 a 30, 31 a 60 y más de 60 días.
- Gestiones: qué respondió, cuándo volver a llamar y, si se acordó, la nueva fecha. La anterior se conserva.
- Abono a toda la cuenta: un solo pago se reparte entre las deudas del cliente en esa moneda, desde la que vence antes. No admite saldo a favor.
- Al vender, avisa si el cliente ya debe.

## Reglas

- Un abono no supera el saldo y no se duplica si se envía dos veces.
- Anular un abono o cancelar una deuda pide motivo y solo lo hacen propietario y administradores. Nada se borra.
- La deuda de una venta se quita anulando la venta.
- «Hoy» es el día en el país de la empresa.

## Límites

Una fecha de vencimiento por deuda: sin cuotas, intereses ni moras. No envía recordatorios por su cuenta: deja el mensaje de WhatsApp escrito.
