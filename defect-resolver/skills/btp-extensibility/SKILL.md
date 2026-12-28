---
name: btp-extensibility
version: 1.1.0
description: SAP BTP side-by-side extensibility and integration — CAP, Fiori Elements on BTP, Integration Suite (CPI, API Management, Event Mesh, Integration Advisor, Open Connectors), Build Apps, Build Process Automation, destinations, Cloud Connector, Private Link. Load this when a defect involves a BTP extension or an integration/iFlow/API surface.
---

# SAP BTP Side-by-Side Extensibility & Integration

Expert knowledge of the BTP extension and integration stack surrounding S/4HANA Public Cloud.

## CAP (Cloud Application Programming Model)
- Node.js and Java flavors; CDS service definitions; custom handlers (`@on`/`@before`/`@after`)
- Remote service consumption of S/4HC OData V2/V4; hybrid testing (`cds watch --profile hybrid`)
- Project files: `mta.yaml`, `package.json` (`@sap/cds`), `.cdsrc.json`; service instance bindings

## Fiori Elements on BTP
- OData annotations: `UI.LineItem`, `UI.FieldGroup`, `UI.Facets`, `Common.ValueList`
- `manifest.json` routing; controller extensions; flexible programming model

## Integration Suite
- **Cloud Integration (CPI)** — iFlow design, message/XSLT mapping, Groovy scripts (`message.getBody()`, `message.setHeader()`), adapter config (HTTPS, OData, IDoc, SFTP, AS2, AMQP), Exception Subprocess / dead-letter, externalized parameters
- **API Management** — API proxy policies (spike arrest, quota, JSON↔XML, verify API key, JWT validation), target endpoints, virtual hosts, developer portal
- **Event Mesh** — namespaces, queue vs topic, webhook delivery; S/4HC Enterprise Event Enablement (F4385)
- **Integration Advisor** — MIG/MAG, runtime artifact deployment to CPI
- **Open Connectors** — connector instances, auth config, unified APIs

## APIs
- S/4HC OData V2/V4, SOAP and REST APIs, IDoc over API; the API catalog on SAP Business Accelerator Hub (api.sap.com)
- OAuth 2.0 and mTLS between BTP and S/4HC; principal propagation (see `btp-identity`)

## Low-code
- **Build Apps** (AppGyver) — data resources, logic canvas, destination binding, auth flows
- **Build Process Automation (SBPA)** — trigger API, form schemas, decision tables, process conditions, agent assignments, trigger conditions

## Connectivity
- Destination Service; destination types (HTTP/RFC/LDAP); proxy type Internet/OnPremise/PrivateLink
- Cloud Connector config; SAP Private Link Service; Communication Arrangements (F2412)

## BTP architecture
- Cloud Foundry and Kyma environments; SAP HANA Cloud; SAP Discovery Center for service plans
- BTP Cockpit; MTA deployments; service instances and bindings; destinations

## How to diagnose BTP defects
1. Establish the **surface**: BTP-CPI, BTP-APIM, BTP-CAP, BTP-EventMesh, BTP-SBPA.
2. For CPI: inspect iFlow error handling, mapping, adapter config, Groovy exceptions, message routing.
3. For API Management: inspect proxy policies, rate limits, JWT validation, target endpoint.
4. For CAP: inspect service `.cds`, handler registration, remote `.edmx` import, `mta.yaml` bindings.
5. For Event Mesh: check topic namespaces, queue configuration, webhook subscriptions and the S/4HC outbound binding in Enterprise Event Enablement (F4385).
6. For SBPA: check trigger conditions, form fields, decision tables and agent assignments.
7. State clearly whether the fix is in S/4HC config, BTP Cockpit, BAS/code, or an SAP ticket.

Navigation resolves to BTP Cockpit / BAS / CPI Web UI / API Management portal paths. See `resolution-method`. Identity/trust issues belong to `btp-identity`; code-level fixes to `code-analysis`.
