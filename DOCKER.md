# Teesta Nursing Institute on Docker Desktop

Run these commands from the directory containing `compose.yaml` with Docker Desktop in Linux container mode. Keep the existing PostgreSQL service running. The web service uses the same database and Cloudinary account as your local application, so edits in either app affect the same records and media.

## Start or update

```powershell
Set-Location 'D:\TGOI\Teesta-Nursing--Institute'
docker compose config --quiet
docker compose up -d --build --wait web
docker compose ps
Invoke-RestMethod http://localhost:3001/api/health
```

Open [the website](http://localhost:3001) or [admin login](http://localhost:3001/admin/login). Use the existing admin account. The port is published only on this computer. To change it, set `$env:TEESTA_PORT = '3002'` before starting Compose. Use localhost for the browser because the production build sets secure cookies.

The first build downloads a Node base image, Debian packages, locked npm dependencies, Prisma engines and Google fonts. Rebuild after source changes. After editing runtime settings, run `docker compose up -d --force-recreate --wait web`.

## Configuration and data

Compose reads the project `.env` at runtime. Supply `DATABASE_URL`, `JWT_SECRET` (at least 32 bytes), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. Use the restricted application key. Keep privileged setup credentials out of the runtime. If a value contains dollar signs, single-quote it in the env file. Shell variables take precedence. Avoid sharing expanded Compose configuration or container inspection output because it can include secrets.

`SITE_URL` defaults to the local web address. Set it to the canonical HTTPS origin for a public environment. The Docker build context excludes env files and local caches. Assets under `public` ship with the image. Uploaded media stays in Cloudinary.

Inside Docker Desktop only, the startup module maps a loopback PostgreSQL hostname to `host.docker.internal` and keeps the port, database and schema. Other database hosts are passed through. Compose does not create, reset or migrate the existing database on startup. The health endpoint checks that Prisma can read the Contact table. A 503 means you should check PostgreSQL availability, access and migrations.

## Database maintenance

Check migration status separately. The web image does not need to run the migration CLI.

```powershell
docker compose build migrate
docker compose run --rm migrate status
```

For a new database or a reviewed pending change, confirm the target, take a backup and verify a restore before applying migrations. Only then run `docker compose run --rm migrate deploy`. A fresh database needs its own administrator. No default login is bundled.

## Regression test

With local Node dependencies and Chrome installed, run the following on a development machine against a local test database. The suite creates a unique PostgreSQL schema, runs the migration image, starts a separate application container on port 39781 and removes its test schema and container on completion. The database user must be able to create schemas. This mode does not send Cloudinary credentials.

```powershell
docker compose build web migrate
node --env-file=.env tests/integration.mjs --docker --browser
```

Omit `--browser` for the API suite only.

## Stop

```powershell
docker compose down
```

This removes the Compose containers and network. The external PostgreSQL database and Cloudinary assets remain in place. Local Docker Desktop is the scope of this configuration. Public hosting still requires an HTTPS endpoint, production secrets, backups and monitoring.
