# Permisos

| Acción | Propietario | Administrador | Empleado | Solo lectura |
| --- | --- | --- | --- | --- |
| Ver productos, movimientos y exportar | Sí | Sí | Sí | Sí |
| Crear y editar productos, registrar movimientos | Sí | Sí | Sí | No |
| Ver cotizaciones y clientes, descargar PDF y exportar | Sí | Sí | Sí | Sí |
| Crear, emitir y cerrar cotizaciones; editar clientes | Sí | Sí | Sí | No |
| Cambiar impuesto, numeración, condiciones y logo | Sí | Sí | No | No |
| Ver ventas, deudas, reportes y comprobantes; exportar | Sí | Sí | Sí | Sí |
| Registrar ventas, deudas, abonos y gestiones; emitir boletas y facturas | Sí | Sí | Sí | No |
| Crear links de pago, también desde una venta, confirmar o rechazar avisos, anular un link sin pagar | Sí | Sí | Sí | No |
| Emitir boleta o factura de una venta con link antes del pago, confirmando la entrega | Sí | Sí | No | No |
| Cambiar las cuentas donde se recibe; anular un link pagado | Sí | Sí | No | No |
| Abrir y cerrar caja, anotar gastos y retiros | Sí | Sí | Sí | No |
| Ver cuánto debería haber en caja y los cierres anteriores | Sí | Sí | No | No |
| Ver costos, margen y ganancia bruta | Sí | Sí | Si la empresa lo permite | Si la empresa lo permite |
| Rebajar precios sin tope, cambiar el precio de lista | Sí | Sí | Hasta el tope de la empresa | No |
| Decidir ambas cosas (Equipo) | Sí | Sí | No | No |
| Presentaciones, precio por mayor y clientes mayoristas | Sí | Sí | Solo sin tope de rebaja | No |
| Ver compras y proveedores | Sí | Sí | Si ve costos | Si ve costos |
| Registrar compras, pagos y proveedores | Sí | Sí | Si ve costos | No |
| Registrar devoluciones; anular compras y sus pagos | Sí | Sí | No | No |
| Anular ventas y abonos, cancelar deudas, emitir notas de crédito y bajas | Sí | Sí | No | No |
| Configurar facturación, contratar y cancelar el plan | Sí | Sí | No | No |
| Invitar empleados y solo lectura | Sí | Sí | No | No |
| Invitar o cambiar administradores | Sí | No | No | No |
| Nombrar otro propietario | Sí | No | No | No |
| Editar datos de la empresa, ver actividad | Sí | Sí | No | No |

- Una empresa nunca se queda sin propietario.
- Una invitación solo la acepta una cuenta con ese mismo correo verificado. Vence en 7 días.
- Retirar el acceso surte efecto en la siguiente petición.
- Lo que vende cada persona lo ven todos los roles.
- **Costos.** De fábrica no los ven empleados ni solo lectura. Lo aplica la base: nadie lee las columnas de costo de las tablas; se leen por `product_list`, `movement_log`, `inventory_summary` y `sales_report`, que los devuelven nulos a quien no puede. Un empleado sí puede escribir el costo al crear un producto.
- **Tope de rebaja.** De fábrica, 10 %. Compara lo cobrado con el precio de lista: cuenta el descuento y el precio bajado a mano. Se aplica al vender y al emitir una cotización. El precio de una cotización ya emitida se respeta, en su misma unidad. El precio de lista es el que toca por presentación, cantidad y cliente.
- **Lo que el tope no cubre:** líneas libres y ventas en otra moneda no tienen precio de lista con qué comparar; ahí solo se limita la casilla de descuento. Quedan a la vista en la venta.
- **Caja a ciegas.** El empleado cuenta sin saber cuánto debería haber.

**Equipo de DeveloClick** (`platform_admins`): ve empresas, correos de sus miembros, suscripciones y leads. También los cobros de planes y el uso: qué tipo de operación hizo cada persona y cuándo, y cuántos productos tiene la empresa. **No ve el contenido: ni productos, ni movimientos, clientes, cotizaciones, ventas, compras, proveedores, deudas ni comprobantes** de los clientes, ni sus importes. Las funciones `admin_*` devuelven solo esos campos y `tests/db/administracion.test.ts` lo comprueba.

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'correo-del-equipo';
```
