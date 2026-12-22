# Permisos

| Acción | Propietario | Administrador | Empleado | Solo lectura |
| --- | --- | --- | --- | --- |
| Ver productos, movimientos y exportar | Sí | Sí | Sí | Sí |
| Crear y editar productos, registrar movimientos | Sí | Sí | Sí | No |
| Ver cotizaciones y clientes, descargar PDF y exportar | Sí | Sí | Sí | Sí |
| Crear, emitir y cerrar cotizaciones; editar clientes | Sí | Sí | Sí | No |
| Cambiar impuesto, numeración, condiciones y logo | Sí | Sí | No | No |
| Invitar empleados y solo lectura | Sí | Sí | No | No |
| Invitar o cambiar administradores | Sí | No | No | No |
| Nombrar otro propietario | Sí | No | No | No |
| Editar datos de la empresa, ver actividad | Sí | Sí | No | No |

- Una empresa nunca se queda sin propietario.
- Una invitación solo la acepta una cuenta con ese mismo correo verificado. Vence en 7 días.
- Retirar el acceso surte efecto en la siguiente petición.
- El costo de los productos lo ven todos los roles, incluido solo lectura. Si un cliente pide ocultarlo, es un cambio de base de datos, no solo de pantalla.

**Equipo de DeveloClick** (`platform_admins`): ve empresas, correos de sus miembros, suscripciones y leads. **No ve productos, movimientos, clientes ni cotizaciones** de los clientes.

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'correo-del-equipo';
```
