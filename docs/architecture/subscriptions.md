# Suscripciones y pagos

El cobro con Mercado Pago está **construido y apagado**: sin sus claves, la pantalla Plan dice que todavía no cobramos en línea y se activa a mano en `/admin/clientes`. El 23/12/2026 se probó con cuentas de prueba de Mercado Pago en la rama `prueba-pagos`: un cobro aprobado activó el plan en segundos uno rechazado no activó nada y la baja desde el panel conservó el acceso pagado. **Sin probar:** renovación mensual y dinero real.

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
- Se venden Básico y Negocio, ambos con todas las aplicaciones (`plans.is_public`). Los demás solo los activa el equipo.
- Al bajar de plan no se borra nada; solo se impide agregar por encima del límite.

## Mercado Pago

Suscripción mensual en soles, sin plan asociado. Código en `modulos/pagos`.

1. El propietario o administrador elige plan. `start_checkout` congela el precio y evita pagar dos veces lo mismo.
2. El servidor crea la suscripción y lleva a la persona a la página de Mercado Pago. No vemos su tarjeta.
3. Mercado Pago avisa a `POST /api/pagos/mercadopago`. Se verifica la firma `x-signature` **antes** de nada.
4. El aviso solo dice qué consultar: importe y estado se leen de su API.
5. `apply_subscription_payment` activa el plan por un mes más tres días de margen. Un aviso repetido no hace nada; un importe distinto se guarda sin activar.

Volver a la página después de pagar no activa nada.

Solo cobra cada mes: su documentación no confirma el cobro anual, y renovar un año sin aviso invita a contracargos. Quien ya pagó por adelantado un plan igual o mayor no puede empezar otro cobro hasta su última semana (`plan_pagado`).

Cada enlace queda atado al correo con que se pidió. Al volver a pagar se anula el enlace sin usar y se crea otro; si ya estaba autorizado, no se abre un segundo pago. Si Mercado Pago no confirma la anulación, se sigue con el mismo enlace.

| Qué pasa | Efecto |
| --- | --- |
| Cobro rechazado | `past_due`: conserva 7 días tras el fin del periodo |
| Baja desde el panel o desde Mercado Pago | `canceled`: acceso hasta el fin de lo pagado |
| Reembolso o contracargo | **No se procesa solo.** Se ajusta en `/admin/clientes` |

### Para activarlo

1. Cuenta de vendedor verificada en Mercado Pago Perú y una aplicación creada en su panel de desarrolladores.
2. En Vercel: `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` y `SUPABASE_SERVICE_ROLE_KEY`. Primero las de prueba, en un despliegue de vista previa: son las credenciales **de producción** de una aplicación creada dentro de la cuenta vendedora de prueba. El comprador también debe ser de prueba.
3. Webhook a `https://develoclick.com/api/pagos/mercadopago` con los temas de suscripciones: `subscription_preapproval` y `subscription_authorized_payment`.
4. Pagar, rechazar y cancelar con usuarios de prueba. Después, un cobro real propio de S/ 45 y su cancelación.

Por confirmar: comisión, importe mínimo en soles, qué comprobante entregamos por cada cobro y las condiciones de reembolso. El comprador debe usar el correo de su cuenta de Mercado Pago o el pago se rechaza; la pantalla lo avisa.

## Yape, Plin o transferencia

Funciona sin Mercado Pago. Aparece al definir `DATOS_DE_PAGO`.

1. El propietario o administrador paga por fuera e informa plan, meses y número de operación (`report_payment`). No activa nada.
2. Llega un correo a `AVISOS_EMAIL` y el pago aparece en `/admin`.
3. El equipo confirma **solo al ver el dinero en su cuenta** (`review_payment`), o lo rechaza con un motivo que ve el cliente.
4. Los meses se suman al final de la prueba o del plan vigente, si es igual o mayor. Al subir de Básico a Negocio, el tiempo sin usar se convierte según el precio: 109 días de Básico son 45 de Negocio. Al bajar, primero se termina el mayor.
5. Doce meses cuestan diez. Una operación confirmada no se puede reutilizar.

No se renueva solo ni emite comprobante: eso se hace por fuera.

## Cierre de cuenta

Migración `20270107000001_cierre_de_cuenta`. Tres pasos separados; nada se borra solo.

1. **Cerrar** (`close_organization`, solo la persona dueña y con el nombre escrito). El servidor cancela antes todo cobro o enlace vivo en Mercado Pago (`modulos/pagos/cancelar.ts`); si no lo confirma, no se cierra. La función lo vuelve a comprobar.
2. **Reabrir** (`reopen_organization`) mientras no se haya borrado. El cobro automático no vuelve: hay que contratar otra vez.
3. **Borrar** (`admin_delete_organization`), solo el equipo desde `/admin/clientes/[id]`, a los 30 días, con el nombre escrito y sin comprobantes reales esperando a SUNAT.

Con `closed_at` puesto, `live_plans`, `can_manage` y `can_write` dejan de dar acceso, así que la base rechaza lo mismo que oculta la pantalla. El borrado quita la empresa y el acceso de sus dueños, salvo que tengan otra empresa o sean del equipo. Queda una fila en `private.closed_accounts` con nombre, RUC, fechas y pagos a DeveloClick, para que los ingresos sigan cuadrando.

Las copias de seguridad, cuando existan, pueden conservar los datos hasta que venzan. Falta confirmar con un contador qué deben conservar el negocio y DeveloClick.

## Avisos de vencimiento

`vercel.json` llama cada día a `/api/tareas/avisos` (14:00 UTC, 9:00 en Lima). Escribe a los propietarios hasta 3 días antes y hasta 3 días después del fin de la prueba o del plan manual, una vez cada uno. Exige `CRON_SECRET`, Resend y la clave de servicio; sin ellos no envía nada. El panel también avisa durante la última semana. La otra tarea diaria consulta comprobantes: ver `docs/products/invoicing-specification.md`.
