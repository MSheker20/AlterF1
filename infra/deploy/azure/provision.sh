#!/usr/bin/env bash
# Creates the Azure resources for AlterF1 with the Azure CLI (PLAN.md §6, Dilim 9), sized for the
# Azure for Students free services: one B1s Linux VM and one Burstable B1ms PostgreSQL
# Flexible Server (both 750 hours a month free for 12 months), plus a public IP.
#
#   az login
#   bash infra/deploy/azure/provision.sh --location germanywestcentral --ssh-key ~/.ssh/id_ed25519.pub
#
# Azure for Students subscriptions only allow some regions. If creation fails with
# "RequestDisallowedByAzure" or a policy error, run again with another --location
# (for example swedencentral, polandcentral, italynorth or northeurope).
#
# Not run by CI. Prints the values setup-server.sh needs at the end; the database admin password
# is written to a local file (mode 600) instead of the terminal.
set -euo pipefail

location=""
ssh_key=""
group="alterf1-rg"
vm="alterf1-vm"
admin_user="azureuser"
db_user="alterf1"
db_version="17"
db_server=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --location) location="$2"; shift 2 ;;
    --ssh-key) ssh_key="$2"; shift 2 ;;
    --group) group="$2"; shift 2 ;;
    --db-server) db_server="$2"; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 1 ;;
  esac
done

[[ -n "$location" ]] || { echo "--location is required (e.g. germanywestcentral)" >&2; exit 1; }
[[ -f "$ssh_key" ]] || { echo "--ssh-key must be a public key file (e.g. ~/.ssh/id_ed25519.pub)" >&2; exit 1; }
command -v az >/dev/null || { echo "Azure CLI (az) is not installed" >&2; exit 1; }
az account show >/dev/null || { echo "run 'az login' first" >&2; exit 1; }

# Server names are global DNS names, so add a short random suffix.
db_server="${db_server:-alterf1-db-$(openssl rand -hex 3)}"
password_file="$(pwd)/alterf1-db-admin-password.txt"
umask 077
openssl rand -base64 30 | tr -d '/+=' | cut -c1-32 > "$password_file"
db_password="$(cat "$password_file")"

log() { printf '\n[azure] %s\n' "$*"; }

log "resource group $group in $location"
az group create --name "$group" --location "$location" --output none

log "VM $vm (Standard_B1s, Ubuntu 24.04, 64 GB Premium SSD = the free P6 disk)"
az vm create \
  --resource-group "$group" \
  --name "$vm" \
  --image Ubuntu2404 \
  --size Standard_B1s \
  --admin-username "$admin_user" \
  --ssh-key-values "$ssh_key" \
  --public-ip-sku Standard \
  --os-disk-size-gb 64 \
  --storage-sku Premium_LRS \
  --output none
az vm open-port --resource-group "$group" --name "$vm" --port 80,443 --priority 900 --output none
vm_ip="$(az vm show --show-details --resource-group "$group" --name "$vm" --query publicIps --output tsv)"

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

log "done"
cat <<EOF
VM public IP:     ${vm_ip}
SSH:              ssh ${admin_user}@${vm_ip}
Database host:    ${db_host}
Database admin:   ${db_user}
Admin password:   in ${password_file} (copy it to the VM, then delete it here)

Next, from your machine:
  scp infra/deploy/setup-server.sh ${password_file} ${admin_user}@${vm_ip}:
  ssh ${admin_user}@${vm_ip} sudo bash setup-server.sh --domain <your-subdomain> \\
      --deploy-key "\$(cat <deploy-key>.pub)" \\
      --db-host ${db_host} --db-user ${db_user} --db-password-file alterf1-db-admin-password.txt
EOF
