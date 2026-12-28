import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const retired = [
  "ai-fix-requested",
  "copilot_assignment_token",
  "copilot_agent_token",
  "copilot_assign_pat",
];

function gitHubConfig(file) {
  return file.startsWith(".github/workflows/") ||
    file.startsWith(".github/actions/") ||
    file.startsWith(".github/ISSUE_TEMPLATE/") ||
    file === ".github/secrets-expiry.json" ||
    /^\.github\/(?:labels?|label-sync|labeler)\.(?:ya?ml|json)$/.test(file) ||
    file.startsWith("organization/contracts/repository-settings/");
}

// Check literal names even in comments and scripts embedded in config. This
// is a local regression guard, not a parser or an audit of GitHub settings.
function handoffPaths(files, read) {
  return files.filter((file) => {
    if (!gitHubConfig(file)) return false;
    const text = read(file).toLowerCase();
    return retired.some((name) => file.toLowerCase().includes(name) || text.includes(name));
  });
}

test("the handoff guard flags the workflow, label writers and token names, not plain labels", () => {
  const files = new Map([
    [".github/workflows/ai-fix-requested.yaml", ""],
    [".github/workflows/triage.yml", "run: gh issue edit 1 --add-label AI-FIX-REQUESTED"],
    [".github/actions/issue/action.yml", "token: ${{ secrets.COPILOT_ASSIGNMENT_TOKEN }}"],
    [".github/workflows/aliased.yml", "env: { TOKEN: '${{ secrets.COPILOT_AGENT_TOKEN }}' }"],
    [".github/workflows/aliased-again.yml", "env: { TOKEN: '${{ secrets.COPILOT_ASSIGN_PAT }}' }"],
    [".github/ISSUE_TEMPLATE/docs.md", "---\nlabels: ai-fix-requested\n---"],
    [".github/labels.yml", "- name: ai-fix-requested"],
    [".github/secrets-expiry.json", '{"COPILOT_ASSIGNMENT_TOKEN":{}}'],
    ["organization/contracts/repository-settings/v1.json", '{"labels":{"required":["ai-fix-requested"]}}'],
    [".github/labeler.yml", "docs: [docs/**]"],
    [".github/ISSUE_TEMPLATE/bug.yml", "labels: [bug, documentation]"],
    [".github/workflows-old/ai-fix-requested.yml", ""],
    ["test/fixtures/other-repo.json", '{"label":"ai-fix-requested"}'],
  ]);
  assert.deepEqual(handoffPaths([...files.keys()], (file) => files.get(file)), [
    ".github/workflows/ai-fix-requested.yaml",
    ".github/workflows/triage.yml",
    ".github/actions/issue/action.yml",
    ".github/workflows/aliased.yml",
    ".github/workflows/aliased-again.yml",
    ".github/ISSUE_TEMPLATE/docs.md",
    ".github/labels.yml",
    ".github/secrets-expiry.json",
    "organization/contracts/repository-settings/v1.json",
  ]);
});

test("core does not configure the retired issue handoff", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" })
    .split("\0").filter(Boolean);
  assert.ok(files.includes(".github/workflows/ci.yml"), "expected to check core's working tree");
  assert.deepEqual(handoffPaths(files, (file) => readFileSync(join(root, file), "utf8")), []);
});
