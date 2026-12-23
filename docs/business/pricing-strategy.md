# Estrategia de precios

| Plan | US$ al mes | S/ al mes | Usuarios | Productos |
| --- | --- | --- | --- | --- |
| Una aplicación | 12 | 45 | 2 | 1,000 |
| Business | 29 | 109 | 5 | 10,000 |
| Pro | 79 | 289 | 20 | 50,000 |

Prueba de 14 días sin tarjeta. El precio en soles es final, con impuestos incluidos (decisión del 23/12/2026; el efecto en el margen depende del régimen tributario).

## En qué se aparta del encargo

El encargo proponía US$ 19–29 para el plan inicial. Se bajó a **US$ 12** porque Siigo cobra unos US$ 17 al mes con facturación incluida. Cobrar más por menos sería difícil de defender.

## Hipótesis por validar

- US$ 12 es aceptable para quien no quiere migrar su facturación.
- Business se sostiene **cuando haya dos o más aplicaciones**. Hoy solo ofrece más usuarios y productos, y la web lo dice.
- Pro incluye carga inicial y capacitación: son horas de trabajo. Si pasan de cuatro por cliente, el primer mes no deja margen.

**Prueba:** ofrecer US$ 12 a los cinco primeros interesados y US$ 19 a los cinco siguientes, y comparar cuántos pagan tras la prueba. Con diez personas solo se obtiene una señal, no una conclusión.

## Servicios

Precio cerrado por alcance; nada por horas abiertas. Referencias iniciales, sin validar: carga de datos US$ 80–150, implementación US$ 150–400, integración desde US$ 400. No se publican en la web hasta tener tres ventas reales.

## Cambiar un precio

Los planes viven en `lib/catalogo.ts` (web) y en la tabla `plans` (límites). `tests/db/catalogo.test.ts` falla si dejan de coincidir.
