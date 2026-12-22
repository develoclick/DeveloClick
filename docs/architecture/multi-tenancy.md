# Aislamiento entre empresas

Base compartida, con `org_id` en cada fila y **RLS activo en todas las tablas**.

Tres barreras independientes:

1. `proxy.ts` desvía a quien no tiene sesión. Es comodidad, no seguridad.
2. Cada página y acción llama a `exigirEmpresa` o `exigirApp`, que consultan la membresía real.
3. Postgres aplica RLS y permisos por columna. Aunque fallen las anteriores, no salen datos ajenos.

La empresa activa se guarda en la cookie `dc_empresa`. Es solo una preferencia: si la persona no pertenece a esa empresa, se ignora.

## Pruebas

- `tests/db/aislamiento.test.ts`: lectura, escritura y funciones cruzadas entre dos empresas.
- `tests/e2e/plataforma.spec.ts`: URL directa, exportación y cookie manipulada desde otra cuenta.

Se comprobó que las pruebas detectan fallos: al abrir a propósito la política de productos, quitar el control de una función o quitar `security_invoker`, fallan.

**Límite:** se ejecutan sobre Postgres embebido con nuestras migraciones, no sobre Supabase. Hay que repetirlas contra el proyecto real antes de abrir.
