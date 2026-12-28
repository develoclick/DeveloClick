# Compras y proveedores

**Problema:** una factura de 30 productos obligaba a abrir 30 fichas, y el costo se quedaba viejo.

Parte de Inventario. Código en `modulos/compras` y `app/dashboard/compras`.

## Qué hace

- Compra con varios productos, existentes o nuevos, por unidad o por presentación. Sube el stock y cambia el costo en un solo paso (`register_purchase`).
- Muestra cuánto sube o baja el costo, y avisa si se vende por debajo de él. El precio de venta se puede cambiar ahí mismo.
- Pagada o con saldo: fecha de pago, adelanto, pagos por partes, lo que se debe y lo vencido, por proveedor y en total.
- El efectivo puede salir de la caja abierta y queda anotado en ella.
- Lista con filtros y exportación a Excel y CSV. Ficha de proveedor con sus compras.

## Reglas

- **Costo sin el impuesto que se recupera.** Al comprar se elige: los precios lo incluyen, se suma al final, o no se recupera (todo es costo). Se recuerda la última elección. Conviene confirmarlo con el contador de cada negocio.
- El costo que queda es el de la última compra. Si un producto aparece en varias líneas, por ejemplo con unidades de regalo, se promedian. Una línea a precio cero sola no borra el costo.
- Sin proveedor solo se puede registrar pagada: una deuda necesita a quién.
- Una compra no se edita. Anularla saca el stock, devuelve el costo anterior si nadie lo cambió después y anula sus pagos. Si ya salió parte de lo comprado, no se puede. El precio de venta no vuelve atrás.
- El dinero vuelve a la caja solo si sigue abierta la misma de la que salió.
- Enviar dos veces el formulario registra una compra. Si se corta internet o se recarga, no se pierde lo escrito.
- La ve solo quien puede ver costos. Anula solo el propietario o un administrador.

## No incluye

Órdenes de compra, reparto del flete entre productos, compras en otra moneda, lectura de la factura desde una foto o XML, ni registro de compras para SUNAT.
