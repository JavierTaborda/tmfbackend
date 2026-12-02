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

La variable `DATABASE_URL` debe apuntar a la base `user_tmf` del contenedor local. No compartas ni subas el archivo `.env`.

### 3. Iniciar PostgreSQL

```bash
docker compose up -d
```

Esto crea el contenedor `tmf-postgres`, expone PostgreSQL en el puerto `5432` y guarda los datos en el volumen `tmf_data`.

### 4. Comprobar que PostgreSQL está listo

```bash
docker exec -it tmf-postgres pg_isready -U user_tmf
```

El comando debe indicar que el servidor acepta conexiones. En `docker-compose.yml`, el usuario configurado es `user_tmf`

Para comprobar el estado del contenedor:

```bash
docker compose ps
```

### 5. Validar el esquema y generar Prisma Client

La configuración de Prisma está en `prisma7.config.ts`, por eso se indica en los comandos con `--config`:

```bash
npx prisma validate --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
```

El esquema está en `prisma/schema.prisma` y genera Prisma Client en `generated/prisma`. Por ahora el esquema no contiene modelos.

Cuando agregues el primer modelo, crea y aplica una migración de desarrollo con:

```bash
npx prisma migrate dev --config prisma7.config.ts --name init
```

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
| Puerto | `5432` |
| Base de datos inicial | `user_tmf` |
| Usuario | `user_tmf` |
| Contraseña | `pass_tmf` |
| Contenedor | `tmf-postgres` |

Estas credenciales son únicamente para desarrollo local; no las uses en producción. Prisma tiene configurada la conexión y el esquema, pero el backend NestJS todavía no utiliza Prisma Client en sus servicios.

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
