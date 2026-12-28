# Estrategia de precios

Decidida el 28/12/2026. **Son hipótesis: nadie ha pagado todavía estos planes.**

| Plan | S/ al mes | S/ al año | US$ de referencia | Usuarios | Productos |
| --- | --- | --- | --- | --- | --- |
| Básico | 45 | 450 | 12 | 2 | 1,000 |
| Negocio | 109 | 1,090 | 29 | 5 | 10,000 |

- Los dos traen **todas las aplicaciones**. Solo cambian usuarios y productos.
- El año cuesta 10 meses y da 12 (17 % menos). Se paga por Yape o transferencia y no se renueva solo.
- Prueba de 14 días con Negocio, sin tarjeta. El precio en soles es final, con impuestos incluidos.
- Pro (S/ 289, 20 usuarios, 50,000 productos) ya no se publica: se cotiza y lo activa el equipo.
- «Una aplicación» se retiró. Las aplicaciones valen porque comparten datos, y elegir una sola confundía.

## Facturación electrónica

La paga el cliente a Nubefact: S/ 70 al mes o S/ 700 al año, con IGV y hasta 500 documentos ([su web](https://www.nubefact.com/precios), 28/12/2026). La página de precios muestra el total: S/ 115 o S/ 179 al mes.

No se incluye todavía porque, con Negocio a S/ 109, quedarían unos S/ 39 antes de comisiones, soporte e impuestos; con Básico se perdería dinero. Nubefact tiene un programa de revendedores con precios a pedido.

Mensaje para pedirlos desde su web:

> Hola. Tengo DeveloClick, un sistema de ventas e inventario para pequeños negocios que ya se integra con su API JSON. Quiero incluir la facturación en mis planes. ¿Qué precio tienen para revendedores con 10, 50 y 100 empresas, cada una con su RUC? ¿Cuántos documentos incluye cada una y cuánto cuesta el adicional? ¿Hay un mínimo mensual? ¿Puedo crear las cuentas desde mi sistema? ¿Quién da soporte al cliente final?

Regla para decidir: incluirla en Negocio solo si el costo por empresa deja al menos S/ 70 antes de comisiones, es decir, S/ 39 o menos.

## Hipótesis y cómo se comprueban

| Hipótesis | Cómo se comprueba | Qué haría cambiar |
| --- | --- | --- |
| S/ 45 atrae a quien hoy usa cuaderno | Prueba → pago en las primeras 10 pruebas | Menos de 3 pagan: preguntar por qué antes de bajar el precio |
| Los límites bastan para que suban a Negocio | Cuántos llegan a 2 usuarios o 1,000 productos en 60 días | Casi nadie: separar también por funciones |
| El descuento anual ayuda a retener | Cuántos eligen el año entre los que pagan | Nadie en 10 pagos: retirarlo |

Riesgo conocido: con todas las aplicaciones a S/ 45, muchos se quedarán en Básico. Harían falta 417 clientes para US$ 5,000 al mes, contra 173 con Negocio.

## Servicios

Precio cerrado por alcance; nada por horas abiertas. Referencias iniciales, sin validar: carga de datos US$ 80–150, implementación US$ 150–400, integración desde US$ 400. No se publican en la web hasta tener tres ventas reales.

## Cambiar un precio

Los planes viven en `lib/catalogo.ts` (web) y en la tabla `plans` (cobro y límites). `tests/db/catalogo.test.ts` falla si dejan de coincidir. Mercado Pago no cambia el importe de una suscripción ya creada.
