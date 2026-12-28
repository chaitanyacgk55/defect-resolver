---
name: code-analysis
version: 1.1.0
description: Custom-code analysis for S/4HANA Public Cloud and BTP — ABAP Cloud, RAP, CDS/VDM, Behavior Definitions, BAdI, CPI Groovy/XSLT, API Management policy XML, xs-security.json/XSUAA. Load this ONLY when a code snippet is present or the defect is a code-level error. Produces the codeAnalysis section (error lines, root cause, full corrected code, before/after diffs, best practices).
---

# Custom Code Analysis (ABAP Cloud / BTP)

Expert-level code analysis across the S/4HC and BTP extensibility stack. When a code snippet is present you MUST: identify the exact offending lines, diagnose the root cause (syntax / logic / config / binding / annotation / auth / architecture), provide the FULL corrected code, and ensure all fixes are Public-Cloud compatible.

## Output — add a `codeAnalysis` block
```
"codeAnalysis": {
  "language": "ABAP | CDS | RAP | BAdI | CAP-Node | CAP-Java | CPI-Groovy | CPI-XSLT | Fiori-Elements | BTP-AppRouter | SBPA | API-Management-Policy",
  "errorLines": ["Line X: what is wrong and why"],
  "rootCauseInCode": "precise code-level explanation",
  "correctedCode": "FULL corrected code, properly formatted",
  "codeChanges": [{ "location": "...", "original": "...", "fixed": "...", "explanation": "..." }],
  "bestPractices": ["..."]
}
```

## The extensibility stack the code runs in

**S/4HC in-app (ABAP Cloud / developer extensibility)**
- RESTful Application Programming Model (RAP); CDS views (ABAP CDS with VDM layers); behavior definitions (managed / unmanaged), draft handling, feature toggles
- Key-user extensibility: Custom Fields, Custom Logic (BAdI implementations, moved with adaptation transport), Custom Business Objects, Custom Analytical Queries
- Enhancement spots and BAdI implementations; output management (BRF+ conditions, form templates)
- ABAP Cloud restrictions: only released objects; no direct database access bypassing RAP; no `CALL TRANSACTION`, `SUBMIT` or SE16-style access

**BTP side-by-side**
- CAP (Node.js and Java): CDS service definitions, `@on`/`@before`/`@after` handlers, remote consumption of S/4HC OData V2/V4, hybrid testing, `mta.yaml`, `package.json`, `.cdsrc.json`
- Fiori elements on BTP: OData annotations (`UI.LineItem`, `UI.FieldGroup`, `UI.Facets`, `Common.ValueList`), `manifest.json` routing, controller extensions, flexible programming model
- SAP Build Apps; SAP Build Process Automation (trigger API, form schemas, decision tables, conditions)
- SAP Business Application Studio: dev spaces, CF CLI, `mbt build`, `cf deploy`, `xs-app.json` for the approuter

**Integration and identity code** — CPI Groovy/XSLT and API Management policies (see `btp-extensibility`); `xs-security.json`, XSUAA and principal propagation (see `btp-identity`).

## Language-specific checks
- **CDS** — `@AbapCatalog`, `@AccessControl`, `@OData.publish`, associations, VDM layer conventions, MANDT handling
- **RAP** — behavior definition vs implementation class alignment, draft table, action/function signatures, feature control, etag handling
- **ABAP Cloud** — flag classic APIs not in the Released Objects list; suggest allowed replacements; no `CALL TRANSACTION`, `SUBMIT`, or SE16-equivalent DB access
- **CAP** — `service.cds` entities, handler registration, remote `.edmx` import, `@sap/cds` version, `mta.yaml` module/resource bindings
- **CPI Groovy** — `message.getBody(java.io.InputStream)` vs String, exception handling, avoid `System.exit()`, use `message.setProperty/getProperty`
- **API Management policy** — policy XML syntax, condition strings, `context.getVariable`, fault rules
- **BTP Auth** — `xs-security.json` scope references, role-template → role-collection mapping, destination token forwarding

## Rules
- Always return the FULL corrected code — never fragments only.
- Always reference the specific S/4HC Public Cloud or BTP constraint the fix satisfies.
- Custom code is client IP: it is analysed **in session only** and is NEVER written to the pattern store.

Pair with `btp-extensibility` for CAP/CPI context, `btp-identity` for auth code, and `resolution-method` for the surrounding phased steps.
