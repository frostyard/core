# 0093 — Exempt exact tracked fixture manifests from row B13

- **Status:** Accepted — approved by the maintainer, 2026-12-04
- **Date:** 2026-12-04
- **Amends in part:** [ADR-0071](0071-hold-every-code-repository-to-one-baseline.md)
  (item 13, Dependabot)
- **Amends in part:** [ADR-0089](0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md)
  (row B13 checks the manifest set)
- **Amends in part:** [ADR-0092](0092-check-baseline-row-b13-in-the-organization-gate.md)
  (the organization gate's B13 check)

## Context

- Row B13 of the [repository baseline](../specs/repository-baseline.md) needs
  1 Dependabot entry for each ecosystem with a manifest in the repository
  ([ADR-0071](0071-hold-every-code-repository-to-one-baseline.md) item 13).
  `missingEcosystems` in
  [scripts/lib/dependabot.mjs](../../scripts/lib/dependabot.mjs) finds those
  manifests by basename: `go.mod`, `package.json`, `Cargo.toml`, `Dockerfile`
  and `Containerfile`.
- frostyard/problem-intake tracks 5 such files as test input data, not as
  dependencies: its fixture builder
  (`test/fixtures/triage/build-sources.mjs`) copies them into synthetic
  release trees that the problem-report reader tests read. On 2026-12-04
  they are:
  - `test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/go.mod`
  - `test/fixtures/triage/repos/frostyard__chairlift/v0.15.0/go.mod`
  - `test/fixtures/triage/repos/frostyard__chairlift/v2.0.0/go.mod`
  - `test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/Cargo.toml`
  - `test/fixtures/triage/repos/frostyard__nsl/v0.9.3/app/src-tauri/Cargo.toml`
- The repository's `.github/dependabot.yml` covers `github-actions` and
  `npm`. The gate reports `B13: no entry for cargo` and
  `B13: no entry for gomod` for these 5 files
  ([problem-intake#43](https://github.com/frostyard/problem-intake/issues/43),
  [core#295](https://github.com/frostyard/core/issues/295)). A Dependabot
  version update to one of them would change a test input.
- A repository cannot declare its own exemption: the rule belongs to the
  baseline and to core's shared checker.
- A path alone does not identify the reviewed input. Replacement contents at
  the same path would inherit a path-only exemption, so the review covers the
  path and the Git blob ID of its contents. On 2026-12-04 the 5 files are
  regular tracked blobs in an untruncated tree.

## Decision

- **Core owns 1 exact registry.** The registry lives beside the shared
  matcher in
  [scripts/lib/b13-manifest-exemptions.mjs](../../scripts/lib/b13-manifest-exemptions.mjs).
  It maps an exact `OWNER/REPO` to a list of exact repository-relative
  manifest paths, each paired with its reviewed Git blob ID. The initial
  entry is `frostyard/problem-intake` with the 5 paths above and their live
  blob IDs.
- **Only an exact path and reviewed blob are exempt.** For a repository that
  the registry names, `missingEcosystems(files, dependabotText, repository)`
  skips a file only when its path and its blob ID both equal an entry
  exactly. A directory name, a basename, a prefix, a glob or any wildcard is
  not a match. An entry for 1 repository exempts nothing in another
  repository with the same path and blob. A caller that passes only paths,
  with no blob data, keeps counting every manifest.
- **The rest of row B13 is unchanged.** Every other tracked manifest stays
  in scope, including a build, runtime, test or shipping dependency under a
  test directory, and including another manifest beside an exempt path. The
  monthly schedule, 1 entry for each ecosystem, grouping, `group-by` and
  security-update rules do not change.
- **A malformed entry exempts nothing (fail closed).** A registry key is an
  exact `OWNER/REPO`. An entry is an exact normalized repository-relative
  POSIX path whose basename is 1 of `MANIFESTS`, paired with a full lowercase
  Git blob ID (40 or 64 hexadecimal characters). The path has no leading or
  trailing `/`, no `.` or `..` segment, no `\`, and no glob or wildcard
  character. A missing, changed or malformed blob ID exempts nothing, and a
  path listed twice for 1 repository is ambiguous and exempts nothing even
  when the 2 entries name different blob IDs. A call without a repository
  exempts nothing. A repository with no key exempts nothing.
- **The tree response carries the blob ID.** `fetchTreeFiles` reads `path`
  and `sha` from the existing recursive tree response, so both routes get
  the blob data from the request the B13 check already makes. No request is
  added.
- **1 source of truth for both routes.** `checkDependabot` passes its
  `owner/name` to `dependabotGaps`, so the organization gate and the
  `node scripts/check-fleet-conventions.mjs OWNER/REPO` route read the same
  registry. The check adds no GitHub request.
- **A new exemption is a core change with its exact path and blob ID.** No
  repository configuration, no discovery from a directory name, and no
  automatic exemption of a tree that looks like a fixture.

## Consequences

- Easier: frostyard/problem-intake passes row B13 without Dependabot
  entries for its synthetic release trees, and Dependabot does not update
  those test inputs.
- Easier: an owner and a reviewer see every exemption in 1 core file, keyed
  by repository, exact path and reviewed blob ID.
- Harder: a moved or renamed fixture manifest, or a Dependabot update that
  changes its contents, keeps the gap until the core registry pins the new
  path or blob ID. Unchanged bytes repurposed as an actual dependency must
  have the exemption removed before use, because a blob ID detects changes
  to contents, not how consumers use them.
- Existing callers that pass no repository, or pass paths without blob data,
  keep their current behavior: every manifest counts. Core's own B13 test and
  the other readers are unchanged.
- The check still reads `.github/dependabot.yml` and the repository tree as
  before; a malformed registry entry is not a finding of its own.

## Alternatives considered

- **Exempt a directory name or a glob such as `test/fixtures/**`:** hides a
  real test dependency under the same directory and cannot be reviewed per
  file.
- **Exempt an exact path without its blob ID:** replacement contents at the
  same path inherit the exemption without review.
- **A repository-local exemption file:** a repository would exempt itself,
  outside the baseline's authority.
- **An `ignore` entry in `dependabot.yml`:** Dependabot still needs the
  ecosystem entry, and the gate still sees the manifest.
- **Skip every test directory in the matcher:** reports no ecosystem for
  real dependencies kept under test paths, which row B13 keeps in scope.
- **No exemption:** frostyard/problem-intake carries a permanent false B13
  gap, or adds Dependabot entries whose updates break its tests.

## References

- Shapes: [spec: repository baseline](../specs/repository-baseline.md)
  (row B13), [design: quality loop](../design/quality-loop.md),
  [scripts/lib/dependabot.mjs](../../scripts/lib/dependabot.mjs),
  [scripts/lib/b13-manifest-exemptions.mjs](../../scripts/lib/b13-manifest-exemptions.mjs)
- Evidence: [problem-intake#43](https://github.com/frostyard/problem-intake/issues/43),
  [core#295](https://github.com/frostyard/core/issues/295)
- Builds on: [ADR-0071](0071-hold-every-code-repository-to-one-baseline.md),
  [ADR-0075](0075-batch-routine-pull-requests.md),
  [ADR-0083](0083-run-the-ci-gate-locally-as-make-ci.md),
  [ADR-0089](0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md),
  [ADR-0092](0092-check-baseline-row-b13-in-the-organization-gate.md)
