# App image for the S/4HANA Defect Resolver.
#
# The uploaded product is a self-contained, esbuild-bundled Node server
# (server/index.js inlines every dependency — verified it boots with no
# node_modules), plus the built browser UI (web/dist), the knowledge schema,
# skills and tools. So the image is just Node + the bundle; there is no
# `npm install` step.
FROM node:20-alpine
WORKDIR /app

# The whole product tree (the inner `defect-resolver/` folder of the upload).
COPY defect-resolver/ ./

# Writable data dir — a PVC is mounted here at runtime (RESOLVER_DATA_DIR=/data);
# create it so the image also runs standalone.
RUN mkdir -p /data && chown -R node:node /app /data

USER node
# The server binds 127.0.0.1 by default (non-SHARE mode); it is reached only by
# the in-pod shim sidecar over loopback. The shim terminates the browser-facing
# ingress and the api.anthropic.com -> SAP AI Core egress.
ENV PORT=8787 \
    HOST=127.0.0.1 \
    RESOLVER_DATA_DIR=/data \
    NODE_ENV=production
EXPOSE 8787
CMD ["node", "server/index.js"]
