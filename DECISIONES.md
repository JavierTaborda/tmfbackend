# Decisiones de diseño
Elegí Prisma ORM para definir el esquema y las relaciones con tipos, generar el cliente y, cuando haga falta, ejecutar SQL parametrizado dentro de transacciones. Ademas de manejar las rehglas de negocio directamente en los modelos y manejar migraciones directamente con code firsts, optimizando los tiempos de desarrollo.

Implemente npm install @nestjs/jwt, para manejar los niveles mediante un toke JWT, que sera firmado para garantizar la integridad del mismo y nunca mostrar datos sensibles si este es modificado ya que sera rechazado o tomado como GUEST.

La logica se hace con dos Guard de Nest, para rechazar o filtrar la data desde la solicitud en el controller, uno para autenticar y dar acceso a los usuarios `jwt-auth-guard`
y el segundo es un optional solo para mostrar el catalogo. Siempre desde el type de auth se podra validar los roles con el BuyerRole .

En el enpoint  le cotizador  /api/quotes/calculate recibe los productos y cantidades solicitadas. Primero se identifica al comprador mediante el JWT y  su nivel. Después se consulta los productos activos y únicamente los tramos de precio correspondientes a ese nivel. Valida el MOQ de cada producto, identifico el tramo según la cantidad solicitada, calculo los subtotales y finalmente devuelvo el desglose y el total de la proforma.

En el Endpint api/group-buying/ PostgreSQL comprueba que el lote siga activo y tenga suficientes unidades justo cuando la actualización. Si no cumple las condiciones, no descuenta nada, ademas, con postgre se bloquean las  filas durante los updates (Race condition). La base de datos no permitirá dos reservas del mismo comprador con la misma clave, incluso si llegan simultáneamente (Indetencia).

Bajo esta logica con BuerRoles  creacion de modulos se pude seguir implementabdo con lo guards en los controllers proteccion de rutas. acceso a la data para futuras implementaciones.



## Manejo de excepciones

Implemente un filtro global `AllExceptionsFilter` registrado con `APP_FILTER`, para manejar los errores de los endpoints en un solo lugar. Cuando se lanza una excepcion devuelve `statusCode`, `message`, `timestamp` y `path` con la ruta de la solicitud. Si es un error HTTP menor a 500 conserva su codigo y mensaje, incluyendo listas de errores de validacion. Para errores 500 o mayores devuelve un mensaje generico y guarda el detalle en los logs con `Logger` de Nest, para no mostrar informacion interna al cliente.

## Modelo de datos y privacidad

- `Product` guarda el catálogo y se relaciona uno a muchos con `PriceTier` y `GroupBuyLot`.
- `PriceTier` asigna a un producto precios por `BuyerLevel` y tramo de cantidad. `GUEST` está en `UserRole`, pero no en `BuyerLevel`, por lo que no tiene precios asignables.
- `GroupBuyLot` representa el cupo de un producto y se relaciona uno a muchos con `Reservation`.
- `Reservation` registra comprador, cantidad y clave idempotente. La restricción única sobre `buyerId` e `idempotencyKey` hace que la base de datos rechace duplicados.

