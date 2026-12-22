# Clientes y ventas (por construir)

**Problema:** los clientes están en el celular de cada vendedor y el total del día se arma juntando cuadernos.

## Primera versión

- Ficha de cliente con notas e historial (comparte `customers` con Cotizaciones).
- Venta con productos, cantidades, descuento y método de pago.
- Descuento automático de stock si Inventario está activo.
- Convertir una cotización aceptada en venta.
- Reportes por día, producto, cliente y vendedor.

## Reglas

- Venta y salida de stock ocurren en la misma transacción: ambas o ninguna.
- Anular no borra: crea el movimiento inverso y pide motivo.
- El costo del momento se guarda en la línea, para que el margen histórico no cambie.
- Registrar dos veces el mismo envío no duplica la venta.

## Datos

`sales`, `sale_items` y `sale_payments` (admite pago mixto y deja lista la base de Cuentas por cobrar).

Fuera: caja y arqueo, comprobantes electrónicos, comisiones, campañas de marketing.
