# Seguridad

| Riesgo | Control |
| --- | --- |
| Ver datos de otra empresa | RLS, permisos por columna y pruebas. Ver [multi-tenancy.md](multi-tenancy.md) |
| Subir de rol | Los roles solo cambian con funciones que comprueban quién llama |
| Clave de servicio | Solo en el servidor (`server-only`) y con un único uso: guardar leads |
| Token de invitación robado de la base | Se guarda el hash |
| Redirección a otro dominio | `rutaSegura` |
| Fórmulas en CSV exportado | Se neutralizan |
| Inyección en filtros de búsqueda | Se limpian los caracteres con significado y la API parametriza |
| Clickjacking y scripts externos | CSP, `X-Frame-Options: DENY`, HSTS |
| Spam en formularios | Campo trampa, validación y límite por IP |
| Dependencias | `npm audit` sin avisos el 21-12-2026 |

## Pendiente antes de abrir al público

- [x] Aislamiento entre empresas y permisos sin sesión comprobados en Supabase real (22 de diciembre de 2026).
- [x] Security Advisor revisado: sin errores. Avisa de funciones `SECURITY DEFINER` que puede llamar un usuario con sesión; es intencional, cada una comprueba permisos.
- [ ] Repetir en Supabase real los roles de empleado y solo lectura.
- [ ] Reglas de límite en el firewall de Vercel: el límite actual es por instancia.
- [ ] CSP con nonce en `/dashboard` y `/admin`.
- [ ] Copias de seguridad: el plan gratuito de Supabase no basta para datos de clientes. Hacer una restauración de prueba.
- [ ] Revisión legal de privacidad y términos según la Ley 29733.
- [ ] Segundo factor para el equipo interno.

## Secretos

Van en Vercel, nunca en el repositorio. Si `SUPABASE_SERVICE_ROLE_KEY` se filtra, se rota de inmediato: salta todo el RLS.
