# Links de pago

**Problema:** el negocio dicta su cuenta en cada chat, recibe capturas sueltas y a veces entrega sin que el dinero haya llegado.

Estado: publicada el 28/12/2026 y probada con emulador; falta un pago real. Código en `modulos/links`, `app/dashboard/links` y `app/pagar/[token]`. Migraciones `20261231000001_links_de_pago` y `20270102000001_qr_de_cobro` (código QR) `20270103000001_venta_con_link` y `20270104000001_comprobante_tras_el_pago`.

**Hipótesis sin validar:** que mandar un link ordena los cobros mejor que dictar la cuenta por WhatsApp. Se comprueba con cinco negocios que cobren por Yape o transferencia: si en dos semanas no crean al menos diez links cada uno, no les cambia la rutina.

## Cómo funciona

1. El dueño o un administrador agrega dónde recibe: billetera o cuenta bancaria, titular y moneda.
   A una billetera se le puede agregar su código QR: sube la captura y el navegador lee el código. Se guarda ese texto, no la imagen, y la página lo dibuja de nuevo.
2. Cualquiera del equipo crea un link con concepto, importe y fecha límite. Puede salir de una deuda de Cuentas por cobrar.
3. El cliente lo abre sin registrarse, paga desde su app y avisa con su número de operación.
4. El negocio ve el dinero en su cuenta y confirma. Si cobra una deuda, el abono se registra en la misma operación.

**DeveloClick no recibe, retiene ni mueve ese dinero.** No hay conexión con bancos, Yape ni Plin.

## Desde una venta

- «Cobrar con link» registra la venta por el total al crédito y crea su link. El stock sale en ese momento. En una venta al crédito ya hecha, el link se crea desde su ficha.
- El dinero vive en un solo sitio: la deuda de la venta. El estado de cobro (`sale_list.collection`) se calcula de ella y de sus links; no se guarda.
- Se elige boleta o factura y sale al confirmar el pago. **Antes no se puede emitir**, y lo impide la base (`reserve_document`), no solo la pantalla. **El aviso del cliente nunca la emite.**
- Única excepción: ya se entregó. Lo confirma el dueño o un administrador y queda en el comprobante (`before_payment`). Una venta al crédito emite como siempre, aunque después tenga un link.
- Si la emisión falla, el pago queda confirmado y se reintenta desde la venta.
- Emitida después de pagar, sale al contado; antes, al crédito.
- El cliente ve productos, cantidades e importes. Ya pagada, también su comprobante, solo si es real y SUNAT lo aceptó. Ese PDF puede llevar su nombre y documento: lo abre quien tenga el link.
- Anular la venta anula sus links. Con un aviso sin revisar no se puede: antes se confirma o se rechaza.
- **Hipótesis sin validar:** que el comprobante deba esperar al pago. Suele corresponder a la entrega o al pago, lo que ocurra primero; falta que lo confirme un contador.

## Reglas

- El aviso de quien paga **nunca** marca el link como pagado. Solo lo hace el negocio.
- Un solo aviso en revisión por link y cinco en total. Al rechazar uno, el motivo se muestra al cliente y el link vuelve a quedar abierto.
- Confirmar dos veces no duplica el abono, y el abono no supera el saldo.
- Si la deuda se cancela o baja de lo que pide el link, este queda «desactualizado» y deja de mostrar cuentas.
- Anular el abono anula el link que lo registró. Un pago sin deuda lo anulan el dueño y los administradores.
- El efectivo no se confirma aquí: se registra como venta o abono, para que entre a la caja.
- Un número de operación repetido en la empresa se señala, no se bloquea: dos bancos pueden repetirlo.
- Las cuentas no se editan. Se quitan y se agregan otras, y queda en el historial quién lo hizo. Los links ya enviados muestran siempre las vigentes.

- El QR lo ponen, cambian o quitan el dueño y los administradores, y queda en el historial con el código completo. Solo en billeteras.

## Página pública

- Dirección con 244 bits al azar. Solo la lee el servidor, con límite de intentos por IP.
- Muestra el negocio y su WhatsApp, concepto, importe, vencimiento y cuentas. **No** muestra el nombre del cliente ni correos.
- **QR del negocio:** en computadora va a la vista, con el importe debajo. En celular se abre aparte y se puede guardar, porque nadie escanea su propia pantalla; ahí sirven los botones de copiar número y monto.
- **El QR no lleva el importe:** quien paga lo escribe en su app, así que puede equivocarse. El negocio lo comprueba al confirmar. Un QR con importe y confirmación automática exige una pasarela con contrato y comisión propios.
- No comprobamos que el QR sea del titular escrito: la base no puede saberlo. Por eso se pide escanearlo tras guardarlo y, a quien paga, revisar el nombre.
- Sin analítica, sin indexar, sin caché y sin `Referer`. La vista previa en un chat es genérica.
- Al vencer, anularse o pagarse, deja de mostrar las cuentas.
- **Riesgo:** alguien puede crear un link para engañar. La página pide comprobar el titular, dice que DeveloClick no recibe el dinero y da un correo para avisarnos. En `/admin` se corta una cuenta en prueba o activada a mano poniéndola en «vencida»: sin plan vigente, sus links dejan de abrir. Una que paga con Mercado Pago hay que cortarla en la base; falta un botón de suspensión.

## Límites

Sin tarjetas, sin QR con importe, sin confirmación automática y sin pagos en partes de un mismo link: para eso se crean varios. Un link suelto, sin venta ni deuda, **no** cuenta como venta en los reportes.

## Segunda fase: tarjeta

No está construida ni se anuncia. El cobro tendría que entrar a la cuenta de Mercado Pago **del negocio**, no a la nuestra, así que cada uno debería autorizar la suya. La integración que ya existe (`modulos/pagos`) cobra las suscripciones de DeveloClick y no sirve para esto.

Antes de empezar hay que confirmar con la documentación de Mercado Pago Perú cómo se autoriza a terceros, qué comisión paga el negocio y quién responde por un contracargo. El punto de entrada ya está preparado: `confirm_payment_link` es la única función que marca un link como pagado, y es donde llegaría el aviso firmado del proveedor.
