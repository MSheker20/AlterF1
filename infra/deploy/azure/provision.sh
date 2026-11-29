#!/usr/bin/env bash
# Creates the Azure resources for AlterF1 with the Azure CLI (PLAN.md §6, Dilim 9).
#
#   az login
#   bash infra/deploy/azure/provision.sh --ssh-key ~/.ssh/id_ed25519.pub
#   bash infra/deploy/azure/provision.sh --ssh-key … --size Standard_B2als_v2   # 4 GB instead of 1 GB
#   bash infra/deploy/azure/provision.sh --ssh-key … --managed-db               # PostgreSQL outside the VM
#
# Defaults (checked on this subscription, 2026-11-29):
# - Region swedencentral. The Azure for Students policy allows germanywestcentral, italynorth,
#   francecentral, swedencentral and polandcentral, but the small B-series sizes are open to this
#   subscription only in swedencentral ("NotAvailableForSubscription" elsewhere).
# - Size Standard_B2ats_v2: 2 vCPU, 1 GB, about 7 USD/month pay-as-you-go, and one of the sizes in
#   Azure's 12-month free VM allowance. The whole stack, database included, was load-tested within
#   1 GB of container limits (backend 480 MB, PostgreSQL 200 MB, Caddy 64 MB) plus 2 GB swap.
# - 32 GB Standard SSD OS disk (about 2.4 USD/month) and a static public IPv4 (about 3.65 USD/month).
# - Database on the VM (compose profile "localdb"). --managed-db adds a Burstable B1ms PostgreSQL
#   Flexible Server instead; note that another B1ms server on the subscription (CovertGift) already
#   uses the free monthly hours, so a second one is billed (roughly 13–15 USD/month).
#
# Not run by CI. Prints the next commands at the end. With --managed-db the database admin password
# is written to a local file (mode 600), never printed.
set -euo pipefail

location="swedencentral"
size="Standard_B2ats_v2"
disk_gb="32"
disk_sku="StandardSSD_LRS"
ssh_key=""
group="alterf1-rg"
vm="alterf1-vm"
admin_user="azureuser"
managed_db="false"
db_user="alterf1"
db_version="17"
db_server=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --location) location="$2"; shift 2 ;;
    --size) size="$2"; shift 2 ;;
    --disk-gb) disk_gb="$2"; shift 2 ;;
    --ssh-key) ssh_key="$2"; shift 2 ;;
    --group) group="$2"; shift 2 ;;
    --managed-db) managed_db="true"; shift ;;
    --db-server) db_server="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[[ -f "$ssh_key" ]] || { echo "--ssh-key must be a public key file (e.g. ~/.ssh/id_ed25519.pub)" >&2; exit 1; }
command -v az >/dev/null || { echo "Azure CLI (az) is not installed" >&2; exit 1; }
az account show >/dev/null || { echo "run 'az login' first" >&2; exit 1; }

log() { printf '\n[azure] %s\n' "$*"; }

log "resource group $group in $location"
az group create --name "$group" --location "$location" --output none

log "VM $vm ($size, Ubuntu 24.04, ${disk_gb} GB $disk_sku)"
az vm create \
  --resource-group "$group" \
  --name "$vm" \
  --image Ubuntu2404 \
  --size "$size" \
  --admin-username "$admin_user" \
  --ssh-key-values "$ssh_key" \
  --public-ip-sku Standard \
  --os-disk-size-gb "$disk_gb" \
  --storage-sku "$disk_sku" \
  --output none
az vm open-port --resource-group "$group" --name "$vm" --port 80,443 --priority 900 --output none
vm_ip="$(az vm show --show-details --resource-group "$group" --name "$vm" --query publicIps --output tsv)"

setup_db_args=""
if [[ "$managed_db" == "true" ]]; then
  # Server names are global DNS names, so add a short random suffix.
  db_server="${db_server:-alterf1-db-$(openssl rand -hex 3)}"
  password_file="$(pwd)/alterf1-db-admin-password.txt"
  umask 077
  openssl rand -base64 30 | tr -d '/+=' | cut -c1-32 > "$password_file"
  db_password="$(cat "$password_file")"

  log "PostgreSQL Flexible Server $db_server (Burstable B1ms, 32 GB, PostgreSQL $db_version)"
  # Public access limited to the VM's address; connections must use TLS (the server default).
  az postgres flexible-server create \
    --resource-group "$group" \
    --name "$db_server" \
    --location "$location" \
    --tier Burstable \
    --sku-name Standard_B1ms \
    --storage-size 32 \
    --version "$db_version" \
    --admin-user "$db_user" \
    --admin-password "$db_password" \
    --database-name alterf1 \
    --public-access "$vm_ip" \
    --high-availability Disabled \
    --backup-retention 7 \
    --yes \
    --output none
  db_host="$(az postgres flexible-server show --resource-group "$group" --name "$db_server" --query fullyQualifiedDomainName --output tsv)"
  setup_db_args=" --db-host ${db_host} --db-user ${db_user} --db-password-file alterf1-db-admin-password.txt"
  echo "Database host: ${db_host}; admin ${db_user}; password in ${password_file} (copy it to the VM, then delete it)"
fi

log "done"
cat <<EOF
VM public IP:  ${vm_ip}
SSH:           ssh ${admin_user}@${vm_ip}

Next, from your machine (see infra/deploy/README.md):
  scp infra/deploy/setup-server.sh ${admin_user}@${vm_ip}:
  ssh ${admin_user}@${vm_ip} sudo bash setup-server.sh --domain <your-subdomain> --deploy-key "\$(cat alterf1-deploy.pub)"${setup_db_args}
EOF
