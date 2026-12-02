# TMF Backend

Backend construido con NestJS y TypeScript. El proyecto incluye un contenedor PostgreSQL para desarrollo local.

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

### 5. Validar el esquema, crear la migración y generar Prisma Client

La configuración de Prisma está en `prisma.config.ts`, por eso se indica en los comandos con `--config`:

```bash
npx prisma validate --config prisma.config.ts
npx prisma migrate dev --config prisma.config.ts --name init
npx prisma generate --config prisma.config.ts
npx prisma db seed --config prisma.config.ts
```

El esquema está en `prisma/schema.prisma`; la migración inicial crea sus tablas y Prisma Client se genera en `generated/prisma`. El seed carga cinco productos con escalas de precio por volumen para los tres niveles de comprador y un lote de compra agrupada. En Prisma 7 se ejecuta explícitamente con `prisma db seed`; `migrate dev` crea migraciones durante el desarrollo. Guarda y sube al repositorio `prisma/migrations`.

#### Cómo crear o modificar el seed

El archivo de datos iniciales es `prisma/seed.ts`. Para agregar productos o cambiar precios, edita allí el arreglo `products`; define los tramos de cantidad y los precios en el mismo orden que los niveles de comprador. El script usa `upsert` por SKU y por tramo de precio para actualizar los registros existentes sin duplicarlos al volver a ejecutarlo.

Prisma obtiene el comando que ejecuta el seed de `prisma.config.ts`. Verifica que la configuración incluya:

```ts
migrations: {
  path: 'prisma/migrations',
  seed: 'tsx prisma/seed.ts',
},
```

Con PostgreSQL iniciado, las migraciones aplicadas, Prisma Client generado y `DATABASE_URL` configurada en `.env`, carga los datos ejecutando:

```bash
npx prisma db seed --config prisma.config.ts
```

Puedes volver a ejecutar el comando cuando cambies los datos del seed; los productos y tramos existentes se actualizan en lugar de duplicarse.

#### Al ejecutar el proyecto en otra PC

Después de instalar dependencias, configurar `.env` y levantar PostgreSQL, aplica las migraciones existentes y genera el cliente:

```bash
npx prisma migrate deploy --config prisma.config.ts
npx prisma generate --config prisma.config.ts
npx prisma db seed --config prisma.config.ts
```

En esa PC no vuelvas a crear la migración inicial con `migrate dev --name init`; `migrate deploy` aplica las migraciones guardadas en `prisma/migrations`. Ejecuta el seed si quieres cargar los datos de ejemplo.

### 6. Iniciar el backend

En una terminal, desde la carpeta del proyecto:

```bash
npm run start:dev
```

La aplicación queda escuchando en el puerto `3000` por defecto. Se puede cambiar definiendo la variable de entorno `PORT`.

### 7. Probar el endpoint inicial

En otra terminal:

```bash
curl http://localhost:3000
```

La respuesta esperada es:

```text
Hello World!
```

## Generar tokens de prueba

Configura `JWT_SECRET` en `.env` con el mismo valor que utiliza el backend. Desde la raíz del proyecto, ejecuta el generador indicando el nivel y el identificador del comprador:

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

Estas credenciales son únicamente para desarrollo local; no las uses en producción. Prisma tiene configurados el esquema y la conexión, pero el backend NestJS todavía no utiliza Prisma Client en sus servicios.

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

# Ejecutar el linter
npm run lint
```

El volumen `tmf_data` conserva la base de datos al detener los servicios. Para eliminar también ese volumen y sus datos locales:

```bash
docker compose down -v
```
