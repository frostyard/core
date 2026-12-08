import assert from "node:assert/strict";
import test from "node:test";

import { B13_MANIFEST_EXEMPTIONS } from "../scripts/lib/b13-manifest-exemptions.mjs";
import { dependabotGaps, exemptManifestBlobs, missingEcosystems } from "../scripts/lib/dependabot.mjs";

const PROBLEM_INTAKE = "frostyard/problem-intake";
const FIXTURES = [
  {
    path: "test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/go.mod",
    sha: "eb0c7f4135d834ca87c85aa1addd1e892a227910",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__chairlift/v0.15.0/go.mod",
    sha: "eb0c7f4135d834ca87c85aa1addd1e892a227910",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__chairlift/v2.0.0/go.mod",
    sha: "d9a267609665c0f9418d0881204cd8d1d4b00a2f",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/Cargo.toml",
    sha: "ec924b2de5056546dad424fb42ff3afdeea7d86b",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__nsl/v0.9.3/app/src-tauri/Cargo.toml",
    sha: "ec924b2de5056546dad424fb42ff3afdeea7d86b",
  },
];
const PATHS = FIXTURES.map(({ path }) => path);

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

test("B13: the registry has one exact repository key and the approved path-to-blob pairs", () => {
  assert.deepEqual(Object.keys(B13_MANIFEST_EXEMPTIONS), [PROBLEM_INTAKE]);
  assert.deepEqual(B13_MANIFEST_EXEMPTIONS[PROBLEM_INTAKE], FIXTURES);
  assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE)], FIXTURES.map(({ path, sha }) => [path, sha]));
});

test("B13: the exact reviewed problem-intake snapshots add no Go or Cargo gap", () => {
  const files = [...FIXTURES, { path: "package.json" }];
  assert.deepEqual(missingEcosystems(files, DEPENDABOT, PROBLEM_INTAKE), []);
  assert.deepEqual(dependabotGaps(files, DEPENDABOT, PROBLEM_INTAKE), []);
});

test("B13: path-only callers still count every manifest", () => {
  assert.deepEqual(missingEcosystems([...PATHS, "package.json"], DEPENDABOT, PROBLEM_INTAKE), ["cargo", "gomod"]);
  assert.deepEqual(missingEcosystems([...PATHS, "package.json"], DEPENDABOT), ["cargo", "gomod"]);
});

test("B13: a blob object without a SHA is not exempt", () => {
  const files = [...FIXTURES.map(({ path }) => ({ path })), { path: "package.json" }];
  assert.deepEqual(missingEcosystems(files, DEPENDABOT, PROBLEM_INTAKE), ["cargo", "gomod"]);
});

test("B13: the same path with changed or missing contents is not exempt", () => {
  const goMod = FIXTURES[0];
  for (const file of [
    { path: goMod.path, sha: "0".repeat(40) },
    { path: goMod.path, sha: "not-a-sha" },
    { path: goMod.path },
  ]) {
    assert.deepEqual(
      missingEcosystems([file, { path: "package.json" }], DEPENDABOT, PROBLEM_INTAKE),
      ["gomod"],
      JSON.stringify(file),
    );
  }
});

test("B13: another repository with the same paths and blobs gets no exemption", () => {
  const files = [...FIXTURES, { path: "package.json" }];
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
      missingEcosystems([...FIXTURES, { path: "package.json" }, { path: extra }], DEPENDABOT, PROBLEM_INTAKE),
      expected,
      extra,
    );
  }
});

test("B13: a loose or malformed registry entry exempts nothing", () => {
  const sha = FIXTURES[0].sha;
  const registry = {
    [PROBLEM_INTAKE]: [
      { path: "test/fixtures/**", sha },
      { path: "test/fixtures/", sha },
      { path: "test/fixtures", sha },
      { path: "/test/fixtures/x/go.mod", sha },
      { path: "test/fixtures/../x/go.mod", sha },
      { path: "test/fixtures//x/go.mod", sha },
      { path: "test/fixtures/x/go.mod/", sha },
      { path: "test/fixtures/x/go.mod ", sha },
      { path: "test/fixtures/x/go.mod\t", sha },
      { path: "test/fixtures/x/go.sum", sha },
      { path: "test/fixtures/x/package-lock.json", sha },
      { path: "test\\fixtures\\x\\go.mod", sha },
      { path: "test/fixtures/[x]/go.mod", sha },
      { path: "test/fixtures/{x}/go.mod", sha },
      { path: "test/fixtures/x/go.mod", sha: "0".repeat(40) },
      { path: "test/fixtures/x/go.mod", sha: "not-a-sha" },
      { path: "test/fixtures/x/go.mod", sha: "EC924B2DE5056546DAD424FB42FF3AFDEEA7D86B" },
      { path: "test/fixtures/x/Cargo.toml" },
      "test/fixtures/x/go.mod",
      null,
    ],
  };
  assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, registry)], []);
  assert.deepEqual(
    missingEcosystems(
      ["test/fixtures/**", "test/fixtures/x/go.mod", "test/fixtures/x/Cargo.toml"],
      DEPENDABOT,
      PROBLEM_INTAKE,
    ),
    ["cargo", "gomod"],
  );
  assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: "a path" })], []);
  assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: null })], []);
  assert.deepEqual([...exemptManifestBlobs("not-a-repository", registry)], []);
  assert.deepEqual([...exemptManifestBlobs(undefined, registry)], []);
});

test("B13: an ambiguous duplicate path exempts nothing, also with differing SHAs", () => {
  const { path } = FIXTURES[0];
  for (const entries of [
    [FIXTURES[0], FIXTURES[0]],
    [FIXTURES[0], { path, sha: "0".repeat(40) }],
    [FIXTURES[0], { path }],
  ]) {
    assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: entries })], []);
  }
});

// The focused cases below isolate 1 invalid property at a time (ADR-0093: a
// malformed registry key or blob ID exempts nothing). Each negative has a
// lowercase, exact control at a different path or in its own registry, so the
// expected gap can only come from that property, not from a duplicate path,
// a missing key or another entry.

test("B13: a malformed repository key that exists in the registry exempts nothing", () => {
  const sha = FIXTURES[0].sha;
  const validPath = "test/fixtures/reviewed-key/go.mod";
  const malformedPath = "test/fixtures/malformed-key/go.mod";
  const registry = {
    [PROBLEM_INTAKE]: [{ path: validPath, sha }],
    [`${PROBLEM_INTAKE}/`]: [{ path: malformedPath, sha }],
  };
  // The malformed key is present, with an otherwise valid entry, and still
  // exempts nothing; the exact key beside it keeps its own exemption.
  assert.deepEqual([...exemptManifestBlobs(`${PROBLEM_INTAKE}/`, registry)], []);
  assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, registry)], [[validPath, sha]]);
  assert.deepEqual(
    missingEcosystems(
      [{ path: malformedPath, sha }, { path: "package.json" }],
      DEPENDABOT,
      `${PROBLEM_INTAKE}/`,
    ),
    ["gomod"],
  );
});

test("B13: an abbreviated blob ID at an otherwise valid entry exempts nothing", () => {
  const sha = FIXTURES[0].sha;
  const path = "test/fixtures/abbreviated-sha/go.mod";
  assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: [{ path, sha }] })], [[path, sha]]);
  for (const short of [7, 12, 39]) {
    const abbreviated = sha.slice(0, short);
    assert.deepEqual(
      [...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: [{ path, sha: abbreviated }] })],
      [],
      abbreviated,
    );
    assert.deepEqual(
      missingEcosystems([{ path, sha: abbreviated }, { path: "package.json" }], DEPENDABOT, PROBLEM_INTAKE),
      ["gomod"],
      abbreviated,
    );
  }
});

test("B13: an uppercase blob ID at an otherwise valid entry exempts nothing", () => {
  const path = "test/fixtures/uppercase-sha/Cargo.toml";
  const shas = [FIXTURES[0].sha, "a".repeat(64)];
  for (const sha of shas) {
    assert.deepEqual([...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: [{ path, sha }] })], [[path, sha]]);
    const uppercase = sha.toUpperCase();
    assert.deepEqual(
      [...exemptManifestBlobs(PROBLEM_INTAKE, { [PROBLEM_INTAKE]: [{ path, sha: uppercase }] })],
      [],
      uppercase,
    );
    assert.deepEqual(
      missingEcosystems([{ path, sha: uppercase }, { path: "package.json" }], DEPENDABOT, PROBLEM_INTAKE),
      ["cargo"],
      uppercase,
    );
  }
});
