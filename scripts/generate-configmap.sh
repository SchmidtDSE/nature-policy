#!/usr/bin/env bash
# Generate k8s/content-configmap.yaml from the files in landing/ and app/.
# Run from the repository root after any change to either:
#   bash scripts/generate-configmap.sh
#   kubectl apply -f k8s/content-configmap.yaml
#   kubectl rollout restart deployment/nature-policy -n schmidtdse
# The site serves landing/ at its root and app/ at /screen/. The repository is
# private, so the pod gets the files from this ConfigMap rather than by cloning.
# ConfigMap keys cannot hold "/", so app/sql/x.sql becomes the key
# screen--sql--x.sql, and the copy-content init container restores the path.
# READMEs, dotfiles and landing/render/ (the film's render job) are not served.
set -euo pipefail
cd "$(dirname "$0")/.."

args=()
add() {  # add <source folder> <path prefix on the site>
  local src=$1 prefix=$2 f rel
  while IFS= read -r f; do
    rel=$prefix${f#"$src"/}
    args+=(--from-file="${rel//\//--}=$f")
  done < <(find "$src" -type f ! -name README.md ! -name ".*" ! -path "*/render/*" | sort)
}
add landing ""
add app "screen/"

{
  echo "# DO NOT EDIT. Generated from landing/ and app/ by scripts/generate-configmap.sh."
  kubectl create configmap nature-policy-content -n schmidtdse "${args[@]}" --dry-run=client -o yaml
} > k8s/content-configmap.yaml
echo "Generated k8s/content-configmap.yaml"
