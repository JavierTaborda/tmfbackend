# Decisiones de diseño

## Modelo de datos y privacidad

Elegí Prisma ORM para definir el esquema y las relaciones con tipos, generar el cliente y, cuando haga falta, ejecutar SQL parametrizado dentro de transacciones. El modelo separa las responsabilidades:

- `Product` guarda el catálogo y se relaciona uno a muchos con `PriceTier` y `GroupBuyLot`.
- `PriceTier` asigna a un producto precios por `BuyerLevel` y tramo de cantidad. `GUEST` está en `UserRole`, pero no en `BuyerLevel`, por lo que no tiene precios asignables.
- `GroupBuyLot` representa el cupo de un producto y se relaciona uno a muchos con `Reservation`.
- `Reservation` registra comprador, cantidad y clave idempotente. La restricción única sobre `buyerId` e `idempotencyKey` hace que la base de datos rechace duplicados.

Para evitar filtraciones en nuevos endpoints, el catálogo debe pasar por un servicio común que derive el nivel de la identidad autenticada, consulte únicamente ese nivel y construya una respuesta explícita. Para `GUEST`, debe omitir precio y stock. No se deben devolver directamente modelos de Prisma ni confiar en un nivel de precio enviado por el cliente.

## Concurrencia e idempotencia

La reserva debe descontar el cupo con una actualización condicional en PostgreSQL —solo si quedan suficientes unidades— y registrar la reserva en la misma transacción. Si la actualización no afecta filas, no hay cupo suficiente. PostgreSQL aplica esta operación aunque dos solicitudes lleguen simultáneamente o a instancias distintas; la clave idempotente impide registrar dos veces el mismo reintento. Prisma permite ejecutar esta lógica con operaciones tipadas o SQL parametrizado si se necesita más control.

Al escalar, mantendría PostgreSQL como fuente de verdad y agregaría reintentos controlados ante conflictos transitorios. Un bloqueo en memoria no sirve entre varias instancias. Si hubiera contención sostenida, evaluaría una cola de reservas, sin quitar la actualización atómica ni la restricción idempotente de la base de datos.

## Alcance y pruebas

El esquema representa estas reglas, pero los endpoints y las transacciones aún deben implementarse. Las pruebas actuales cubren el endpoint de ejemplo; faltan pruebas de negocio para verificar que cada rol solo reciba sus campos y precios, y que reservas simultáneas no sobrevendan el lote ni dupliquen una solicitud repetida.
