# Estrategia de negocio

DeveloClick deja de vender páginas web por encargo y vende **aplicaciones de gestión por suscripción** a negocios pequeños.

- **Posicionamiento:** software práctico para gestionar mejor tu negocio.
- **Cliente inicial:** ferreterías y distribuidoras en Perú que llevan el stock en Excel ([niche-selection.md](niche-selection.md)).
- **Entrada:** Inventario, junto al sistema con el que ya facturan. No se le pide que cambie de facturador.
- **Meta:** US$ 5,000 al mes. Es un objetivo; [financial-model.md](financial-model.md) muestra qué tendría que ocurrir.

## Auditoría de lo que había

| Hallazgo | Qué se hizo |
| --- | --- |
| La web vendía servicios de agencia: páginas, SEO, automatización | Sustituida por catálogo de aplicaciones |
| Nueve artículos sobre temas de agencia | Conservan su URL, dejan de destacarse |
| Dos autores que no pudimos confirmar como personas reales (Valeria Torres, Renzo Salinas) | **Decide el propietario** |
| Cifras sin fuente en artículos (por ejemplo, fracaso de CRM) | **Decide el propietario**: citar o retirar |
| «Casos de éxito» de Netflix y Shopify, que no son clientes | **Decide el propietario**: renombrar a «análisis» |
| Next.js con una vulnerabilidad crítica | Actualizado a 16.5.3; `npm audit` sin avisos |

## Fuentes de ingreso

1. Suscripción (la única que escala).
2. Implementación y carga de datos: financia el arranque.
3. Integraciones y ajustes: solo si el resultado se puede reutilizar en el producto.

Regla: no se acepta trabajo a medida que no termine en el producto, salvo para cubrir caja.

## Riesgos principales

| Riesgo | Respuesta |
| --- | --- |
| Los sistemas de facturación ya incluyen inventario | Validar en entrevistas antes de construir más |
| Ingresos bajos por cliente | Segunda aplicación y plan Business |
| Una sola persona atiende todo | Importación sin ayuda y límites claros de soporte |
| Prometer de más | Lo que está en desarrollo se etiqueta así en toda la web |
