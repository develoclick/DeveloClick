# Seguridad

| Riesgo | Control |
| --- | --- |
| Ver datos de otra empresa | RLS, permisos por columna y pruebas. Ver [multi-tenancy.md](multi-tenancy.md) |
| Subir de rol | Los roles solo cambian con funciones que comprueban quién llama |
| Clave de servicio | Solo en el servidor (`server-only`) y con cuatro usos: guardar leads, registrar cobros verificados, guardar resultados de Nubefact y atender la página pública de un link de pago |
| Token de invitación robado de la base | Se guarda el hash |
| Aviso de pago falso | Firma verificada antes de leer; importe y estado se consultan en la API |
| Aviso repetido o por otro importe | Identificador único; un importe distinto no activa el plan |
| Aviso falso de «ya pagué» un link | No marca nada como pagado: confirma el negocio al ver el dinero. Operaciones repetidas, señaladas |
| Cambiar la cuenta de cobro para desviar dinero | Solo dueño y administradores; cada cambio queda en el historial |
| Links de pago para engañar | La página pide comprobar el titular y da un correo; una cuenta en prueba o manual se corta desde `/admin`; las de Mercado Pago, en la base. **No hay revisión previa de quién se registra** |
| Credenciales de Nubefact | Cifradas y atadas a la empresa; ningún usuario puede leerlas |
| Que el servidor visite una dirección interna | La RUTA solo admite `api.nubefact.com` y `*.pse.pe`; no sigue redirecciones |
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
- [ ] Probar Mercado Pago y Nubefact con cuentas de prueba antes de cargar claves reales.
- [ ] Segundo factor para el equipo interno.

## Secretos

Van en Vercel, nunca en el repositorio. Si `SUPABASE_SERVICE_ROLE_KEY` se filtra, se rota de inmediato: salta todo el RLS. Si se filtra `CLAVE_CIFRADO`, hay que cambiarla y pedir a cada empresa que genere otro token en Nubefact.
