# PSS PDF portal

Sign-in front door for the PSS PDF editor. Staff use a `@pss.edu.mh` Google account. The editor itself has no login; nginx allows a request through only when `GET /portal/api/gate` returns 204.

The public site is `https://pdf.pss.edu.mh`. `NEXTAUTH_URL` is the auth API, `https://pdf.pss.edu.mh/portal/api/auth`.

## Environment

Copy `.env.example` to `.env` for Docker and to `.env.local` for `dev.sh`. Never commit those copies.

| Variable | Purpose |
|---|---|
| `NEXTAUTH_URL` | NextAuth endpoint, including `/portal/api/auth`. Local: `http://localhost:3002/portal/api/auth` |
| `NEXTAUTH_SECRET` | JWT signing secret |
| `DATABASE_URL` | Docker: host `portal-db`, port 5432. Local: `localhost:5435` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database `pss_pdf_portal` |
| `EMAIL_ENCRYPTION_KEY` | Exactly 32 characters. Encrypts the SMTP password |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth. Both must be set or Google sign-in is off |
| `ALLOWED_GOOGLE_DOMAIN` | `pss.edu.mh`. Empty rejects every Google sign-in |
| `ENABLE_PASSWORD_LOGIN` | `true` registers the credentials provider and shows the `/admin` password form. Anything else rejects password logins |
| `BOOTSTRAP_ADMIN_EMAILS` | Comma-separated Google accounts created or upgraded to `ADMIN` on sign-in |
| `ADMIN_SEED_PASSWORD` | Initial password for `admin@pss.edu.mh`. The seed exits if this is unset |

`.env.local` example database URL:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5435/pss_pdf_portal"
NEXTAUTH_URL="http://localhost:3002/portal/api/auth"
```

## Google OAuth

In the `pss.edu.mh` Google Cloud project, create an OAuth client:

- User type: **Internal**
- Authorized redirect URI: `https://pdf.pss.edu.mh/portal/api/auth/callback/google`
- JavaScript origin: `https://pdf.pss.edu.mh`

Put the client id and secret in `.env`. The portal also sends `hd=pss.edu.mh` and rejects any account that is not verified or not on that domain.

## Local development

Requires Docker (for Postgres) and pnpm 10.28.2.

```bash
cp .env.example .env.local
# set NEXTAUTH_URL, NEXTAUTH_SECRET, DATABASE_URL (localhost:5435), ADMIN_SEED_PASSWORD
bash dev.sh
```

`dev.sh` starts `portal-db` with `docker-compose.dev.yml`, which publishes `127.0.0.1:5435`. The production compose file does not. It then applies migrations and runs Next on port 3002.

Seed the admin after the database is up:

```bash
pnpm dotenv -e .env.local -- pnpm db:seed
```

Sign in at `http://localhost:3002/portal/admin` with `admin@pss.edu.mh`. The first login must change that password.

## Docker deploy

On the app VM, from a checkout of `pss/main`:

```bash
bash portal/deploy.sh
```

That pulls `origin/pss/main` and runs `docker compose -f portal/docker-compose.yml up -d --build`.

| Service | Container | Host port |
|---|---|---|
| portal | `pss-pdf-portal` | `${BIND_IP:-127.0.0.1}:3002` |
| portal-db | `pss-pdf-portal-db` | none |

These names and ports are not shared with Sign-Dock (3001 / 5434) or the PDF editor (8090). The container clock is `Pacific/Majuro`.

## nginx

Install `portal/deploy/nginx-pdf.pss.edu.mh.conf` on the nginx VM. Certificates are `/etc/letsencrypt/live/pdf.pss.edu.mh/`. The BytePaper host is `192.168.84.86`.

- `/portal/` proxies to `192.168.84.86:3002`
- `/` proxies to the editor on `192.168.84.86:8090` after `auth_request /_pss_gate`
- A 401 from the gate redirects to `/portal/login?callbackUrl=$request_uri`
- Each proxy sends `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`

`portal/deploy/nginx-http-bytepaper.conf` is installed as `/etc/nginx/conf.d/nginx-http-bytepaper.conf`. It defines `map`, `log_format pss_pdf`, and `limit_req_zone pss_login` (10 requests per minute) once in the http context. The site file applies that zone only to `POST /portal/api/auth/callback/credentials`. Session and CSRF polling are not limited. Production publishes the portal on `BIND_IP` from `portal/.env` (`192.168.84.86`). Unset, the port stays on `127.0.0.1`.

Check the file on the nginx VM:

```bash
nginx -t
```

## Backup and restore

The portal database is `pss_pdf_portal` inside `pss-pdf-portal-db`. Postgres has no host port. There is no backup button in the app.

Backup:

```bash
docker exec pss-pdf-portal-db pg_dump -U postgres -d pss_pdf_portal -Fc > pss_pdf_portal.dump
```

Restore into an existing database:

```bash
docker exec -i pss-pdf-portal-db pg_restore -U postgres -d pss_pdf_portal --clean --if-exists < pss_pdf_portal.dump
```

Keep dumps outside the git tree.

## How the editor is gated

1. A browser request for anything other than `/portal/` hits nginx `location /`.
2. nginx calls `GET /portal/api/gate` with the session cookie and no body.
3. The gate returns 204 only when the JWT session matches a database user who is active, not soft-deleted, and on `@pss.edu.mh`.
4. Otherwise nginx redirects to `/portal/login?callbackUrl=...`.
5. After Google sign-in, the browser is sent back to that same-origin path.
6. Deactivating or soft-deleting a user does not wait for the JWT to expire. The next editor request is denied because the gate reads the database.

`/portal/dashboard` has an **Open PDF Editor** link to `/`, which is the editor, not another portal page.
