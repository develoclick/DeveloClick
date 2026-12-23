# Suscripciones y pagos

El cobro con Mercado Pago está **construido y apagado**: sin sus claves, la pantalla Plan dice que todavía no cobramos en línea y se activa a mano en `/admin/clientes`. Se probó con un servidor falso; **nunca con Mercado Pago**.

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

## Mercado Pago

Suscripción mensual en soles, sin plan asociado. Código en `modulos/pagos`.

1. El propietario o administrador elige plan. `start_checkout` congela el precio y evita pagar dos veces lo mismo.
2. El servidor crea la suscripción y lleva a la persona a la página de Mercado Pago. No vemos su tarjeta.
3. Mercado Pago avisa a `POST /api/pagos/mercadopago`. Se verifica la firma `x-signature` **antes** de nada.
4. El aviso solo dice qué consultar: importe y estado se leen de su API.
5. `apply_subscription_payment` activa el plan por un mes más tres días de margen. Un aviso repetido no hace nada; un importe distinto se guarda sin activar.

Volver a la página después de pagar no activa nada.

| Qué pasa | Efecto |
| --- | --- |
| Cobro rechazado | `past_due`: conserva 7 días tras el fin del periodo |
| Baja desde el panel o desde Mercado Pago | `canceled`: acceso hasta el fin de lo pagado |
| Reembolso o contracargo | **No se procesa solo.** Se ajusta en `/admin/clientes` |

### Para activarlo

1. Cuenta de vendedor verificada en Mercado Pago Perú y una aplicación creada en su panel de desarrolladores.
2. En Vercel: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` y `SUPABASE_SERVICE_ROLE_KEY`. Primero las de prueba, en un despliegue de vista previa.
3. Webhook a `https://develoclick.com/api/pagos/mercadopago` con los temas de suscripciones: `subscription_preapproval` y `subscription_authorized_payment`.
4. Pagar, rechazar y cancelar con usuarios de prueba. Después, un cobro real propio de S/ 45 y su cancelación.

Por confirmar: comisión, importe mínimo en soles, qué comprobante entregamos por cada cobro y las condiciones de reembolso. El comprador debe usar el correo de su cuenta de Mercado Pago o el pago se rechaza; la pantalla lo avisa.
