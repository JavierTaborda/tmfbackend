# Decisiones de diseño
Elegí Prisma ORM para definir el esquema y las relaciones con tipos, generar el cliente y, cuando haga falta, ejecutar SQL parametrizado dentro de transacciones. Ademas de manejar las rehglas de negocio directamente en los modelos y manejar migraciones directamente con code firsts, optimizando los tiempos de desarrollo.

Implemente npm install @nestjs/jwt, para manejar los niveles mediante un toke JWT, que sera firmado para garantizar la integridad del mismo y nunca mostrar datos sensibles si este es modificado ya que sera rechazado o tomado como GUEST.

La logica se hace con dos Guard de Nest, para rechazar o filtrar la data desde la solicitud en el controller, uno para autenticar y dar acceso a los usuarios `jwt-auth-guard`
y el segundo es un optional solo para mostrar el catalogo. Siempre desde el type de auth se podra validar los roles yy agregar mas aca.

## Modelo de datos y privacidad



- `Product` guarda el catálogo y se relaciona uno a muchos con `PriceTier` y `GroupBuyLot`.
- `PriceTier` asigna a un producto precios por `BuyerLevel` y tramo de cantidad. `GUEST` está en `UserRole`, pero no en `BuyerLevel`, por lo que no tiene precios asignables.
- `GroupBuyLot` representa el cupo de un producto y se relaciona uno a muchos con `Reservation`.
- `Reservation` registra comprador, cantidad y clave idempotente. La restricción única sobre `buyerId` e `idempotencyKey` hace que la base de datos rechace duplicados.

