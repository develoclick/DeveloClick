# Catálogo

| Aplicación | Estado | Prioridad |
| --- | --- | --- |
| Inventario | Acceso anticipado | — |
| Cotizaciones | En desarrollo: solo especificada | 1 |
| Clientes y ventas | En desarrollo: solo especificada | 2 |
| Cuentas por cobrar | En evaluación | Según demanda |

`lib/catalogo.ts` es la fuente única. El estado cambia lo que se publica:

- `en-desarrollo`: formulario de interés, sin precio.
- `acceso-anticipado`: solicitud de acceso y precio.
- `disponible`: además emite datos estructurados de software.

**Una aplicación pasa a `disponible`** cuando funciona en producción, tiene pruebas de aislamiento, alguien ajeno al equipo la usó dos semanas y cualquiera puede registrarse sin ayuda.
