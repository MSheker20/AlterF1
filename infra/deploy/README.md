# Deploying AlterF1

The production stack is `infra/docker-compose.prod.yml`. It runs four services:

- **web**: Caddy serving the built frontend, with automatic HTTPS. It proxies `/api` and `/og` to the backend and sends link-preview bots to the backend's `/og/page/...`.
- **backend**: the Spring Boot API.
- **f1db-loader**: a one-shot job that loads the pinned F1DB release.
- **postgres**: optional, see below.

The `Deploy` GitHub Actions workflow builds the images and pushes them to GHCR. It then copies the stack files to the server over SSH and restarts the stack. This happens after CI passes on `main`, or when you start it from the Actions tab.

The database runs either in a PostgreSQL container on the same machine (`COMPOSE_PROFILES=localdb`, the default) or on managed PostgreSQL (`setup-server.sh --db-host …`).

## Sizing

The whole stack fits on a 1 GB machine. In a local load test with 1 GB-VM container limits (backend 480 MB, PostgreSQL 200 MB, Caddy 64 MB), 1,826 requests ran with 4–8 parallel clients and there were no restarts or out-of-memory kills. The requests covered every season under every system (standings, compare, progression), the 60 drivers with the most starts, 8 circuits, and uncached scenario requests. The peaks were backend 316 MB, PostgreSQL 99 MB and Caddy 20 MB; `setup-server.sh` also adds 2 GB of swap. It writes these limits into `.env` itself, based on the machine's RAM.

A typical API request sends 2–8 SQL queries. Keep the database in the same region as the backend: a database one region away adds that many network round trips to every request.

## This deployment

| | |
| --- | --- |
| Address | `alterf1.msheker.dev` |
| DNS | Cloudflare (the `msheker.dev` zone). Add the `A` record as **DNS only** (grey cloud), so Caddy can get its Let's Encrypt certificate directly. |
| Host | [İlkbyte](https://www.ilkbyte.com/kiralik-sunucu-paketlerimiz/cloud-sunucu) Cloud I: 2 vCPU, 2 GB RAM, 20 GB SSD, 1000 GB traffic a month, 4.49 USD a month (or 0.0062 USD an hour), in the Netinternet data centre in Denizli, Türkiye. One public IPv4 and one IPv6 address come with every server. |
| System | Ubuntu 24.04 LTS (İlkbyte also offers 22.04 and 26.04; the scripts are written for 24.04) |
| Database | On the server (`COMPOSE_PROFILES=localdb`); `setup-server.sh` picks the 2 GB memory limits |

### Azure for Students (evaluated, not used)

The subscription's policy allows `germanywestcentral`, `italynorth`, `francecentral`, `swedencentral` and `polandcentral`. The small B-series sizes, however, are open to this subscription only in `swedencentral`; elsewhere they are `NotAvailableForSubscription` (checked 2026-11-29). A `Standard_B2ats_v2` (2 vCPU, 1 GB) in `swedencentral` with the database on the VM would work. The stack was load-tested within that budget, and `azure/provision.sh` creates exactly that.

Monthly pay-as-you-go prices in `swedencentral` (Azure retail price API, 2026-11-29), all paid from the student credit:

| Item | USD/month | Note |
| --- | --- | --- |
| `Standard_B2ats_v2` (2 vCPU, 1 GB) | 7.10 | In Azure's 12-month free VM allowance (750 h/month) |
| `Standard_B2pls_v2` (2 vCPU, 4 GB, Arm) | 25.11 | Needs arm64 images |
| `Standard_B2als_v2` (2 vCPU, 4 GB) | 28.40 | |
| Static public IPv4 | 3.65 | |
| 32 GB Standard SSD | ~2.40 | |
| Managed PostgreSQL `B1ms` | ~13–15 | Only if the free hours are already used, as by CovertGift's server |

## 1. Create the server

### Option A: any VPS

Create an Ubuntu 24.04 server with your SSH key and note its public IP. If the provider only gave you a root password, add your key first:

```bash
ssh-copy-id root@<server-ip>
```

`setup-server.sh` turns password login off only when the account running it has a key. Otherwise it leaves passwords on and prints a warning.

### Option B: Azure for Students

1. Activate [Azure for Students](https://azure.microsoft.com/free/students/) with your school account. It needs no credit card.
2. Install the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) and run `az login`.
3. Run:

   ```bash
   bash infra/deploy/azure/provision.sh --ssh-key ~/.ssh/id_ed25519.pub
   ```

   It creates a resource group and a `Standard_B2ats_v2` Ubuntu 24.04 VM in `swedencentral`, with a 32 GB Standard SSD, a static IP, and ports 80 and 443 open. Options:
   - `--size Standard_B2als_v2` gives 4 GB of RAM.
   - `--managed-db` also creates a `B1ms` PostgreSQL 17 server that only the VM can reach, over TLS. Its admin password goes to the git-ignored file `alterf1-db-admin-password.txt`.
   - `--location` picks another region.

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

With `--managed-db`, delete the password file afterwards, both on the server and locally.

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
   | `SITE_URL` | `https://alterf1.example.dev`, used for the smoke check after each deploy (and its host name for the check that runs on the server) |

## 5. Deploy

Run Actions → Deploy → Run workflow, or merge anything to `main`. On the first run, the loader downloads F1DB and loads it into the database, which takes about a minute. The workflow's smoke check then runs on the server over SSH and calls `/api/v1/health` and the home page through Caddy (`curl --resolve` to 127.0.0.1, so TLS and routing are exercised). A last step checks reachability from the GitHub runner; if that fails it only adds a warning, because it points to a network or DNS problem and not to a bad release.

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

## Sharing the server with other sites

The İlkbyte server also runs [Sorla](https://github.com/MSheker20/Sorla) (`sorla.msheker.dev`). Only one program can own ports 80 and 443, so a shared **edge Caddy** takes them over and gets the certificates for both sites. AlterF1's own Caddy keeps its headers, link-preview routing and static files, but serves plain HTTP on a loopback port behind the edge:

```
internet ──80/443──> edge Caddy (/opt/edge, host network)
                       ├─ alterf1.msheker.dev ──> 127.0.0.1:8088 ──> AlterF1 web (Caddy, :80)
                       └─ sorla.msheker.dev   ──> 127.0.0.1:8081 ──> Sorla web (nginx)
```

The edge files live in the Sorla repository (`ops/edge/`: `Caddyfile`, `docker-compose.yml`, `cutover.sh`), because Sorla's `ops/setup-server.sh` installs them in `/opt/edge`. In AlterF1, edge mode is three keys in `/opt/alterf1/.env`; `cutover.sh` sets them after saving a copy of the file (`.env.pre-edge-<time>`):

| Key | Standalone | Behind the edge |
| --- | --- | --- |
| `ALTERF1_SITE_ADDRESS` | `alterf1.msheker.dev` | `:80` |
| `WEB_HTTP_PORT` | `80` | `127.0.0.1:8088` |
| `WEB_HTTPS_PORT` | `443` | `127.0.0.1:8443` (unused, loopback only) |

The workflow and `deploy.sh` need no changes: they copy `docker-compose.prod.yml` but keep `.env`, and the smoke check still calls `https://alterf1.msheker.dev` on the server, now through the edge. The Caddyfile trusts `X-Forwarded-*` only from private addresses (`trusted_proxies static private_ranges`), so behind the edge the backend still sees the visitor's IP and `https` (link previews keep their `https://` URLs). When it runs standalone, every client address is public and these headers are ignored.

To go back to standalone: `/opt/edge/cutover.sh --rollback` restores the saved `.env`, stops the edge and gives 80/443 back to AlterF1.

Memory with both stacks on the 2 GB machine: the AlterF1 limits from `setup-server.sh`, plus Sorla (PostgreSQL 320 MB, API 256 MB, nginx 64 MB) and the edge Caddy (96 MB). Tuning (one shared PostgreSQL, a smaller JVM heap) is a later step.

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
