#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 server for AlterF1 (PLAN.md §6, Dilim 9).
# Works on any VPS (İlkbyte, Hetzner, …) and on an Azure VM. Run as root (or with sudo):
#
#   sudo bash setup-server.sh --domain alterf1.example.dev --deploy-key "ssh-ed25519 AAAA… deploy"
#   sudo bash setup-server.sh --domain … --deploy-key "…" \
#        --db-host myserver.postgres.database.azure.com --db-user alterf1 --db-password-file /root/pg.txt
#
# Without --db-host the database runs on this machine (compose profile "localdb").
# It installs Docker, a firewall, automatic security updates and swap, creates the "deploy"
# user that GitHub Actions logs in as, and writes /opt/alterf1/.env with generated passwords.
# Safe to run again: it keeps an existing .env.
set -euo pipefail

domain=""
deploy_key=""
db_host=""
db_user="alterf1"
db_password_file=""
swap_size="2G"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) domain="$2"; shift 2 ;;
    --deploy-key) deploy_key="$2"; shift 2 ;;
    --db-host) db_host="$2"; shift 2 ;;
    --db-user) db_user="$2"; shift 2 ;;
    --db-password-file) db_password_file="$2"; shift 2 ;;
    --swap) swap_size="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[[ $EUID -eq 0 ]] || { echo "run as root (sudo)" >&2; exit 1; }
[[ -n "$domain" ]] || { echo "--domain is required" >&2; exit 1; }
[[ "$domain" =~ ^[a-z0-9.-]+$ ]] || { echo "--domain must be a plain host name" >&2; exit 1; }
[[ -n "$deploy_key" ]] || { echo "--deploy-key (public SSH key for GitHub Actions) is required" >&2; exit 1; }
if [[ -n "$db_host" && -z "$db_password_file" ]]; then
  echo "--db-password-file is required with --db-host (keeps the password off the command line)" >&2
  exit 1
fi

log() { printf '\n[setup] %s\n' "$*"; }
export DEBIAN_FRONTEND=noninteractive

log "packages and automatic security updates"
apt-get update -q
apt-get install -yq ca-certificates curl ufw unattended-upgrades fail2ban
dpkg-reconfigure -f noninteractive unattended-upgrades

log "Docker Engine (official apt repository)"
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  # shellcheck source=/dev/null
  . /etc/os-release
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -q
  apt-get install -yq docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
systemctl enable --now docker

log "swap (${swap_size}) for small machines, unless the image already has some"
if [[ -z "$(swapon --show --noheadings)" ]]; then
  fallocate -l "$swap_size" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

log "firewall: SSH, HTTP, HTTPS (and HTTP/3) only"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

log "SSH: keys only"
# Some providers hand over a server with a root password only. Turning passwords off then would
# lock the owner out, so do it only when the account running this script can log in with a key.
admin_home="$(getent passwd "${SUDO_USER:-root}" | cut -d: -f6)"
if [[ -s "${admin_home}/.ssh/authorized_keys" ]] && grep -qE '^(ssh-|ecdsa-|sk-)' "${admin_home}/.ssh/authorized_keys"; then
  # sshd keeps the first value it reads and reads these files in name order, so this must sort
  # before provider files such as 50-cloud-init.conf (which turns passwords on).
  rm -f /etc/ssh/sshd_config.d/60-alterf1.conf
  cat > /etc/ssh/sshd_config.d/01-alterf1.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
  systemctl reload ssh
else
  echo "WARNING: ${SUDO_USER:-root} has no SSH key in ${admin_home}/.ssh/authorized_keys;" >&2
  echo "         password login stays ON. Add your key (ssh-copy-id) and run this script again." >&2
fi

log "deploy user for GitHub Actions"
if ! id deploy >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash deploy
fi
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys
grep -qxF "$deploy_key" /home/deploy/.ssh/authorized_keys || echo "$deploy_key" >> /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

log "/opt/alterf1 and .env"
install -d -m 750 -o deploy -g deploy /opt/alterf1 /opt/alterf1/f1db
env_file=/opt/alterf1/.env
if [[ -f "$env_file" ]]; then
  echo "keeping existing $env_file"
else
  ro_password="$(openssl rand -hex 24)"
  if [[ -n "$db_host" ]]; then
    db_password="$(tr -d '\r\n' < "$db_password_file")"
    profiles=""
    sslmode="require"
  else
    db_password="$(openssl rand -hex 24)"
    db_host="postgres"
    profiles="localdb"
    sslmode="disable"
  fi
  # Memory limits by machine size. The 1 GB budget was load-tested (PLAN.md §6, Dilim 9).
  mem_kb="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)"
  if (( mem_kb < 1600000 )); then
    if [[ -n "$profiles" ]]; then
      mem_lines=$'BACKEND_MEM_LIMIT=480m\nPG_MEM_LIMIT=200m\nWEB_MEM_LIMIT=64m'
    else
      mem_lines=$'BACKEND_MEM_LIMIT=640m\nWEB_MEM_LIMIT=64m'
    fi
  elif (( mem_kb < 3200000 )); then
    mem_lines=$'BACKEND_MEM_LIMIT=900m\nPG_MEM_LIMIT=384m\nPG_SHARED_BUFFERS=96MB\nPG_EFFECTIVE_CACHE_SIZE=512MB'
  else
    mem_lines=$'BACKEND_MEM_LIMIT=1200m\nPG_MEM_LIMIT=768m\nPG_SHARED_BUFFERS=256MB\nPG_EFFECTIVE_CACHE_SIZE=1GB'
  fi
  umask 077
  cat > "$env_file" <<EOF
# Written by setup-server.sh. Never commit this file.
COMPOSE_PROFILES=${profiles}
DB_HOST=${db_host}
DB_SSLMODE=${sslmode}
POSTGRES_DB=alterf1
POSTGRES_USER=${db_user}
POSTGRES_PASSWORD=${db_password}
ALTERF1_RO_PASSWORD=${ro_password}
ALTERF1_SITE_ADDRESS=${domain}
ALTERF1_PUBLIC_ORIGIN=https://${domain}
${mem_lines}
IMAGE_TAG=
EOF
  chown deploy:deploy "$env_file"
  chmod 600 "$env_file"
fi

log "done"
cat <<EOF
Next:
  1. Point an A record for ${domain} at this server's public IP.
  2. Add the GitHub secrets and variable listed in infra/deploy/README.md.
  3. Run the Deploy workflow (Actions → Deploy → Run workflow), or merge to main.
EOF
