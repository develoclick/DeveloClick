# Clientes y ventas

**Problema:** los clientes están en el celular de cada vendedor y el total del día se arma juntando cuadernos.

Estado: construida y probada con emulador. Código en `modulos/ventas` y `app/dashboard/ventas`.

## Qué hace

- Venta con productos del inventario o líneas libres, descuento por línea, impuesto y hasta 10 pagos de distinto método.
- Cliente opcional. La ficha (`customers`) se comparte con Cotizaciones y Cuentas por cobrar, con notas e historial.
- Cotización aceptada → venta, una sola vez.
- Saldo al crédito, si la empresa tiene Cuentas por cobrar.
- Comprobante de cada venta en la lista y en la descarga: el que vale, o por qué no tiene (`modulos/facturacion/resumen.ts`).
- Vista «Sin comprobante»: ventas vigentes sin boleta ni factura (`sale_list.undocumented`). Incluye las que esperan el pago de su link; la columna lo explica.
- Cobro con link de pago y estado de cobro en la lista y la ficha: ver `payment-links-specification.md`.
- Nota de venta en PDF para el cliente, con el pago y el saldo al crédito. No es comprobante de pago y lo dice. El logo se toma de los ajustes de Cotizaciones, si la empresa tiene esa aplicación.
- Reportes por día, producto, cliente, vendedor y método, con ganancia bruta. Exportación a Excel y CSV.

## Reglas

- Venta, pagos, salida de stock y deuda ocurren en una transacción (`register_sale`): todo o nada.
- Sin stock suficiente no se registra. El mensaje dice de qué producto.
- Una venta no se edita. Anular pide motivo, devuelve el stock y solo lo hacen propietario y administradores.
- No se anula si el cliente ya abonó o si tiene un comprobante real vigente.
- El costo del momento queda en la línea: el margen histórico no cambia.
- El formulario lleva una clave única: enviarlo dos veces registra una venta.
- El importe lo calcula la base. El vuelto es solo de pantalla y no se guarda.

## Devoluciones

- Devolver una parte o todo, varias veces, desde la ficha. Solo propietario y administradores, con motivo. No se deshace.
- La venta original no cambia: la devolución se guarda aparte (D-000001) y se resta de ella en listas, reportes, nota y ticket.
- Por línea se decide si vuelve al stock. Lo dañado no vuelve y su costo sigue contando.
- Primero baja la deuda; solo lo ya pagado se entrega en dinero, y nunca más de lo recibido. Si sale en efectivo, se descuenta de la caja abierta.
- Los importes se calculan sobre el acumulado: devolver todo de a poco suma exactamente el total.
- Con devoluciones ya no se anula la venta, ni se anula un abono si se entregó dinero.
- **Comprobantes:** con una devolución parcial no se emite boleta, factura ni nota de crédito desde aquí, porque saldrían por el total. Se hacen en el panel de Nubefact y la pantalla lo dice. Si se devolvió todo, la nota de crédito sí sale desde aquí.
- El reporte las resta del día de la venta, no del día en que se devolvió.

## Caja

- Se abre con el sencillo, se anotan gastos, retiros e ingresos, y se cierra escribiendo cuánto se contó. Un cierre no se edita.
- Debe haber = apertura + ventas y abonos en efectivo + ingresos − gastos − lo devuelto por anulaciones y devoluciones.
- Cada cobro en efectivo queda unido a la caja abierta en ese momento, dentro de la misma transacción. Con la caja cerrada se vende igual, pero ese efectivo no entra en ningún cierre y la pantalla lo avisa.
- Un abono con fecha de otro día no entra en la caja de hoy. Lo cobrado en otra moneda se muestra aparte.
- Anular saca el dinero de la caja abierta ese día, no de la que ya se cerró.

## Ticket y WhatsApp

- Ticket de 80 mm en PDF; se imprime desde el navegador. **Sin probar en una impresora térmica física.**
- WhatsApp abre un enlace `wa.me` con el mensaje escrito y lo envía la persona. Un enlace no lleva archivos: en equipos que saben compartirlos aparece «Compartir PDF». El comprobante electrónico se enlaza solo si es real y SUNAT lo aceptó.

## Comprobante al vender

- Con Nubefact configurado, la venta en soles pregunta: sin comprobante, boleta o factura. Por defecto, ninguno: emitir no se puede deshacer.
- Lo que SUNAT exige (RUC, dirección, documento desde S/ 700) se comprueba antes de registrar. Si falta algo, no hay venta ni número gastado.
- Primero se registra la venta y luego se emite. Si Nubefact falla, la venta vale y la ficha ofrece reintentar.
- Si se perdió la respuesta de un intento anterior, el siguiente encuentra la venta y no emite por su cuenta: lo guardado puede no ser lo que hay en pantalla.

## Comprobante de otro sistema

- Sin Nubefact, o en dólares, la venta deja anotar el número de la boleta o factura hecha fuera (web de SUNAT, otro programa). Es opcional y se puede escribir, corregir o borrar después (`set_external_document`); cada cambio queda en el historial.
- DeveloClick no emite ni comprueba ese número, y la pantalla lo dice.
- Una venta no lleva dos comprobantes: con un número anotado no se emite desde aquí, y con uno emitido aquí no se anota otro.
- Se busca por él en Ventas y sale en la exportación.

## Límites

Una sola caja abierta por empresa. Sin comisiones, notas de crédito parciales ni cobro con tarjeta. La ganancia bruta solo cuenta productos con costo y ventas en la moneda de la empresa.
