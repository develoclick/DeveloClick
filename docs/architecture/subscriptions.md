# Suscripciones y pagos

**Hoy no se cobra desde la aplicación** y ninguna pantalla lo simula. Se cobra por fuera y se activa en `/admin/clientes`.

## Reglas

| Estado | ¿Da acceso? |
| --- | --- |
| `trialing`, `active` | Hasta el fin del periodo |
| `canceled` | Hasta el fin de lo pagado |
| `past_due` | 7 días más después del fin del periodo |
| `expired` | No |

- Prueba de 14 días con plan Business, una sola vez por usuario.
- Al vencer, los datos se conservan y no se pueden usar hasta reactivar.
- Con varios planes vigentes se aplica el límite más alto.
- Al bajar de plan no se borra nada; solo se impide agregar por encima del límite.

## Integración prevista: Mercado Pago (sin construir)

Stripe no admite negocios peruanos, así que queda descartado.

1. Acción de servidor que crea la suscripción y redirige al sitio de Mercado Pago.
2. `POST /api/pagos/mercadopago`: verificar la firma `x-signature` **antes** de leer nada.
3. Guardar el identificador del evento en una tabla con clave única; si ya existe, responder 200 sin hacer nada.
4. Consultar el pago en la API de Mercado Pago; no confiar en el cuerpo del aviso.
5. Actualizar `subscriptions` con `provider = 'mercadopago'` y su `provider_ref`, que ya es único.

Hace falta: cuenta de vendedor verificada, token de acceso, secreto del webhook y tarifa confirmada. Se prueba primero con credenciales de prueba.
