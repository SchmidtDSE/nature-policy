#!/usr/bin/env bash
# Generate k8s/content-configmap.yaml from the files in app/.
# Run from the repository root after any change to app/:
#   bash scripts/generate-configmap.sh
#   kubectl apply -f k8s/content-configmap.yaml
#   kubectl rollout restart deployment/nature-policy -n schmidtdse
# The repository is private, so the pod gets the app from this ConfigMap rather
# than by cloning. ConfigMap keys cannot hold "/", so app/sql/x.sql becomes the
# key sql--x.sql, and the copy-content init container restores the path.
set -euo pipefail
cd "$(dirname "$0")/.."

args=()
while IFS= read -r f; do
  rel=${f#app/}
  args+=(--from-file="${rel//\//--}=$f")
done < <(find app -type f ! -name README.md | sort)

{
  echo "# DO NOT EDIT. Generated from app/ by scripts/generate-configmap.sh."
  kubectl create configmap nature-policy-content -n schmidtdse "${args[@]}" --dry-run=client -o yaml
} > k8s/content-configmap.yaml
echo "Generated k8s/content-configmap.yaml"
