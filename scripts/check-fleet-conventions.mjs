#!/usr/bin/env node
// Organization gate (ADR-0043, ADR-0044, ADR-0083): reads each enabled
// declaration's default branch over the GitHub API, or each OWNER/REPO given
// as an argument, and prints 1 line per repository. The gate also checks that
// only the PR triage caller runs on pull_request_target and grants a narrow
// token (ADR-0086), and that no workflow or action uses claude-code-action
// (ADR-0091, row B20). It also checks Dependabot (row B13, ADR-0089 and
// ADR-0092, the gate check).
// Exit 1 when a repository fails, 2 on a usage error. Read only.

import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkFleetConventions, summaryLine } from "./lib/fleet-conventions.mjs";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repositoriesRoot = path.join(repoRoot, "organization", "repositories");

const USAGE = "Usage: node scripts/check-fleet-conventions.mjs [OWNER/REPO...]";
const only = [];
for (const argument of process.argv.slice(2)) {
  const match = /^([A-Za-z0-9][A-Za-z0-9_.-]*)\/([A-Za-z0-9][A-Za-z0-9_.-]*)$/.exec(argument);
  if (!match) {
    console.error(USAGE);
    process.exit(2);
  }
  only.push({ owner: match[1], name: match[2] });
}

const results = await checkFleetConventions(fetch, repositoriesRoot, only);

let failed = false;
for (const { label, failures } of results) {
  if (failures.length === 0) {
    console.log(`ok ${label}`);
  } else {
    failed = true;
    console.log(`FAIL ${label}: ${failures.join("; ")}`);
  }
}

// A gate that read no repository proves nothing.
console.log(summaryLine(results));
if (results.length === 0) {
  console.log("FAIL no repository to check");
  failed = true;
}

if (failed) process.exitCode = 1;
