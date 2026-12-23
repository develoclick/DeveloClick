# Modelo financiero

Son **escenarios con supuestos**, no pronósticos. No hay clientes todavía: ninguna entrada proviene de datos propios.

## Supuestos

| | Conservador | Medio | Optimista |
| --- | --- | --- | --- |
| Clientes nuevos al mes | 3 | 8 | 20 |
| Bajas al mes (churn) | 8 % | 5 % | 3 % |
| Ingreso medio por cliente (ARPU) | US$ 15 | US$ 24 | US$ 32 |
| Implementaciones al mes | 0.5 × US$ 120 | 2 × US$ 180 | 4 × US$ 250 |
| Costo de captar un cliente (CAC) | US$ 40 | US$ 50 | US$ 60 |

Comunes: comisión de cobro 5 % (**supuesto**, falta la tarifa real), soporte US$ 1.50 por cliente, infraestructura US$ 65 al mes (Supabase Pro 25, Vercel Pro 20, Resend Pro 20) y 90 desde 150 clientes.

**No se descuentan** impuestos ni el sueldo de nadie.

## Resultado mensual (US$)

| Escenario | Mes | Clientes | MRR | Implement. | Infraestr. | Comisión | CAC | Soporte | Neto | Margen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Conservador | 6 | 15 | 221 | 60 | 65 | 14 | 120 | 22 | 60 | 21 % |
| | 12 | 24 | 356 | 60 | 65 | 21 | 120 | 36 | 174 | 42 % |
| | 24 | 32 | 486 | 60 | 65 | 27 | 120 | 49 | 285 | 52 % |
| Medio | 6 | 42 | 1,017 | 360 | 65 | 69 | 400 | 64 | 780 | 57 % |
| | 12 | 74 | 1,765 | 360 | 65 | 106 | 400 | 110 | 1,443 | 68 % |
| | 24 | 113 | 2,719 | 360 | 65 | 154 | 400 | 170 | 2,290 | 74 % |
| Optimista | 6 | 111 | 3,563 | 1,000 | 65 | 228 | 1,200 | 167 | 2,903 | 64 % |
| | 12 | 204 | 6,531 | 1,000 | 90 | 377 | 1,200 | 306 | 5,559 | 74 % |
| | 24 | 346 | 11,063 | 1,000 | 90 | 603 | 1,200 | 519 | 9,651 | 80 % |

Cálculo: `clientes = clientes_anterior × (1 − churn) + nuevos`.

## Qué dice sobre los US$ 5,000 al mes

- **Solo el escenario optimista llega en el primer año.** El medio se queda en unos US$ 2,100 de ingresos al mes 12.
- Con solo suscripciones a US$ 24 hacen falta 209 clientes. Con US$ 1,000 mensuales de servicios, 167.
- Con el plan de US$ 12 harían falta 417. **Ese plan abre la puerta, no paga el objetivo.**
- El churn pone un techo: con 8 nuevos y 5 % de bajas, nunca se pasa de 160 clientes.

Palancas, por impacto: subir el ARPU con la segunda aplicación, bajar el churn y aumentar altas.

## Métricas que hay que medir cada mes

Leads, demostraciones, pruebas iniciadas, empresas que registraron un movimiento en los últimos 7 días, prueba → pago, MRR, churn, ARPU, CAC y horas de soporte por cliente. El panel `/admin` da MRR a precio de lista, avance hacia la meta, clientes que pagan, pruebas, altas y empresas con uso reciente; el resto se lleva a mano hasta tener volumen.

Alerta temprana: menos de 25 % de prueba a pago o churn sobre 8 % durante dos meses obliga a parar la captación y hablar con quienes se fueron. Son umbrales propios.
