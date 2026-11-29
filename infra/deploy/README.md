# Deploying AlterF1

The production stack is `infra/docker-compose.prod.yml`. It runs four services:

- **web**: Caddy serving the built frontend, with automatic HTTPS. It proxies `/api` and `/og` to the backend and sends link-preview bots to the backend's `/og/page/...`.
- **backend**: the Spring Boot API.
- **f1db-loader**: a one-shot job that loads the pinned F1DB release.
- **postgres**: optional, see below.

The `Deploy` GitHub Actions workflow builds the images and pushes them to GHCR. It then copies the stack files to the server over SSH and restarts the stack. This happens after CI passes on `main`, or when you start it from the Actions tab.

There are two ways to run the database:

| | Any VPS (İlkbyte, Hetzner, …) | Azure for Students |
| --- | --- | --- |
| Machine | 2 GB RAM or more | `Standard_B1s` VM (1 GB, free for 12 months) |
| Database | PostgreSQL container on the same machine (`COMPOSE_PROFILES=localdb`) | Azure Database for PostgreSQL Flexible Server, `B1ms` (free for 12 months) |
| Setup | `setup-server.sh` | `azure/provision.sh`, then `setup-server.sh --db-host …` |

Measured locally: the database is 77 MB, and the backend stays around 300 MB with a 640 MB limit.

## 1. Create the server

### Option A: any VPS

Create an Ubuntu 24.04 server with your SSH key and note its public IP.

### Option B: Azure for Students

1. Activate [Azure for Students](https://azure.microsoft.com/free/students/) with your school account. It needs no credit card.
2. Install the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) and run `az login`.
3. Run:

   ```bash
   bash infra/deploy/azure/provision.sh --location germanywestcentral --ssh-key ~/.ssh/id_ed25519.pub
   ```

   It creates:
   - a resource group,
   - a `Standard_B1s` Ubuntu 24.04 VM with ports 80 and 443 open,
   - a `B1ms` PostgreSQL 17 server that only the VM's address can reach, over TLS.

   The database admin password is saved to `alterf1-db-admin-password.txt` in the current directory, never printed. The file is git-ignored.

   Student subscriptions only allow some regions. If the script stops with a policy error, run it again with another `--location`, for example `swedencentral`, `polandcentral` or `northeurope`.

Keep to the free sizes: `Standard_B1s`, a 64 GB disk, and `Standard_B1ms` with 32 GB. Check the free services page of your subscription, because the offer can change.

## 2. Create the deploy key

GitHub Actions logs in to the server as the `deploy` user with a key used only for this:

```bash
ssh-keygen -t ed25519 -N "" -C "alterf1-deploy" -f alterf1-deploy
```

The private key `alterf1-deploy` goes into a GitHub secret (step 4) and is then deleted locally. The public key `alterf1-deploy.pub` goes to the server in step 3.

## 3. Prepare the server

Copy the setup script to the server and run it once. On Azure the user is `azureuser`; on a VPS it is usually `root` or the user you created.

```bash
scp infra/deploy/setup-server.sh <user>@<server-ip>:
```

Any VPS (database on the machine):

```bash
ssh <user>@<server-ip> sudo bash setup-server.sh --domain alterf1.example.dev --deploy-key "$(cat alterf1-deploy.pub)"
```

Azure (managed database). Copy the password file first:

```bash
scp alterf1-db-admin-password.txt azureuser@<server-ip>:
```

```bash
ssh azureuser@<server-ip> sudo bash setup-server.sh --domain alterf1.example.dev --deploy-key "$(cat alterf1-deploy.pub)" --db-host <server>.postgres.database.azure.com --db-user alterf1 --db-password-file alterf1-db-admin-password.txt
```

Then delete the password file, both on the server and locally.

The script does the following:

- installs Docker, automatic security updates and fail2ban,
- adds swap and sets up the firewall (SSH, 80, 443),
- turns off SSH passwords,
- creates the `deploy` user and `/opt/alterf1`,
- writes `/opt/alterf1/.env` with generated passwords (keys explained in `env.example`).

Running it again keeps the existing `.env`.

## 4. DNS and GitHub settings

1. **DNS.** At your domain's DNS provider, add an `A` record for the subdomain (for example `alterf1`) pointing to the server's public IP. Caddy gets the HTTPS certificate on the first request after the record resolves.
2. **Secrets.** Add these under GitHub → Settings → Secrets and variables → Actions → Secrets:

   | Secret | Value |
   | --- | --- |
   | `DEPLOY_HOST` | The server's IP or host name |
   | `DEPLOY_SSH_KEY` | The contents of the private key `alterf1-deploy` |
   | `DEPLOY_KNOWN_HOSTS` | The output of `ssh-keyscan -t ed25519 <server-ip>` |

   `DEPLOY_KNOWN_HOSTS` pins the server's host key, so the workflow never trusts an unknown host. To be sure you are not pinning an attacker's key, compare the output with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` run on the server.
3. **Variables.** Add these on the Variables tab:

   | Variable | Value |
   | --- | --- |
   | `DEPLOY_ENABLED` | `true` |
   | `SITE_URL` | `https://alterf1.example.dev`, used for the smoke check after each deploy |

## 5. Deploy

Run Actions → Deploy → Run workflow, or merge anything to `main`. On the first run, the loader downloads F1DB and loads it into the database, which takes about a minute. The workflow's smoke check then calls `/api/v1/health` and the home page.

From then on:

- Every merge to `main` deploys after CI passes, including the weekly F1DB update PR. Its new pin loads on the next start.
- To roll back, start the workflow from an older commit (Run workflow → choose the commit's branch or tag), or run this on the server:

  ```bash
  /opt/alterf1/deploy.sh <older-sha>
  ```

  It works for any image tag still in GHCR.
- Logs:

  ```bash
  cd /opt/alterf1 && docker compose -f docker-compose.prod.yml logs -f backend
  ```

## Try it locally

Build the images:

```bash
docker build -t alterf1-backend:local backend
```

```bash
docker build -t alterf1-web:local -f frontend/Dockerfile.prod frontend
```

Then use a scratch directory set up like `/opt/alterf1`:

1. Copy `docker-compose.prod.yml` into it, and `f1db/f1db.env` and `f1db/load.sh` into its `f1db/` folder.
2. Write a `.env` that sets:
   - `COMPOSE_PROFILES=localdb`
   - the passwords
   - `ALTERF1_SITE_ADDRESS=:80`
   - `ALTERF1_PUBLIC_ORIGIN=http://localhost:8088`
   - `BACKEND_IMAGE=alterf1-backend`, `WEB_IMAGE=alterf1-web`, `IMAGE_TAG=local`
   - `WEB_HTTP_PORT=8088`, `WEB_HTTPS_PORT=8443`
3. Start it under its own project name, so it does not touch the development stack:

   ```bash
   docker compose -p alterf1-prodtest -f docker-compose.prod.yml up -d --wait
   ```

The site is then on http://localhost:8088. To try a link preview:

```bash
curl -A Twitterbot "http://localhost:8088/season/1988?system=1991"
```
