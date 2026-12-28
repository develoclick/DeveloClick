# Links de pago

**Problema:** el negocio dicta su cuenta en cada chat, recibe capturas sueltas y a veces entrega sin que el dinero haya llegado.

Estado: publicada el 28/12/2026 y probada con emulador; falta un pago real. Código en `modulos/links`, `app/dashboard/links` y `app/pagar/[token]`. Migración `20261231000001_links_de_pago`.

**Hipótesis sin validar:** que mandar un link ordena los cobros mejor que dictar la cuenta por WhatsApp. Se comprueba con cinco negocios que cobren por Yape o transferencia: si en dos semanas no crean al menos diez links cada uno, no les cambia la rutina.

## Cómo funciona

1. El dueño o un administrador agrega dónde recibe: billetera o cuenta bancaria, titular y moneda.
2. Cualquiera del equipo crea un link con concepto, importe y fecha límite. Puede salir de una deuda de Cuentas por cobrar.
3. El cliente lo abre sin registrarse, paga desde su app y avisa con su número de operación.
4. El negocio ve el dinero en su cuenta y confirma. Si cobra una deuda, el abono se registra en la misma operación.

**DeveloClick no recibe, retiene ni mueve ese dinero.** No hay conexión con bancos, Yape ni Plin.

## Reglas

- El aviso de quien paga **nunca** marca el link como pagado. Solo lo hace el negocio.
- Un solo aviso en revisión por link y cinco en total. Al rechazar uno, el motivo se muestra al cliente y el link vuelve a quedar abierto.
- Confirmar dos veces no duplica el abono, y el abono no supera el saldo.
- Si la deuda se cancela o baja de lo que pide el link, este queda «desactualizado» y deja de mostrar cuentas.
- Anular el abono anula el link que lo registró. Un pago sin deuda lo anulan el dueño y los administradores.
- El efectivo no se confirma aquí: se registra como venta o abono, para que entre a la caja.
- Un número de operación repetido en la empresa se señala, no se bloquea: dos bancos pueden repetirlo.
- Las cuentas no se editan. Se quitan y se agregan otras, y queda en el historial quién lo hizo. Los links ya enviados muestran siempre las vigentes.

## Página pública

- Dirección con 244 bits al azar. Solo la lee el servidor, con límite de intentos por IP.
- Muestra el negocio y su WhatsApp, concepto, importe, vencimiento y cuentas. **No** muestra el nombre del cliente ni correos.
- Sin analítica, sin indexar, sin caché y sin `Referer`. La vista previa en un chat es genérica.
- Al vencer, anularse o pagarse, deja de mostrar las cuentas.
- **Riesgo:** alguien puede crear un link para engañar. La página pide comprobar el titular, dice que DeveloClick no recibe el dinero y da un correo para avisarnos. En `/admin` se corta una cuenta en prueba o activada a mano poniéndola en «vencida»: sin plan vigente, sus links dejan de abrir. Una que paga con Mercado Pago hay que cortarla en la base; falta un botón de suspensión.

## Límites

Sin tarjetas, sin código QR, sin comprobante automático y sin pagos en partes de un mismo link: para eso se crean varios. Un pago confirmado sin deuda **no** cuenta como venta en los reportes.

## Segunda fase: tarjeta

No está construida ni se anuncia. El cobro tendría que entrar a la cuenta de Mercado Pago **del negocio**, no a la nuestra, así que cada uno debería autorizar la suya. La integración que ya existe (`modulos/pagos`) cobra las suscripciones de DeveloClick y no sirve para esto.

Antes de empezar hay que confirmar con la documentación de Mercado Pago Perú cómo se autoriza a terceros, qué comisión paga el negocio y quién responde por un contracargo. El punto de entrada ya está preparado: `confirm_payment_link` es la única función que marca un link como pagado, y es donde llegaría el aviso firmado del proveedor.
