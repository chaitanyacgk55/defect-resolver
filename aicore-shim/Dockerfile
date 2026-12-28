# Sidecar image: ingress token-injection + api.anthropic.com -> SAP AI Core,
# with governance-brain grounding and best-effort HDI audit logging (pure-JS `hdb`).
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:20-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json shim.mjs brain.mjs hana.mjs ./
# Runs as root in the pod only to bind :443 (the bundle's hard-coded Anthropic
# port); see k8s/deployment.yaml securityContext.
EXPOSE 8080 443
CMD ["node", "shim.mjs"]
