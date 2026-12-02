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

La configuración de Prisma está en `prisma7.config.ts`, por eso se indica en los comandos con `--config`:

```bash
npx prisma validate --config prisma7.config.ts
npx prisma migrate dev --config prisma7.config.ts --name init
npx prisma generate --config prisma7.config.ts
```

El esquema está en `prisma/schema.prisma`; la migración inicial crea sus tablas y Prisma Client se genera en `generated/prisma`. `migrate dev` se usa en desarrollo para crear migraciones al cambiar el esquema. Guarda y sube al repositorio la carpeta `prisma/migrations`.

#### Al ejecutar el proyecto en otra PC

Después de instalar dependencias, configurar `.env` y levantar PostgreSQL, aplica las migraciones existentes y genera el cliente:

```bash
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

En esa PC no vuelvas a crear la migración inicial con `migrate dev --name init`; `migrate deploy` aplica las migraciones guardadas en `prisma/migrations`.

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
