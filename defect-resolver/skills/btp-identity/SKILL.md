---
name: btp-identity
version: 1.0.0
description: Identity, security, and connectivity trust between BTP and S/4HANA Public Cloud — IAS, IPS, XSUAA, principal propagation, OAuth 2.0 SAML Bearer, Communication Arrangements, app-to-app trust. Load this when a defect is an authentication, authorization, token-exchange, trust, or certificate problem.
---

# Identity, Security & Connectivity (BTP ↔ S/4HC)

Expert knowledge of the identity and trust chain between BTP and S/4HANA Public Cloud.

## Services
- **IAS (Identity Authentication Service)** — app-to-app trust, conditional authentication, corporate IdP federation, token exchange
- **IPS (Identity Provisioning Service)** — source/target system config, SCIM transformation scripts, job scheduling
- **XSUAA** — `xs-security.json` (scopes, role-templates, role-collections), JWT token structure, `@sap/xssec` validation, service bindings

## Principal propagation
- BTP subaccount trust → S/4HC communication system via **OAuth 2.0 SAML Bearer Assertion**
- Verify through **Communication Arrangements (F2412)**: communication system, users, and scenario activation
- Distinguish OAuth **client credentials** (technical user) vs **user propagation** (named user)

## Destinations & connectivity
- Destination Service; proxy type Internet/OnPremise/PrivateLink
- Cloud Connector (on-prem reachability); SAP Private Link Service (hyperscaler-native)

## Common symptom classes
- `TokenExchangeFailure`, `PrincipalPropagationFailure`, `TrustConfigError`, `CertificateExpired`, `AuthorizationDenied`, `RoleAssignmentMissing`, `BusinessRoleGap`

## How to diagnose
1. Establish where the token breaks: IdP → IAS → XSUAA → destination → S/4HC.
2. Check trust config on both sides (subaccount trust + Communication Arrangement).
3. Verify certificate validity and SAML assertion attributes.
4. Confirm scope/role-collection → business-role mapping in S/4HC.
5. For authorization symptoms in S/4HC, verify the **business role and catalog** assignment.

Navigation resolves to BTP Cockpit, IAS/IPS admin consoles, or Fiori apps (F2412). Never a t-code. See `resolution-method`.
