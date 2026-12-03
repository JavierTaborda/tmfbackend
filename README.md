# TMF Backend

Backend construido con NestJS y TypeScript. El proyecto incluye un contenedor PostgreSQL para desarrollo local.

## Estructura y estado actual

- `src/auth/`: módulo y guards para autenticación JWT.
- `src/database/`: `DatabaseService` crea Prisma Client con el adaptador PostgreSQL y conecta la base al iniciar el módulo.
- `src/catalog/`: listado de productos con filtros y precios limitados al nivel del comprador.
- `src/quotes/` y `src/group-buying/`: cálculo de cotizaciones y reservas de lotes de compra agrupada.
- `prisma/`: esquema, migraciones y seed de datos de ejemplo.
- `src/generated/prisma/`: Prisma Client generado; se crea con `prisma generate` y no se versiona.

El backend usa el prefijo `/api`. Incluye `GET /api`, `GET /api/catalog/products`, `POST /api/quotes/calculate` y `POST /api/group-buying/:lotId/reserve`.

## Requisitos

- Node.js y npm
- Docker con Docker Compose

## Puesta en marcha paso a paso

Ejecuta estos comandos desde la carpeta del proyecto.

### 1. Instalar dependencias

```bash
npm install
```

Prisma CLI y Prisma Client están declarados en la versión `7.10.1`.

### 2. Configurar la conexión a la base de datos

Crear `.env` a partir de la plantilla:

```bash
cp -n .env.example .env
```

`DATABASE_URL` debe usar el mismo usuario, contraseña, puerto y nombre de base configurados para PostgreSQL. La plantilla usa `tmf_database` en el puerto `5433`. No compartas ni subas el archivo `.env`.

### 3. Iniciar PostgreSQL

```bash
docker compose up -d
```

Esto inicia `tmf-postgres`. El puerto `5433` del equipo se conecta al `5432` del contenedor para evitar conflictos con una instalación local de PostgreSQL. Los datos se guardan en el volumen `tmf_data`.

### 4. Comprobar que PostgreSQL está listo

```bash
docker exec -it tmf-postgres pg_isready -U user_tmf -d tmf_database
```

El comando debe indicar que el servidor acepta conexiones. Si `tmf_data` ya existía antes de configurar `POSTGRES_DB`, Docker no crea la nueva base automáticamente; créala una sola vez dentro de PostgreSQL si todavía no existe.

```bash
docker exec -it tmf-postgres psql -U user_tmf -d user_tmf -c "CREATE DATABASE tmf_database;"
```

Para comprobar el estado del contenedor:

```bash
docker compose ps
```

### 5. Preparar la base de datos y generar Prisma Client

La configuración de Prisma está en `prisma.config.ts`, por eso se indica en los comandos con `--config`:

```bash
npx prisma validate --config prisma.config.ts
npx prisma migrate deploy --config prisma.config.ts
npx prisma generate --config prisma.config.ts
```

El esquema está en `prisma/schema.prisma`; `migrate deploy` aplica las migraciones existentes y Prisma Client se genera en `src/generated/prisma`. Para crear una nueva migración después de modificar el esquema, usa `npx prisma migrate dev --config prisma.config.ts --name nombre_del_cambio` y guarda la migración en el repositorio.

#### Cómo crear o modificar el seed

El archivo de datos iniciales es `prisma/seed.ts`. Para agregar productos o cambiar precios, edita allí el arreglo `products`; define los tramos de cantidad y los precios en el mismo orden que los niveles de comprador. El script usa `upsert` por SKU y por tramo de precio para actualizar los registros existentes sin duplicarlos al volver a ejecutarlo.

Prisma obtiene el comando que ejecuta el seed de `prisma.config.ts`. Verifica que la configuración incluya:

```ts
migrations: {
  path: 'prisma/migrations',
  seed: 'tsx prisma/seed.ts',
},
```

El seed define cinco productos con escalas de precio para tres niveles de comprador y un lote de compra agrupada. **Actualmente necesita actualizar su importación**: `prisma/seed.ts` apunta a `../generated/prisma/client.js`, pero el cliente se genera en `../src/generated/prisma/client.js`. Hasta corregirla, puede fallar en una instalación limpia o usar un cliente antiguo.

Una vez corregida esa importación, con PostgreSQL iniciado, las migraciones aplicadas, Prisma Client generado y `DATABASE_URL` configurada en `.env`, carga los datos ejecutando:

```bash
npx prisma db seed --config prisma.config.ts
```

Puedes volver a ejecutar el comando cuando cambies los datos del seed; los productos y tramos existentes se actualizan en lugar de duplicarse.

### 6. Iniciar el backend

En una terminal, desde la carpeta del proyecto:

```bash
npm run start:dev
```

La aplicación queda escuchando en el puerto `3000` por defecto. Se puede cambiar definiendo la variable de entorno `PORT`.

### 7. Probar el endpoint inicial

En otra terminal:

```bash
curl http://localhost:3000/api
```

La respuesta esperada es:

```text
Hello World!
```

## Documentación interactiva

En desarrollo, inicia el backend y abre [Swagger UI](http://localhost:3000/api/docs). Allí puedes consultar los parámetros y probar los endpoints; el documento OpenAPI está en `http://localhost:3000/api/docs-json`.

El catálogo funciona sin autenticación para invitados. Para probarlo como comprador, genera un token como se indica más abajo y pégalo en **Authorize** en Swagger, sin el prefijo `Bearer`. Swagger y el documento OpenAPI no se exponen cuando `NODE_ENV=production`.

## Consultar el catálogo

`GET /api/catalog/products` acepta `search` (nombre, SKU o marca), `minPrice`, `maxPrice`, `page` y `limit`. La paginación comienza en 1 y el límite predeterminado es 20 (máximo 100).

```bash
# Invitado: solo nombre, SKU, marca y especificaciones
curl 'http://localhost:3000/api/catalog/products?search=cemento'

# Comprador: precios del nivel indicado en su JWT
curl 'http://localhost:3000/api/catalog/products?minPrice=7&maxPrice=9' \
  -H 'Authorization: Bearer <token>'
```

Los invitados no pueden filtrar por precio. Para compradores, el rango selecciona productos con al menos un tramo de su nivel dentro del rango; la respuesta incluye todos los tramos de ese nivel. Los precios se devuelven como cadenas decimales.

### Cómo se consulta con Prisma Client

El método `listProducts` de `src/catalog/catalog.service.ts` usa `product.findMany()`, sin SQL manual:

1. Rechaza filtros de precio para invitados antes de consultar la base.
2. Construye un `where` tipado con `Prisma.ProductWhereInput`: solo productos activos. Si hay búsqueda, agrega un `OR` entre nombre, SKU y marca usando `contains` y `mode: 'insensitive'`. Escapa `%`, `_` y `\` para buscarlos literalmente.
3. Usa `select` para pedir únicamente los campos públicos cuando el rol es `GUEST`.
4. Para compradores con rango de precio, agrega `priceTiers.some`: debe existir un tramo del mismo nivel con `unitPrice.gte` (mínimo) y/o `unitPrice.lte` (máximo), ambos inclusivos.
5. Selecciona los tramos del nivel del comprador, ordenados por `minQuantity`. Este filtro de la relación es independiente de `some`: se devuelven todos los tramos de ese nivel, no solo los que cumplen el rango.
6. Ordena productos por `id` y pagina con `take: limit` y `skip: (page - 1) * limit`. Convierte cada `Decimal` de precio con `toFixed(2)` para conservar respuestas como `"8.50"`.

Prisma genera y ejecuta el SQL a partir de estos objetos. No se modifica el esquema ni se necesita una migración.

## Generar tokens de prueba

Los guards y el servicio de cotizaciones comparten `isBuyerRole()` de `src/auth/auth.types.ts`. La lista `BUYER_ROLES` define los niveles admitidos y el tipo `BuyerRole` se deriva de ella.

Configura `JWT_SECRET` en `.env` con el mismo valor que utiliza el backend. Desde la raíz del proyecto, ejecuta el generador indicando el nivel y el identificador del comprador:

El punto de entrada `src/main.ts` carga `dotenv/config` antes de importar `AppModule`: los módulos leen las variables de entorno al evaluarse. Si cambias `JWT_SECRET`, reinicia el backend y genera un token nuevo.

```bash
npx tsx scripts/generate-token.ts NIVEL_2_MINORISTA buyer-001
```

Para generar un token de ejemplo para cada nivel disponible:

```bash
npx tsx scripts/generate-token.ts NIVEL_2_MINORISTA buyer-001
npx tsx scripts/generate-token.ts NIVEL_1_MAYORISTA buyer-002
npx tsx scripts/generate-token.ts NIVEL_0_FABRICANTE buyer-003
```

El script imprime un JWT por comando. Copia el token y envíalo en el encabezado `Authorization: Bearer <token>` al llamar un endpoint protegido. Si omites los argumentos, usa `NIVEL_2_MINORISTA` y `buyer-001` por defecto. El rol `GUEST` no necesita token.

Estos tokens y la clave deben mantenerse privados; usa una clave segura y distinta en producción.

## Crear módulos con NestJS

Después de instalar las dependencias, usa Nest CLI desde la raíz del proyecto. Por ejemplo, para crear un módulo de inventario:

```bash
npx nest generate module inventario
npx nest generate controller inventario
npx nest generate service inventario
```

O completo

```bash
npx nest generate resource inventario
```

También puedes usar las formas abreviadas `nest g mo`, `nest g co`, `nest g s`, `nest g res` con `npx`. Los comandos crean los archivos dentro de `src/inventario/`: el módulo agrupa sus componentes, el controlador recibe las solicitudes y el servicio contiene la lógica.

Nest CLI registra el módulo en el módulo padre y agrega el controlador y el servicio al módulo correspondiente. Revisa los archivos generados antes de implementar las rutas y las reglas de negocio. Por defecto también se generan archivos de pruebas para el controlador y el servicio.

## Base de datos local

La configuración de desarrollo de Docker Compose es:

| Parámetro | Valor |
| --- | --- |
| Host | `localhost` |
| Puerto del equipo | `5433` |
| Puerto del contenedor | `5432` |
| Base de datos | `tmf_database` |
| Usuario | `user_tmf` |
| Contraseña | `pass_tmf` |
| Contenedor | `tmf-postgres` |

Estas credenciales son únicamente para desarrollo local; no las uses en producción. `DatabaseService` utiliza Prisma Client para conectar el backend a PostgreSQL.

## Pruebas automatizadas

Ejecuta las pruebas unitarias, que usan dependencias simuladas:

```bash
npm test
```

Para comprobar el **muro de privacidad y reservas simultáneas con PostgreSQL real**, usa una base exclusiva para pruebas. No uses la base de desarrollo ni producción: las pruebas crean y eliminan sus propios registros.

1. Inicia Docker Desktop y PostgreSQL:
   ```bash
   docker compose up -d postgres
   ```
2. Crea la base de pruebas una sola vez (omite este paso si ya existe):
   ```bash
   docker compose exec -T postgres createdb -U user_tmf tmf_test
   ```
3. En la misma terminal, configura la conexión de pruebas y aplica las migraciones a **esa base**:
   ```bash
   export TEST_DATABASE_URL='postgresql://user_tmf:pass_tmf@localhost:5433/tmf_test?schema=public'
   DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy --config prisma.config.ts
   ```
   Esta URL usa las credenciales locales de `docker-compose.yml`. Si las cambiaste, ajusta la URL. No compartas credenciales reales.
4. Ejecuta las pruebas:
   ```bash
   npm run test:integration
   ```

Las pruebas verifican que un invitado no vea precios ni pueda filtrarlos; que cada nivel solo vea sus propios precios y no pueda descubrir los de otro mediante filtros; y que dos reservas simultáneas no superen el cupo. La prueba de reservas comprueba también que la reserva fallida se revierta. Al finalizar se eliminan únicamente los registros creados por la prueba. Si falta `TEST_DATABASE_URL`, el comando falla en lugar de usar la base habitual.

## Comandos útiles

```bash
# Detener los servicios sin borrar los datos
docker compose down

# Volver a iniciar PostgreSQL
docker compose up -d

# Compilar la aplicación
npm run build

# Ejecutar pruebas unitarias
npm test

# Ejecutar pruebas e2e
npm run test:e2e

# Ejecutar integración (requiere TEST_DATABASE_URL y migraciones)
npm run test:integration

# Ejecutar el linter
npm run lint
```

El volumen `tmf_data` conserva la base de datos al detener los servicios. Para eliminar también ese volumen y sus datos locales:

```bash
docker compose down -v
```
