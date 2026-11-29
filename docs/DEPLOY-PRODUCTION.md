# Deploy BytePaper on the production VM

The VM is the Proxmox community Docker helper: Debian 13, hostname `bytepaper`, Cloud-Init user (not root), SSH key login, DNS from the AD domain controllers, search domain `ad.pss.edu.mh`. Docker Engine and the compose plugin are already installed. nginx runs on this same VM. The public name is `pdf.pss.edu.mh`.

The editor listens on `127.0.0.1:8090`. The portal listens on `127.0.0.1:3002`. Postgres has no host port. Staff reach both only through nginx.

Run these commands as the Cloud-Init user. `sudo` is required for packages, nginx, ufw, and cron. Do not clone or build as root.

## 1. Confirm the VM, then patch it

```bash
hostnamectl
resolvectl status
docker version
docker compose version
```

`hostnamectl` should show `Static hostname: bytepaper`. If it does not:

```bash
sudo hostnamectl set-hostname bytepaper
```

`resolvectl status` should list the AD domain controllers as DNS servers and `ad.pss.edu.mh` as a search domain. Leave those Cloud-Init addresses in place. Do not replace them with guessed IPs.

Docker is already installed. These two version commands are the check. Do not install Docker again.

```bash
sudo apt update
sudo apt full-upgrade -y
sudo apt install -y unattended-upgrades apt-listchanges nginx certbot python3-certbot-nginx ufw
sudo dpkg-reconfigure -f noninteractive unattended-upgrades
sudo systemctl enable --now unattended-upgrades
```

Reboot if `apt full-upgrade` installed a new kernel, then SSH in again with the same key before continuing.

## 2. SSH: keys only, no root login

Do this only after a second terminal has logged in with the SSH key and that session still works. Keep the current session open until the new login succeeds.

```bash
sudo tee /etc/ssh/sshd_config.d/99-bytepaper-hardening.conf >/dev/null <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
sudo sshd -t
sudo systemctl reload ssh
```

From another machine, using the Cloud-Init user:

```bash
ssh -o PreferredAuthentications=publickey <cloud-init-user>@bytepaper
```

That must succeed. A password login must be refused.

## 3. Firewall

Allow SSH only from the IT subnet. Replace `10.0.0.0/24` before enabling ufw. A wrong subnet locks this session out; keep one SSH session open until a new connection from that subnet works.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow from 10.0.0.0/24 to any port 22 proto tcp comment 'SSH from IT'
sudo ufw enable
sudo ufw status verbose
```

Nothing else is opened. 8090, 3002, and 5432 stay closed because those processes bind to localhost or to the Docker network only.

## 4. Clone and create portal/.env

```bash
git clone --branch feature/bytepaper-rebrand https://github.com/nlangidrik/PSS-PDF.git "$HOME/PSS-PDF"
cd "$HOME/PSS-PDF"
git status -sb
```

`git status` should show `## feature/bytepaper-rebrand`.

Create the portal env file and fill the secrets. This writes `portal/.env` and prints nothing secret.

```bash
cd "$HOME/PSS-PDF/portal"
cp .env.example .env
python3 - <<'PY'
import pathlib, secrets
path = pathlib.Path(".env")
text = path.read_text()
text = text.replace("CHANGE_ME", secrets.token_urlsafe(24))
text = text.replace("replace-me-with-a-generated-secret", secrets.token_urlsafe(32))
text = text.replace("change-this-key-to-32-chars!!!!!", secrets.token_hex(16))
text = text.replace("replace-with-a-seed-password", secrets.token_urlsafe(18))
text = text.replace('NODE_ENV="development"', 'NODE_ENV="production"')
text = text.replace('ENABLE_PASSWORD_LOGIN="false"', 'ENABLE_PASSWORD_LOGIN="true"')
path.write_text(text)
path.chmod(0o600)
print("Wrote portal/.env")
PY
```

`ENABLE_PASSWORD_LOGIN` is `true` only until Google sign-in is confirmed, in section 8.

Edit the two Google lines. In the `pss.edu.mh` Google Cloud project the OAuth client is Internal, the JavaScript origin is `https://pdf.pss.edu.mh`, and the redirect URI is `https://pdf.pss.edu.mh/portal/api/auth/callback/google`.

```bash
nano "$HOME/PSS-PDF/portal/.env"
```

Set:

```bash
GOOGLE_CLIENT_ID="the-client-id"
GOOGLE_CLIENT_SECRET="the-client-secret"
ALLOWED_GOOGLE_DOMAIN="pss.edu.mh"
```

Leave `EDITOR_PUBLIC_URL` commented out. nginx serves the editor at `/`.

Confirm the password in `DATABASE_URL` is the same value as `POSTGRES_PASSWORD`, and that `ENABLE_PASSWORD_LOGIN` is `true`:

```bash
grep -E '^(NODE_ENV|ENABLE_PASSWORD_LOGIN|ALLOWED_GOOGLE_DOMAIN|POSTGRES_PASSWORD|DATABASE_URL)=' .env
```

Do not commit `.env`.

## 5. Editor settings.yml

The mounted file overrides the compose environment. Copy the template, which already has feedback off, English only, and `en-US` as the default locale. The editor process is uid 1000, so the host directory must be owned by that uid or the container cannot write its config.

```bash
cd "$HOME/PSS-PDF"
mkdir -p docker/pss/data/configs docker/pss/data/logs docker/pss/data/customFiles docker/pss/data/tessdata
cp app/core/src/main/resources/settings.yml.template docker/pss/data/configs/settings.yml
grep -nE '^  (defaultLocale|enableFeedback):|^  languages:' docker/pss/data/configs/settings.yml
sudo chown -R 1000:1000 docker/pss/data
sudo find docker/pss/data -type d -exec chmod 750 {} \;
sudo find docker/pss/data -type f -exec chmod 640 {} \;
```

The grep output must include these three lines:

```text
defaultLocale: en-US
enableFeedback: false
languages: ["en-US"]
```

`docker/pss/data/` is gitignored. It stays on this VM.

## 6. Build, start, and seed

From the repo root. The portal command names only `portal`, so the database container is not recreated when that service already exists.

```bash
cd "$HOME/PSS-PDF"
docker compose -f docker/pss/docker-compose.yml up -d --build --force-recreate
docker compose -f portal/docker-compose.yml up -d --build --force-recreate portal
```

Wait until both app containers are healthy:

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
```

Expect `pss-pdf` and `pss-pdf-portal` healthy, and `pss-pdf-portal-db` healthy. The editor port is `127.0.0.1:8090->8080`. The portal port is `127.0.0.1:3002->3000`. The database line has no host port.

Seed the admin. The container already has `ADMIN_SEED_PASSWORD` from `portal/.env`. The seed sets the display name to `BytePaper Admin` and forces a password change.

```bash
docker exec pss-pdf-portal pnpm db:seed
```

That prints `Seeded admin@pss.edu.mh`. The first password is the `ADMIN_SEED_PASSWORD` value in `portal/.env`.

Local checks before nginx:

```bash
curl -fsS -o /dev/null -w 'editor %{http_code}\n' http://127.0.0.1:8090/
curl -fsS -o /dev/null -w 'portal %{http_code}\n' http://127.0.0.1:3002/portal
```

Both should print `200`.

## 7. nginx and TLS

The site file proxies to `127.0.0.1:3002` and `127.0.0.1:8090` and sends `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto`. Its certificate paths are:

```text
/etc/ssl/certs/pdf.pss.edu.mh.crt
/etc/ssl/private/pdf.pss.edu.mh.key
```

If PSS already issued the certificate, copy those two files into place (the key stays on the VM, mode `640`, group `ssl-cert` or `root`):

```bash
sudo install -m 644 -o root -g root /path/to/pdf.pss.edu.mh.crt /etc/ssl/certs/pdf.pss.edu.mh.crt
sudo install -m 640 -o root -g ssl-cert /path/to/pdf.pss.edu.mh.key /etc/ssl/private/pdf.pss.edu.mh.key
```

If there is no certificate yet, obtain one with certbot before the SSL server block is enabled. DNS for `pdf.pss.edu.mh` must already point at this VM, and port 80 must be open.

```bash
sudo mkdir -p /var/www/html
sudo tee /etc/nginx/sites-available/pdf.pss.edu.mh.bootstrap >/dev/null <<'EOF'
server {
    listen 80;
    server_name pdf.pss.edu.mh;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 200 'ok'; add_header Content-Type text/plain; }
}
EOF
sudo ln -sfn /etc/nginx/sites-available/pdf.pss.edu.mh.bootstrap /etc/nginx/sites-enabled/pdf.pss.edu.mh.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/html -d pdf.pss.edu.mh --agree-tos -m <mailbox@pss.edu.mh> --no-eff-email
sudo ln -sfn /etc/letsencrypt/live/pdf.pss.edu.mh/fullchain.pem /etc/ssl/certs/pdf.pss.edu.mh.crt
sudo ln -sfn /etc/letsencrypt/live/pdf.pss.edu.mh/privkey.pem /etc/ssl/private/pdf.pss.edu.mh.key
```

Replace `<mailbox@pss.edu.mh>` with a real PSS mailbox before running certbot. Then install the real site, which replaces the bootstrap file:

```bash
sudo cp "$HOME/PSS-PDF/portal/deploy/nginx-pdf.pss.edu.mh.conf" /etc/nginx/sites-available/pdf.pss.edu.mh.conf
sudo ln -sfn /etc/nginx/sites-available/pdf.pss.edu.mh.conf /etc/nginx/sites-enabled/pdf.pss.edu.mh.conf
sudo rm -f /etc/nginx/sites-enabled/default /etc/nginx/sites-enabled/pdf.pss.edu.mh.bootstrap
sudo nginx -t
sudo systemctl reload nginx
```

The `map` at the top of the file is valid because `sites-enabled` is included inside nginx's `http` block.

Open `https://pdf.pss.edu.mh/portal` and sign in at `https://pdf.pss.edu.mh/portal/admin` with `admin@pss.edu.mh` and `ADMIN_SEED_PASSWORD`. Change that password when asked.

## 8. Google sign-in, then turn password login off

Sign in with a `@pss.edu.mh` Google account at `https://pdf.pss.edu.mh/portal/login` and open the editor from the dashboard. The editor URL is `https://pdf.pss.edu.mh/`. A missing or non-PSS Google account must be refused.

Then close the credentials API:

```bash
cd "$HOME/PSS-PDF/portal"
sed -i 's/^ENABLE_PASSWORD_LOGIN="true"/ENABLE_PASSWORD_LOGIN="false"/' .env
grep '^ENABLE_PASSWORD_LOGIN=' .env
cd "$HOME/PSS-PDF"
docker compose -f portal/docker-compose.yml up -d --force-recreate portal
```

`grep` must print `ENABLE_PASSWORD_LOGIN="false"`. Recreate is required. A restart does not reload `env_file` changes. Do not pass the database service on this command.

## 9. Verification

On the VM:

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
```

Only `pss-pdf`, `pss-pdf-portal`, and `pss-pdf-portal-db` are running. No published port contains `0.0.0.0`.

Password login must not create a session. This POST is the credentials callback. The answer must not contain `next-auth.session-token`:

```bash
curl -si -X POST 'http://127.0.0.1:3002/portal/api/auth/callback/credentials' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  --data 'email=admin@pss.edu.mh&password=not-the-password&json=true' \
  | grep -i -E 'HTTP/|set-cookie|session-token|error' || true
```

From another PC, only 80 and 443 answer. These three must fail to connect:

```bash
curl -sv --max-time 5 http://pdf.pss.edu.mh:8090/ ; echo exit:$?
curl -sv --max-time 5 http://pdf.pss.edu.mh:3002/portal ; echo exit:$?
curl -sv --max-time 5 http://pdf.pss.edu.mh:5432/ ; echo exit:$?
```

This must answer:

```bash
curl -sI https://pdf.pss.edu.mh/portal | head -n 15
```

## 10. Daily database backup

Dumps go to `/var/backups/bytepaper` and dumps older than 14 days are deleted. Cron runs as root so it can call Docker.

```bash
sudo install -d -m 700 -o root -g root /var/backups/bytepaper
sudo tee /usr/local/sbin/bytepaper-pg-dump >/dev/null <<'EOF'
#!/bin/sh
set -eu
umask 077
dest=/var/backups/bytepaper
mkdir -p "$dest"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
docker exec pss-pdf-portal-db pg_dump -U postgres -d pss_pdf_portal -Fc > "$dest/pss_pdf_portal-$stamp.dump"
find "$dest" -type f -name 'pss_pdf_portal-*.dump' -mtime +14 -delete
EOF
sudo chmod 700 /usr/local/sbin/bytepaper-pg-dump
echo '15 2 * * * root /usr/local/sbin/bytepaper-pg-dump' | sudo tee /etc/cron.d/bytepaper-pg-dump >/dev/null
sudo chmod 644 /etc/cron.d/bytepaper-pg-dump
sudo /usr/local/sbin/bytepaper-pg-dump
sudo ls -l /var/backups/bytepaper
```

The last command must show a new `.dump` file owned by root and not readable by others.

## 11. Update

On the VM, from a clean work tree:

```bash
cd "$HOME/PSS-PDF"
git fetch origin
git checkout feature/bytepaper-rebrand
git pull --ff-only origin feature/bytepaper-rebrand
docker compose -f docker/pss/docker-compose.yml up -d --build --force-recreate
docker compose -f portal/docker-compose.yml up -d --build --force-recreate portal
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
```

Do not recreate `pss-pdf-portal-db`. The second command names only `portal`. `docker/pss/data/configs/settings.yml` and `portal/.env` stay on disk. After a pull, check the three `settings.yml` lines in section 5 again if the template changed.

## 12. Logos

The BytePaper logo, rail icon, and favicons are in git and are copied into the images at build time. A normal rebuild is enough. Nothing under `docker/pss/data/` is a logo.

These are the files the images use:

```text
frontend/src/editor/core/assets/brand/bytepaper-logo.png
frontend/src/editor/core/assets/brand/bytepaper-icon.png
portal/public/branding/bytepaper-logo.png
portal/public/branding/bytepaper-icon.png
app/core/src/main/resources/static/bytepaper-logo.png
app/core/src/main/resources/static/bytepaper-icon.png
branding/bytepaper-logo.png
branding/bytepaper-icon.png
```

Favicons are committed under `branding/icons/`, `frontend/src/editor/core/assets/brand/modern-logo/`, `portal/public/`, and `app/core/src/main/resources/static/`.

If a newer PNG exists only on a workstation, copy it onto each of those paths in the clone, then run the rebuild in section 11. Example, from the workstation, for the full logo:

```bash
scp bytepaper-logo.png bytepaper:PSS-PDF/branding/bytepaper-logo.png
ssh bytepaper 'cd "$HOME/PSS-PDF" && for f in frontend/src/editor/core/assets/brand/bytepaper-logo.png portal/public/branding/bytepaper-logo.png app/core/src/main/resources/static/bytepaper-logo.png; do cp branding/bytepaper-logo.png "$f"; done'
```

Repeat with `bytepaper-icon.png` for the rail icon. Then rebuild both stacks.

## 13. Rollback

App rollback is the previous commit, then the same rebuild. This does not touch the database volume.

```bash
cd "$HOME/PSS-PDF"
git log -2 --oneline
git checkout <previous-commit>
docker compose -f docker/pss/docker-compose.yml up -d --build --force-recreate
docker compose -f portal/docker-compose.yml up -d --build --force-recreate portal
```

Database rollback uses the newest dump. Stop the portal first so it is not writing, restore, then start it. `--clean` drops objects that are in the dump before recreating them.

```bash
cd "$HOME/PSS-PDF"
latest=$(sudo ls -1t /var/backups/bytepaper/pss_pdf_portal-*.dump | head -n 1)
echo "$latest"
docker compose -f portal/docker-compose.yml stop portal
sudo sh -c "docker exec -i pss-pdf-portal-db pg_restore -U postgres -d pss_pdf_portal --clean --if-exists < '$latest'"
docker compose -f portal/docker-compose.yml start portal
```

`pg_restore` can print warnings for objects that `--clean` could not drop. The portal must become healthy afterward (`docker ps`). If it does not, stop and restore the previous dump the same way.
