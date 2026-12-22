# Investigación de mercado

Fecha: 21 de diciembre de 2026. Cada dato lleva su fuente. Lo que no se pudo confirmar está marcado.

## Competencia y precios publicados

| Producto | Precio | Qué incluye | Fuente |
| --- | --- | --- | --- |
| Siigo Perú, Facturador | US$ 200 al año sin IGV | Facturación electrónica, cotizaciones, inventario | siigo.com/pe/precios-siigo |
| Siigo Perú, Emprendedor / Premium | US$ 420 / 1,200 al año | Lo anterior más gestión y contabilidad | misma página |
| Bsale Perú, Básico | S/ 189 al mes con IGV | Sin inventario | bsale.com.pe/sheet/precios |
| Bsale Perú, Estándar / Full | S/ 233 / S/ 363 al mes con IGV | 5,000 SKU, usuarios ilimitados | misma página |
| Zoho Inventory | Gratis (50 pedidos); US$ 29 a 249 al mes con pago anual | Pedidos y almacenes | zoho.com/inventory |
| Holded | € 34 / 69 / 115 al mes; inventario +€ 25 | ERP para pymes, España | holded.com |
| Nubefact | S/ 70 al mes o S/ 700 al año, hasta 500 documentos | Emisión electrónica con API | nubefact.com |
| Alegra | Desde US$ 31.10 al mes | Dato secundario (Capterra); su web de Perú no mostró precios | capterra.com |

No confirmado: moneda exacta de los planes de Treinta y precio en soles de Odoo.

## Lo que significa

1. **Competir por precio en gestión completa no funciona.** Siigo da facturación, cotizaciones e inventario por unos US$ 17 al mes. Un plan de inventario a US$ 19–29 saldría más caro que un sistema con facturación.
2. **Bsale demuestra que hay disposición a pagar.** Declaró unos 1,500 clientes en Perú con un gasto de «poco más de S/ 200» (La República, 4 de septiembre de 2025).
3. **El espacio es estrecho:** quien no quiere cambiar su forma de facturar, solo dejar de llevar el stock en Excel.

## Tamaño

- 3,340,872 empresas activas en el primer trimestre de 2026 (INEI, boletín de demografía empresarial; cifra tomada de prensa, **confirmar en el boletín**).
- 99.7 % son mypes (ComexPerú).
- Cerca de 140 mil microempresarios en Arequipa (declaración de una cámara recogida por elbuho.pe, **no verificada**).
- No encontramos un porcentaje fiable de mypes que controlen stock en Excel. **No se usa ninguno.**

## Pagos

- Stripe no admite negocios domiciliados en Perú (stripe.com/global). Queda descartado mientras la empresa opere aquí.
- Mercado Pago ofrece suscripciones en Perú y firma sus webhooks (`x-signature`). No pudimos leer sus comisiones: **pedirlas antes de fijar el margen**.

## Facturación electrónica (SUNAT)

Es un módulo aparte y no se promete en ninguna parte de la web. Lo encontrado procede de resúmenes, porque las páginas de SUNAT rechazaron la consulta automática. **Un contador debe verificarlo:**

- Se puede emitir por SOL, por sistema del contribuyente, por facturador o mediante OSE/PSE.
- Construir un emisor propio exige certificado digital, homologación y soporte legal continuo.
- Recomendación: integrarse con un proveedor existente (Nubefact publica API) y solo cuando los clientes lo pidan.

## Vacíos por cubrir con entrevistas

Cuántas ferreterías usan ya un sistema, cuánto pagan, quién decide y si separarían stock de facturación. Guion en [niche-selection.md](niche-selection.md).
