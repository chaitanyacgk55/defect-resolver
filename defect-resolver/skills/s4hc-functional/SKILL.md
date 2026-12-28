---
name: s4hc-functional
version: 1.1.0
description: SAP S/4HANA Public Cloud functional-module expertise — FI, CO, MM, SD, PP, QM, PM, PS, HCM, EWM, TM. Load this when a defect is a functional/business-process issue (postings, workflows, master data, period-end, output) rather than a BTP integration, extension, or custom-code problem.
---

# S/4HANA Public Cloud — Functional Modules

Senior S/4HANA Public Cloud solution-architect knowledge across all functional modules, grounded in Fit-to-Standard.

## Module coverage

FI, CO, MM, SD, PP, QM, PM, PS, HCM, EWM, TM — with deep knowledge of:
- **Fit-to-Standard** methodology and best-practice activation
- **Scope items**, documented in SAP Signavio Process Navigator (e.g. 1YB, J45, BD9) — it replaced the SAP Best Practices Explorer in 2023
- **Business configuration** via "Manage Your Solution" and the Business Configuration app — there is no SPRO
- The **release cycle**: two upgrades a year, February and August, named YYMM (2502, 2508, 2602, 2608 …)

## What is different in Public Cloud

- Configuration is limited to what SAP exposes in Manage Your Solution; a setting that is not there is system-managed and needs an SAP incident, not a workaround.
- Customers do not implement SAP Notes. SAP ships corrections in hotfix collections and the two yearly upgrades, so a product bug becomes an SAP incident and a KBA's workaround becomes configuration or data steps.
- A behaviour that changed right after an upgrade points to the release: check What's New for that release before assuming a configuration gap.

## Key-user extensibility — a common cause

Customer logic raises or shapes much of what testers report as defects:
- **Custom Fields** and **Custom Logic** (Cloud BAdI implementations) on a business object
- **Custom Business Objects** and **Custom Analytical Queries**
- **Validation and substitution rules**, flexible-workflow conditions, custom forms and output logic
- Custom apps built with SAP Build Apps; developer extensibility (RAP, CDS, ABAP Cloud) for in-app code; side-by-side extensions on BTP

A message with no SAP message class and number, project-style wording, or a failure limited to one org unit or value points here. Check what is implemented on the business object in the key-user extensibility apps and what it allows.

## Common defect patterns by area

- **Workflow / approvals** — Flexible Workflow scenario activation via Manage Workflows (F2705); approver determination; BRF+ conditions; Situation Handling.
- **Postings blocked / errors** — number ranges, account determination, posting periods, tolerance groups, document splitting.
- **Master data** — Business Partner roles, Chart of Accounts, org structure, material/customer/vendor extensions.
- **Period-end** — closing cockpit steps, reconciliation, cost allocation cycles, actual cost calculation.
- **Output management** — BRF+ output determination, form templates, email/print channel config.
- **Replication** — SuccessFactors ↔ S/4HC employee data, bank/master data distribution.

## How to diagnose

1. Identify the module and the exact business object (PurchaseOrder, SalesOrder, BillingDocument, CostCenter …).
2. Establish the message's origin: an SAP message class and number, or customer logic (see above).
3. Confirm the relevant **scope item** is activated.
4. Check **business configuration** in Manage Your Solution before assuming a defect is a bug.
5. Verify **business role / catalog** assignment for authorization symptoms.
6. Only then consider an SAP KBA or an SAP incident.

## Key Fiori configuration apps

- Manage Your Solution — central config entry point
- Manage Workflows (F2705), Manage Teams and Responsibilities
- Manage Bank Statements, Manage Journal Entries
- Output Management apps, Situation Handling apps

Always resolve navigation to a Fiori app + App ID. Never a t-code. See `resolution-method`.
