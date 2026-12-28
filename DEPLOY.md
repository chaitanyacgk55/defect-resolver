# Deploy the S/4HANA Defect Resolver to BTP Kyma + Work Zone

Mirrors the **SAP Code Reviewer** pattern (in-cluster Kaniko builds → Kyma
internal registry, a standalone `@sap/approuter` doing XSUAA login in front,
exposed via APIRule v2), adapted for this product, which ships as a **prebuilt,
unmodifiable Node bundle**.

## Why a sidecar (the one real difference)

The product is an MCP server + browser UI. We do **not** change the bundle. The
`aicore-shim` sidecar does two things the bundle can't be configured to do:

| Problem (bundle limitation) | What the shim does |
|---|---|
| Bundle refuses every request without a `RESOLVER_TOKEN`; the browser app would need a second sign-in / a pasted token | **Ingress** `:8080` — the approuter (post-XSUAA) forwards here; the shim injects `Authorization: Bearer <RESOLVER_TOKEN>` → the app is transparent behind the tile |
| Bundle hard-codes `https://api.anthropic.com/v1/messages`; no AI Core, no base-URL override | **Egress** `:443` — a pod `hostAliases` sends `api.anthropic.com` → the shim, which translates to a SAP AI Core `/invoke` (deployment `deccb24b09f3721c`, group `growactivaite`) and re-streams the answer as SSE. Model traffic never leaves AI Core. |

```
Work Zone tile → https://defect-resolver.a0967b4.kyma.ondemand.com
  → Kyma Istio Gateway (APIRule v2, noAuth, 900s)
  → defect-resolver-approuter  (XSUAA login + Resolver scope)   :5000
  → shim ingress (injects RESOLVER_TOKEN)                        :8080
  → defect-resolver server (the bundle, loopback)               :8787
       server → fetch https://api.anthropic.com  (hostAliases → 127.0.0.1)
         → shim egress (TLS term)                                :443
           → SAP AI Core /invoke  deccb24b09f3721c / growactivaite
```

## Resolved values

| Item | Value |
|---|---|
| Namespace | `s4pc` |
| App URL | `https://defect-resolver.a0967b4.kyma.ondemand.com` |
| Scope / role collection | `defect-resolver!*.Resolver` / **`Z_defect_resolver`** |
| AI Core deployment / group | `deccb24b09f3721c` / `growactivaite` (claude-opus-4-8) |
| Shared HDI (audit, phase 2) | `growActive-tools-hdi` (binding secret already in `s4pc`) |
| Images | `localhost:32137/defect-resolver{,-approuter,-shim}:v1` |
| GitHub (Kaniko context, public) | `github.com/chaitanyacgk55/defect-resolver` branch `main` |

## Steps

```bash
# 0. One-time: the TLS cert the shim presents for api.anthropic.com (OUT of git)
bash scripts/gen-anthropic-cert.sh
kubectl create secret tls defect-resolver-anthropic-cert -n s4pc \
  --cert=certs/tls.crt --key=certs/tls.key

# 1. Build the three images in-cluster (Kaniko pulls the PUBLIC repo)
kubectl apply -f k8s/build/kaniko-app.yaml
kubectl apply -f k8s/build/kaniko-approuter.yaml
kubectl apply -f k8s/build/kaniko-shim.yaml
kubectl -n s4pc wait --for=condition=complete job/kaniko-build-app       --timeout=15m
kubectl -n s4pc wait --for=condition=complete job/kaniko-build-approuter --timeout=15m
kubectl -n s4pc wait --for=condition=complete job/kaniko-build-shim      --timeout=15m

# 2. Deploy the whole stack (generates defect-resolver-secrets from .env)
kubectl apply -k .

# 3. Watch it come up
kubectl get pods -n s4pc -l app=defect-resolver -w            # server + shim -> 2/2
kubectl get pods -n s4pc -l app=defect-resolver-approuter -w  # -> 1/1
kubectl get apirule defect-resolver -n s4pc -o jsonpath='{.status.state}'   # Ready
```

### Verify AI Core wiring from inside the pod

```bash
kubectl exec -n s4pc deploy/defect-resolver -c shim -- node -e \
 "fetch('http://127.0.0.1:8080/health',{headers:{}}).then(r=>r.json()).then(j=>console.log(j.modelVia,j.status))"
# expect: anthropic-api ok   (anthropic-api == via the shim == AI Core)
```

## 4. Assign the role collection

BTP Cockpit → Security → Users → pick the user → Role Collections → assign
**`Z_defect_resolver`**. Open the app in a fresh/incognito window so a new token
carries the `Resolver` scope. (Without it: 403 after a successful login.)

## 5. Work Zone tile

External-URL tile (the app is URL-hosted, not an HTML5 app), same chain as the
Code Reviewer: App → Group → Page(section) → Space → Role(Everyone) → Site
(publish). Tile URL = the App URL above, open in a new window.

## Upgrades

```bash
git push origin main
kubectl -n s4pc delete job kaniko-build-app --ignore-not-found
kubectl apply -f k8s/build/kaniko-app.yaml
kubectl -n s4pc wait --for=condition=complete job/kaniko-build-app --timeout=15m
kubectl rollout restart -n s4pc deploy/defect-resolver
```

(Same three steps with `kaniko-build-shim` / `kaniko-build-approuter` when those change.)

## Follow-ups (not in this deployment)

- **Brain grounding during analysis** — the bundle has no brain client. The shim
  (already on the model path) is the natural place to run a brain pre-pass and
  inject verified facts into the system prompt before the AI Core call. Credentials
  are in the existing `brain-access` secret (`BRAIN_MCP_URL` / `BRAIN_API_KEY`).
- **Audit logging to `growActive-tools-hdi`** — the bundle has no HANA client; the
  shim can log each analysis to the shared `AGENT_AUDIT_LOG` table (deploy the
  table with `@sap/hdi-deploy --no-auto-undeploy` so it never drops other tools'
  tables).
- **MCP endpoint for programmatic agents** — reachable in-cluster at
  `http://defect-resolver.s4pc.svc.cluster.local:8080/mcp` with the `RESOLVER_TOKEN`
  as a Bearer token (add callers to `k8s/networkpolicy.yaml`). External/token-auth
  exposure would need its own APIRule (the browser APIRule is interactive-XSUAA only).
```
🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
