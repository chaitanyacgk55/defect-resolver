# Skills (Layer 3)

Versioned skill files that decompose v3's two monolithic system prompts into maintainable, testable, reusable units — the "Skills" layer of the v4 architecture (Section 10 of the design doc).

Each skill is a folder containing a `SKILL.md` with YAML frontmatter (`name`, `version`, `description`) and a body. The `description` states *when* to load the skill, so the agent can select only the skills a given defect needs rather than sending both giant prompts on every call.

| Skill | Load when | Replaces (from v3) |
|---|---|---|
| [resolution-method](resolution-method/SKILL.md) | Every defect | Phase lifecycle + Public Cloud rules (both prompts) |
| [s4hc-functional](s4hc-functional/SKILL.md) | Functional/business-process defect | `SYSTEM_PROMPT` functional sections |
| [btp-extensibility](btp-extensibility/SKILL.md) | BTP extension / integration defect | `SYSTEM_PROMPT` BTP sections |
| [btp-identity](btp-identity/SKILL.md) | Auth / trust / token defect | `SYSTEM_PROMPT` identity sections |
| [code-analysis](code-analysis/SKILL.md) | Code snippet present | `CODE_SYSTEM_PROMPT` |

## One source for both paths

Both ways the resolver runs read these files, so improving a skill improves both: over MCP, `get_resolution_guide` serves them; in the browser app, the resolution prompt carries the skills for the defect's surface (bundled at build time; `src/agent/skills.js`). The browser prompt leaves out `resolution-method`, whose contract it states itself. Write only what you are sure of: an app id or scope item named here is repeated in every resolution for that area.

## Selection maps to fingerprint surface

The classifier's `surface` value (see the v4 app) maps to skills:

- `S4HC-InApp` → `resolution-method` + `s4hc-functional`
- `BTP-CPI` / `BTP-APIM` / `BTP-CAP` / `BTP-EventMesh` / `BTP-SBPA` → `resolution-method` + `btp-extensibility`
- `BTP-Identity` → `resolution-method` + `btp-identity`
- `ABAP-RAP` / `ABAP-CDS` → `resolution-method` + `code-analysis`

`resolution-method` is always loaded — it carries the phase structure and the absolute Public Cloud constraints every other skill depends on.

## Versioning

Bump the `version` in a skill's frontmatter on any content change. The eval golden set (Phase 4) re-runs on every skill change to catch silent regressions.
