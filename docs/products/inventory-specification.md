# Inventario

**Problema:** el stock de la hoja no coincide con el del estante y nadie sabe desde cuándo.

## Construido

- Productos con SKU, código de barras, categoría, unidad, costo, precio y mínimo. Cantidades con decimales.
- Entrada, salida y conteo. El conteo guarda la diferencia como ajuste.
- Kardex por producto y general, con saldo y responsable.
- Lista de productos por reponer.
- Pegado desde Excel: hasta 2,000 filas, vista previa y errores por fila.
- Exportación a Excel y CSV. Lo exportado se puede volver a pegar.
- Resumen: productos, por reponer, valor a costo y a precio.
- Presentaciones: hasta 10 por producto (caja, bolsa, rollo), cada una con su contenido y su precio.
- Precio por mayor, desde una cantidad o para clientes marcados.
- Compras y proveedores: [purchases-specification.md](purchases-specification.md).

## Reglas

- Una salida mayor que el stock se rechaza.
- Una entrada con costo actualiza el costo vigente. **No calcula costo promedio.**
- «1.500» es 1.5 en Perú y México y 1,500 en los demás países.
- Archivar conserva el historial.
- El stock, el costo y el mínimo van siempre en la unidad del producto, que debe ser la más chica que se vende. Una caja es solo otra forma de venderlo o comprarlo.
- Sin presentaciones, la unidad es texto libre. Con ellas, vender o comprar en una que no existe se rechaza: nunca cuenta como una unidad.
- Quitar una presentación no borra las ventas anteriores, que guardan cuánto contenía.
- Precio que se propone: el menor entre el de la presentación y el de por mayor × contenido, si rige. Escribir un precio a mano lo deja fijo. La cuenta está en `lib/precios.ts` y en `private.list_price`; una prueba comprueba que coinciden.
- Una compra sí deja el costo promedio **de esa compra**, no del almacén.

## No incluye

Varios almacenes, lotes, vencimientos, series, órdenes de compra, código de barras por presentación, trabajo sin conexión ni lector con cámara (un lector USB sí funciona, porque escribe como un teclado).

## Qué medir

Minutos hasta el primer producto, empresas con un movimiento en 7 días y filas con error al importar.
