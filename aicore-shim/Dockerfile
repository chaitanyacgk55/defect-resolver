# Sidecar image: ingress token-injection + api.anthropic.com -> SAP AI Core.
# Node built-ins only, no npm install.
FROM node:20-alpine
WORKDIR /app
COPY shim.mjs brain.mjs ./
# Runs as root in the pod only to bind :443 (the bundle's hard-coded Anthropic
# port); see k8s/deployment.yaml securityContext.
EXPOSE 8080 443
CMD ["node", "shim.mjs"]
