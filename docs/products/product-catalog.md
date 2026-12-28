# Catálogo

| Aplicación | Estado | Prioridad |
| --- | --- | --- |
| Inventario | Acceso anticipado | — |
| Cotizaciones | Acceso anticipado | — |
| [Clientes y ventas](sales-specification.md) | Acceso anticipado | — |
| [Cuentas por cobrar](receivables-specification.md) | Acceso anticipado | — |
| [Links de pago](payment-links-specification.md) | Acceso anticipado | — |
| [Facturación electrónica](invoicing-specification.md) | Construida y apagada; parte de Clientes y ventas | Probar con cuenta DEMO |

`lib/catalogo.ts` es la fuente única. El estado cambia lo que se publica:

- `en-desarrollo`: formulario de interés, sin precio.
- `acceso-anticipado`: solicitud de acceso y precio.
- `disponible`: además emite datos estructurados de software.

**Una aplicación pasa a `disponible`** cuando funciona en producción, tiene pruebas de aislamiento, alguien ajeno al equipo la usó dos semanas y cualquiera puede registrarse sin ayuda.
