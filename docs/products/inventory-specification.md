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

## Reglas

- Una salida mayor que el stock se rechaza.
- Una entrada con costo actualiza el costo vigente. **No calcula costo promedio.**
- «1.500» es 1.5 en Perú y México y 1,500 en los demás países.
- Archivar conserva el historial.

## No incluye

Varios almacenes, lotes, vencimientos, series, proveedores, órdenes de compra, trabajo sin conexión ni lector con cámara (un lector USB sí funciona, porque escribe como un teclado).

## Qué medir

Minutos hasta el primer producto, empresas con un movimiento en 7 días y filas con error al importar.
