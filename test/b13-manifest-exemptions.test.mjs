import assert from "node:assert/strict";
import test from "node:test";

import { B13_MANIFEST_EXEMPTIONS } from "../scripts/lib/b13-manifest-exemptions.mjs";
import { dependabotGaps, exemptManifestPaths, missingEcosystems } from "../scripts/lib/dependabot.mjs";

const PROBLEM_INTAKE = "frostyard/problem-intake";
const FIXTURES = [
  "test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/go.mod",
  "test/fixtures/triage/repos/frostyard__chairlift/v0.15.0/go.mod",
  "test/fixtures/triage/repos/frostyard__chairlift/v2.0.0/go.mod",
  "test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/Cargo.toml",
  "test/fixtures/triage/repos/frostyard__nsl/v0.9.3/app/src-tauri/Cargo.toml",
];

const ENTRY = `  - package-ecosystem: npm
    directory: "/"
    schedule:
      interval: monthly
    groups:
      all:
        patterns: ["*"]
`;
const DEPENDABOT = `version: 2
updates:
  - package-ecosystem: github-actions
    directory: "/"
    schedule:
      interval: monthly
    groups:
      all:
        patterns: ["*"]
${ENTRY}`;

test("B13: the registry has one exact repository key and the approved problem-intake paths", () => {
  assert.deepEqual(Object.keys(B13_MANIFEST_EXEMPTIONS), [PROBLEM_INTAKE]);
  assert.deepEqual([...B13_MANIFEST_EXEMPTIONS[PROBLEM_INTAKE]], FIXTURES);
  assert.deepEqual([...exemptManifestPaths(PROBLEM_INTAKE)], FIXTURES);
});

test("B13: the exact problem-intake snapshots add no Go or Cargo gap", () => {
  const files = [...FIXTURES, "package.json"];
  assert.deepEqual(missingEcosystems(files, DEPENDABOT, PROBLEM_INTAKE), []);
  assert.deepEqual(dependabotGaps(files, DEPENDABOT, PROBLEM_INTAKE), []);
});

test("B13: without a repository the same snapshots still count", () => {
  const files = [...FIXTURES, "package.json"];
  assert.deepEqual(missingEcosystems(files, DEPENDABOT), ["cargo", "gomod"]);
});

test("B13: another repository with the same path gets no exemption", () => {
  const files = [...FIXTURES, "package.json"];
  assert.deepEqual(missingEcosystems(files, DEPENDABOT, "frostyard/another-repo"), ["cargo", "gomod"]);
  assert.deepEqual(missingEcosystems(files, DEPENDABOT, "bketelsen/problem-intake"), ["cargo", "gomod"]);
});

test("B13: a real unlisted dependency under a test directory is still reported", () => {
  for (const [extra, expected] of [
    ["test/fixtures/triage/repos/go.mod", ["gomod"]],
    ["test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/package.json", []],
    ["test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/Cargo.toml", ["cargo"]],
    ["test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/go.mod", ["gomod"]],
  ]) {
    assert.deepEqual(
      missingEcosystems([...FIXTURES, "package.json", extra], DEPENDABOT, PROBLEM_INTAKE),
      expected,
      extra,
    );
  }
});

test("B13: a loose or malformed registry entry exempts nothing", () => {
  const registry = {
    [PROBLEM_INTAKE]: [
      "test/fixtures/**",
      "test/fixtures/",
      "test/fixtures",
      "/test/fixtures/x/go.mod",
      "test/fixtures/../x/go.mod",
      "test/fixtures//x/go.mod",
      "test/fixtures/x/go.mod/",
      "test/fixtures/x/go.mod ",
      "test/fixtures/x/go.mod\t",
      "test/fixtures/x/go.sum",
      "test/fixtures/x/package-lock.json",
      "test\\fixtures\\x\\go.mod",
      "test/fixtures/[x]/go.mod",
      "test/fixtures/{x}/go.mod",
    ],
  };
  assert.deepEqual([...exemptManifestPaths(PROBLEM_INTAKE, registry)], []);
  assert.deepEqual(
    missingEcosystems(
      ["test/fixtures/**", "test/fixtures/x/go.mod", "test/fixtures/x/Cargo.toml"],
      DEPENDABOT,
      PROBLEM_INTAKE,
    ),
    ["cargo", "gomod"],
  );
  assert.deepEqual([...exemptManifestPaths(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: "a path" })], []);
  assert.deepEqual([...exemptManifestPaths(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: null })], []);
  assert.deepEqual([...exemptManifestPaths("not-a-repository", registry)], []);
  assert.deepEqual([...exemptManifestPaths(undefined, registry)], []);
});

test("B13: an ambiguous duplicate path exempts nothing", () => {
  const path = FIXTURES[0];
  assert.deepEqual([...exemptManifestPaths(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: [path, path] })], []);
});
