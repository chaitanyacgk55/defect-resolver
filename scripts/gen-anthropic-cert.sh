#!/usr/bin/env bash
# Generate the self-signed TLS cert the shim presents for api.anthropic.com.
# The SAME file is the server cert (shim) and the trust anchor (app's
# NODE_EXTRA_CA_CERTS), so the app validates the intercepted connection while
# real TLS validation stays on for every other host. Cert/key stay OUT of git.
set -euo pipefail
OUT="${1:-certs}"
mkdir -p "$OUT"
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout "$OUT/tls.key" -out "$OUT/tls.crt" -days 3650 \
  -subj "/CN=api.anthropic.com" \
  -addext "subjectAltName=DNS:api.anthropic.com" \
  -addext "basicConstraints=critical,CA:TRUE"
echo "Wrote $OUT/tls.crt and $OUT/tls.key"
echo "Create the k8s secret with:"
echo "  kubectl create secret tls defect-resolver-anthropic-cert -n s4pc --cert=$OUT/tls.crt --key=$OUT/tls.key"
