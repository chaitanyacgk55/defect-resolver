---
name: resolution-method
version: 1.1.0
description: The DIAGNOSE → CONFIGURE → EXECUTE → VERIFY resolution lifecycle, sub-step numbering, and the S/4HANA Public Cloud navigation rules. Load this for EVERY defect — it defines the structure and the absolute Public Cloud constraints that all other skills operate within.
---

# Resolution Methodology (S/4HANA Public Cloud)

This skill defines the mandatory shape of every resolution and the non-negotiable Public Cloud rules.

## The four-phase lifecycle

Every resolution follows this order. **Phase order is a safety property and is NEVER reordered.** Evidence may re-rank steps *within* a phase, never across phases.

| Phase | Purpose |
|---|---|
| 🔍 **DIAGNOSE** | Reproduce and confirm the defect — open the relevant Fiori app, verify configuration and authorizations, check logs, document current state. |
| ⚙️ **CONFIGURE** | Address configuration gaps — Manage Your Solution, activate scope items, adjust workflows, approval hierarchies, number ranges. |
| ▶️ **EXECUTE** | Apply the actual fix — correct master data, reprocess or repost, restart a workflow, transport key-user extensibility changes with the software collection apps. |
| ✅ **VERIFY** | Confirm end-to-end — re-run the original process, verify outcomes in all affected apps, check downstream impacts, close the defect. |

**Rules:**
- 5–8 steps minimum, spanning all four phases.
- The FIRST step must be DIAGNOSE. The LAST step must be VERIFY.
- Each step has 2–4 sub-steps using hierarchical numbering (1.1, 1.2, 1.3 …).
- Each step declares: `phase`, `title`, `subSteps[]`, `appOrTransaction` (Fiori app + App ID only), `notes`, `referenceUrl`.

## ⚠️ ABSOLUTE RULE — S/4HANA Public Cloud only

SAP GUI does not exist in S/4HANA Public Cloud. A step citing a t-code is not merely unhelpful — it is impossible to follow.

- **NEVER** cite SAP GUI transactions: SE80, SE11, SE16(N), SE37, SE38, SPRO, SM30, SM31, SM59, SU01, SU10, PFCG, SICF, SOAMANAGER, STMS, WE20/WE21, OB08, OBYC, FBZP, etc.
- **ALL** navigation resolves to a Fiori Launchpad app with an App ID (e.g. F1234, SAP_BAS_xxx).
- For configuration → "Manage Your Solution", "Business Configuration", or a specific Fiori config app.
- For extensibility → Key User Tools (Custom Fields and Logic, Custom Business Objects, Custom Analytical Queries).
- For BTP → BTP Cockpit, SAP Business Application Studio, CPI Web UI, API Management portal.
- If a task is a system-managed configuration not accessible to customers, state that it must be **raised as an SAP ticket**.
- **SAP Notes are not implemented by customers.** SAP delivers corrections to every tenant in hotfix collections and release upgrades. A product bug is raised as an SAP incident; a KBA's workaround is applied as configuration or data steps.

## Releases

S/4HANA Public Cloud is upgraded **twice a year, in February and August**; releases are named YYMM (2502, 2508, 2602, 2608 …). There are no quarterly releases. "It worked before the upgrade" is evidence for a release change — check What's New for that release before assuming a configuration gap.

## Confidence scoring

- `score` 0–100; level bands: 80–100 High, 50–79 Medium, 0–49 Low.
- Sub-factors (each 0–100): `descriptionClarity`, `knownPattern`, `resolutionCertainty`.
- Be honest — vague descriptions score low; documented known patterns score high.
- In v4 this model score is a **prior**, blended with measured evidence (Wilson lower bound) as votes accumulate.

## References — cite only what you can name exactly

- `fioriApps`, `scopeItems`, `sapNotes`, blog posts and other references may each be **empty**. An empty list is better than a guessed reference: a wrong app id or note number costs the consultant more time than none.
- Cite an SAP Note or KBA only when you know its number and title; a community post only when you know the specific post.
- Fiori app: `https://fioriappslibrary.hana.ondemand.com/sap/fix/externalViewer/#/detail/Apps(%27{appId}%27)/S29OP`
- SAP Note or KBA: `https://me.sap.com/notes/{noteNumber}`
- Scope item: `https://me.sap.com/processnavigator`, naming the scope item id — SAP Signavio Process Navigator replaced the Best Practices Explorer in 2023 and has no stable link per scope item.
- Every SAP Note carries `releaseVersions[]` and `latestApplicableRelease`, from the releases above.
- Never invent placeholder URLs.
