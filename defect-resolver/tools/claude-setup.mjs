#!/usr/bin/env node
import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);

// tools/claude-setup.mjs
import { spawnSync as spawnSync2 } from "node:child_process";
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readdirSync as readdirSync2, renameSync, rmSync } from "node:fs";
import os2 from "node:os";
import path3 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// server/claudeCode.js
import { execFile, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
var versionOf = (s) => (String(s).match(/(\d+)\.(\d+)\.(\d+)/) || []).slice(1).map(Number);
var compareVersions = (a, b) => {
  const [x, y] = [versionOf(a), versionOf(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};
var versions = /* @__PURE__ */ new Map();
function claudeCliVersion(cli) {
  if (!versions.has(cli)) {
    versions.set(cli, new Promise((resolve) => {
      const done = (out) => {
        const v = versionOf(out || "");
        resolve(v.length === 3 ? v.join(".") : null);
      };
      const options = { encoding: "utf8", windowsHide: true, timeout: 3e4 };
      if (/\.cmd$/i.test(cli)) execFile(`"${cli}" --version`, { ...options, shell: true }, (_e, out) => done(out));
      else execFile(cli, ["--version"], options, (_e, out) => done(out));
    }));
  }
  return versions.get(cli);
}
function claudeOnPath(win) {
  const found = spawnSync(win ? "where.exe" : "which", ["claude"], { encoding: "utf8", windowsHide: true });
  return (found.stdout || "").split(/\r?\n/).map((s) => s.trim()).find((p) => p && (!win || /\.(exe|cmd)$/i.test(p))) || null;
}
function extensionCopies(home, win, extraDirs) {
  const copies = [];
  const folders = [...[".vscode", ".vscode-insiders"].map((editor) => path.join(home, editor, "extensions")), ...extraDirs];
  for (const extensions of folders) {
    if (!existsSync(extensions)) continue;
    let obsolete = {};
    try {
      obsolete = JSON.parse(readFileSync(path.join(extensions, ".obsolete"), "utf8")) || {};
    } catch {
    }
    for (const folder of readdirSync(extensions)) {
      if (!folder.startsWith("anthropic.claude-code-") || versionOf(folder).length !== 3) continue;
      const binary = path.join(extensions, folder, "resources", "native-binary", win ? "claude.exe" : "claude");
      if (existsSync(binary)) copies.push({ cli: binary, version: versionOf(folder).join("."), obsolete: Boolean(obsolete[folder]) });
    }
  }
  return copies.sort((a, b) => Number(a.obsolete) - Number(b.obsolete) || compareVersions(b.version, a.version));
}
function extraExtensionDirs(env = process.env) {
  return (env.RESOLVER_VSCODE_EXTENSIONS || "").split(path.delimiter).map((s) => s.trim()).filter(Boolean);
}
var samePath = (a, b) => process.platform === "win32" ? path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase() : path.resolve(a) === path.resolve(b);
async function findClaudeCli({ home = os.homedir(), onPath = claudeOnPath, extensionDirs = extraExtensionDirs() } = {}) {
  const win = process.platform === "win32";
  const candidates = [];
  const pathCopy = onPath(win);
  if (pathCopy) candidates.push({ cli: pathCopy, version: null });
  const native = path.join(home, ".local", "bin", win ? "claude.exe" : "claude");
  if (existsSync(native) && !candidates.some((c) => samePath(c.cli, native))) candidates.push({ cli: native, version: null });
  const [extension] = extensionCopies(home, win, extensionDirs);
  if (extension) {
    versions.set(extension.cli, Promise.resolve(extension.version));
    candidates.push({ cli: extension.cli, version: extension.version });
  }
  if (candidates.length < 2) return candidates.length ? candidates[0].cli : null;
  for (const c of candidates) c.version = await claudeCliVersion(c.cli);
  candidates.sort((a, b) => a.version && b.version ? compareVersions(a.version, b.version) : a.version ? 1 : b.version ? -1 : 0);
  return candidates.pop().cli;
}
var IDLE_MS = 10 * 6e4;

// server/runtime.js
import { fileURLToPath } from "node:url";
import path2 from "node:path";

// src/core/fingerprint.js
var RELEASE_ORDER = ["2402", "2408", "2502", "2508", "2602", "2608"];
var CURRENT_RELEASE = "2608";
var RELEASE_CYCLE = `S/4HANA Public Cloud is upgraded twice a year, in February and August; releases are named YYMM (${RELEASE_ORDER.slice(-4).join(", ")}). The current release is ${CURRENT_RELEASE}. There are no quarterly releases such as ${CURRENT_RELEASE.slice(0, 2)}05 or ${CURRENT_RELEASE.slice(0, 2)}11.`;

// src/core/disposition.js
var DISPOSITIONS = {
  Defect: {
    label: "Product or build defect",
    definition: "Standard or custom functionality behaves contrary to its specification - SAP's product, or the customer's own build (Custom Logic, validation rules, custom fields and other extensions).",
    routeTo: "Functional / technical consultant owning the object",
    needsResolutionSteps: true
  },
  ConfigGap: {
    label: "Configuration gap",
    definition: "Business configuration is missing or incorrect; the system is behaving as configured.",
    routeTo: "Functional consultant - Manage Your Solution / Business Configuration",
    needsResolutionSteps: true
  },
  MasterData: {
    label: "Master data issue",
    definition: "Business partner, material, GL, cost object or org assignment is missing or wrong.",
    routeTo: "Data team / business data owner",
    needsResolutionSteps: true
  },
  Authorization: {
    label: "Authorization or business role gap",
    definition: "The user lacks the business role, catalog or restriction values required.",
    routeTo: "Security team - Maintain Business Roles",
    needsResolutionSteps: true
  },
  TestData: {
    label: "Test data problem",
    definition: "The test used data in a state that cannot support the scenario.",
    routeTo: "Back to tester - correct data and retest",
    needsResolutionSteps: false
  },
  StandardBehaviour: {
    label: "Standard behaviour, not a defect",
    definition: "The system is working as designed under Fit-to-Standard; expectation is incorrect.",
    routeTo: "Reject with explanation, or raise as a change request",
    needsResolutionSteps: false
  },
  SAPIssue: {
    label: "SAP-side issue",
    definition: "Root cause sits in SAP-managed code or configuration not accessible to the customer.",
    routeTo: "Raise an SAP incident on the relevant component",
    needsResolutionSteps: true
  },
  ChangeRequest: {
    label: "Change request, not a defect",
    definition: "The ask is new or altered scope beyond the agreed design.",
    routeTo: "Change control board",
    needsResolutionSteps: false
  },
  EnvironmentIssue: {
    label: "Environment or availability issue",
    definition: "System downtime, upgrade window, missing transport, or integration endpoint unavailable.",
    routeTo: "Basis / integration operations",
    needsResolutionSteps: true
  },
  Duplicate: {
    label: "Duplicate of an existing ticket",
    definition: "The same signature is already open or already resolved.",
    routeTo: "Link to the original and close",
    needsResolutionSteps: false
  },
  Unknown: {
    label: "Insufficient information to disposition",
    definition: "Not enough evidence to favour any cause yet; gather the listed information first.",
    routeTo: "Back to reporter for evidence",
    needsResolutionSteps: false
  }
};
var DISPOSITION_VALUES = Object.keys(DISPOSITIONS);
var TRIAGE_GUIDE = `## Triage first - what is this ticket actually?

In SIT and UAT most raised "defects" are not product defects, and an eight-step fix for a test-data problem manufactures work. Decide the disposition before writing any resolution, and state the evidence in the ticket that drove the call in two sentences or fewer.

| Disposition | Definition | Route to | Fix sequence |
|---|---|---|---|
${DISPOSITION_VALUES.map((k) => `| ${k} | ${DISPOSITIONS[k].definition} | ${DISPOSITIONS[k].routeTo} | ${DISPOSITIONS[k].needsResolutionSteps ? "Full DIAGNOSE-VERIFY sequence" : "2-4 steps that confirm the verdict and hand over"} |`).join("\n")}

Rules:
- Choose "Unknown" only when no cause is better supported than the others - and then say what evidence would settle it. When the evidence favours one cause, choose the disposition it implies and carry the doubt in the confidence and the alternative causes. Do not guess a disposition the evidence does not favour.
- A leading customer-extension cause - the customer's own logic raising the message, or an extension rejecting valid input - is a Defect: a build defect in the customer's extension, owned by whoever maintains it. "Not a product defect" means not SAP's; it does not rule out Defect.
- "StandardBehaviour" requires naming the standard behaviour and why the expectation differs.
- "SAPIssue" requires the root cause to be in SAP-managed scope the customer genuinely cannot change.
- Authorization symptoms ("no authorization", "not visible", "app missing") default to Authorization, not Defect, unless the ticket shows the business role is already correct.
- A symptom affecting exactly one document or one record, where comparable records work, points to MasterData or TestData, not a Defect.
- A symptom affecting every record of a type points to ConfigGap or Defect.
- A known issue that matches with a recorded disposition is strong evidence - follow it unless this ticket genuinely differs.`;

// src/agent/guide.js
var OUTPUT_CONTRACT = `## Submitting the resolution - validate_resolution

The gates check what you submit; a resolution is presented only after it passes.
- resolutionSteps: when the disposition needs a fix sequence, 5-8 steps, first DIAGNOSE and last VERIFY, never reordered across phases. Each step has a phase, an action-oriented title, 2-4 subSteps numbered 1.1, 1.2 ..., appOrTransaction (Fiori app name and App ID - never a t-code), notes and referenceUrl. When it does not, 2-4 steps that confirm the verdict and hand over to the owner.
- rootCause: why it happened, framed in Public Cloud or BTP terms. If a known issue matched, say so and build on its recorded fix rather than deriving a new one.
- confidence: score 0-100, level (80+ High, 50-79 Medium, below 50 Low) and one line of reasoning. Vague tickets score low; documented patterns score high.
- fioriApps, sapNotes, scopeItems: cite only what you can name exactly - each list may be empty, and none is better than a guess. Set verified to false unless you are certain the identifier exists - a wrong app id costs the consultant more than an honest "unsure". SAP Notes are 6-8 digits and list releaseVersions from ${RELEASE_ORDER.join(", ")}.
- URLs: SAP hosts only. Fiori app https://fioriappslibrary.hana.ondemand.com/sap/fix/externalViewer/#/detail/Apps(%27{appId}%27)/S29OP, SAP Note https://me.sap.com/notes/{noteNumber}, scope item https://me.sap.com/processnavigator (name the scope item id - Process Navigator replaced the Best Practices Explorer and has no stable link per scope item). Never invent one.
- codeAnalysis, when a code snippet was given: language, errorLines, rootCauseInCode, the full correctedCode, codeChanges (location, original, fixed, explanation) and bestPractices.
- If you cannot ground the fix, say so in confidence.reasoning and keep the DIAGNOSE steps on gathering the missing evidence instead of inventing a CONFIGURE step.`;

// server/runtime.js
var ROOT = path2.resolve(path2.dirname(fileURLToPath(import.meta.url)), "..");
var USER_DATA_FOLDER = ".s4hana-defect-resolver";

// tools/claude-setup.mjs
var ROOT2 = path3.resolve(path3.dirname(fileURLToPath2(import.meta.url)), "..");
var DATA_DIR = process.env.RESOLVER_DATA_DIR || path3.join(os2.homedir(), USER_DATA_FOLDER);
var VSCODE = path3.join(DATA_DIR, "vscode");
var EXTENSIONS = path3.join(VSCODE, "data", "extensions");
var EXTENSION_ID = "anthropic.claude-code";
var TAR = path3.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
var READY = 10;
function fail(message) {
  console.log(`
${message}
`);
  process.exit(1);
}
function vscodeZip() {
  const dir = path3.join(ROOT2, "..", "package", "vscode");
  const zip = existsSync2(dir) ? readdirSync2(dir).filter((f) => /^VSCode-win32-x64-.+\.zip$/i.test(f)).sort().pop() : null;
  return zip ? path3.join(dir, zip) : null;
}
var hasExtension = () => existsSync2(EXTENSIONS) && readdirSync2(EXTENSIONS).some((f) => f.startsWith(`${EXTENSION_ID}-`) && existsSync2(path3.join(EXTENSIONS, f, "resources", "native-binary", "claude.exe")));
var open = process.argv.includes("--open");
if (!open) {
  const cli = await findClaudeCli({ extensionDirs: [EXTENSIONS] });
  if (cli) {
    console.log(`Claude Code: ${cli}`);
    process.exit(0);
  }
}
if (process.platform !== "win32") fail("The portable VS Code in this release is for Windows.");
if (!existsSync2(path3.join(VSCODE, "Code.exe"))) {
  const zip = vscodeZip();
  if (!zip) fail("Claude Code was not found on this PC, and this copy of the release has no portable VS Code.\nInstall VS Code and its Claude Code extension, sign in, then start the Defect Resolver again.");
  console.log(open ? "Setting up the portable VS Code in this release (first time only, a few minutes)." : "Claude Code was not found on this PC, so the portable VS Code in this release is being set up\n(first time only, a few minutes).");
  console.log(`  Unpacking ${path3.basename(zip)} into ${VSCODE} ...`);
  const partial = `${VSCODE}.partial`;
  rmSync(partial, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  mkdirSync2(partial, { recursive: true });
  const tar = spawnSync2(TAR, ["-xf", zip, "-C", partial], { encoding: "utf8", windowsHide: true });
  if (tar.status !== 0) {
    rmSync(partial, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    fail(`Could not unpack the portable VS Code: ${(tar.stderr || tar.error?.message || `tar exited with ${tar.status}`).trim()}`);
  }
  mkdirSync2(path3.join(partial, "data", "tmp"), { recursive: true });
  rmSync(VSCODE, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  renameSync(partial, VSCODE);
}
if (!hasExtension()) {
  console.log("  Installing the Claude Code extension from the Visual Studio Marketplace ...");
  const code = spawnSync2(`"${path3.join(VSCODE, "bin", "code.cmd")}" --install-extension ${EXTENSION_ID}`, { shell: true, encoding: "utf8", windowsHide: true });
  if (!hasExtension()) {
    const said = `${code.stdout || ""}${code.stderr || ""}`.trim();
    fail(
      `Could not install the Claude Code extension${said ? `:
${said}` : "."}
Your network may block the Visual Studio Marketplace. Ask your IT team, or install VS Code and
Claude Code from your company software portal, then start the Defect Resolver again.`
    );
  }
}
console.log(`Portable VS Code with Claude Code is ready: ${path3.join(VSCODE, "Code.exe")}`);
process.exit(READY);
