# 0092 — Check baseline row B13 in the organization gate

- **Status:** Accepted
- **Date:** 2026-11-29
- **Amends in part:** [ADR-0071](0071-hold-every-code-repository-to-one-baseline.md)
  (who finds a row B13 gap)
- **Amends in part:** [ADR-0075](0075-batch-routine-pull-requests.md)
  (where `ungroupedEntries` lives)
- **Amends in part:** [ADR-0089](0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md)
  (where `entryGaps` lives)

## Context

- Row B13 of the [repository baseline](../specs/repository-baseline.md)
  sets the shape of `.github/dependabot.yml`: 1 entry for `github-actions`
  and 1 entry for each other ecosystem with a manifest in the tree
  ([ADR-0071](0071-hold-every-code-repository-to-one-baseline.md) item 13),
  exactly 1 group with `patterns: ["*"]` and no
  `applies-to: security-updates` in each entry
  ([ADR-0075](0075-batch-routine-pull-requests.md)), a `schedule` of only
  `interval: monthly`, each `package-ecosystem` value in exactly 1 entry,
  and no `group-by`
  ([ADR-0089](0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md)).
- 3 readers implement the row: `missingEcosystems` (the manifests of the
  file list against the `package-ecosystem` values), `ungroupedEntries`
  (the groups, line-based) and `entryGaps` (the schedule, `group-by` and the
  entry count, with the `yaml` parser). Each fails closed on a file it
  cannot read. On 2026-11-29 they live in core's test file
  `test/repository-baseline.test.mjs`, which holds core's own file to them.
  Other repositories are checked only by the weekly conformance sweep.
- The organization gate (`npm run check:fleet`, CI's required
  `fleet-conventions` job) reads the default branch of each
  `fleet_state: enabled` repository, or of each `OWNER/REPO` it gets, over
  the GitHub API. It checks the presence part of row B4, rows B12 and B19
  ([ADR-0083](0083-run-the-ci-gate-locally-as-make-ci.md)) and row B20
  ([ADR-0091](0091-run-no-claude-code-action-in-frostyard-workflows.md)).
- The 3 readers need 2 inputs: the text of `.github/dependabot.yml` (the
  contents API) and the paths of the files in the tree (the git trees API
  with `recursive=1`). GitHub truncates a recursive tree listing above
  100,000 entries or 7 MB and then sets `truncated: true`.
- On 2026-11-29 the default branches of the 7 enabled repositories (clix
  `c93d1ad`, core `f99acfd`, firn `d0a7f07`, frostmarks `a76fc44`, hearth
  `5087cea`, std `a71677e`, updex `ef00f3a`) have 16 entries in all, and the
  3 readers find no gap in any of them. firn merged its last entries into
  the ADR-0089 shape in firn#178 on 2026-11-29.

## Decision

- **The organization gate checks row B13.** For each repository it reads,
  `npm run check:fleet` fetches `.github/dependabot.yml` from the default
  branch and the file list of `git/trees/HEAD?recursive=1` (the paths of the
  `blob` entries), and adds 1 failure part that starts with `B13:` for each
  gap of `dependabotGaps`. It fails closed:
  - a missing `.github/dependabot.yml` is the gap
    `B13: .github/dependabot.yml missing`;
  - a tree request that fails, a tree listing that is not readable, and a
    truncated tree listing fail the repository;
  - a file that the readers cannot read is the gap
    `B13: (unparsed) updates`.
- **The readers move to `scripts/lib/dependabot.mjs`.** The module exports
  `MANIFESTS`, `missingEcosystems`, `ungroupedEntries` and `entryGaps` with
  their results unchanged, and `dependabotGaps(files, dependabotText)`,
  which joins the 3 results as text: `no entry for <ecosystem>`,
  `<ecosystem> <directory>: not exactly 1 ["*"] group`, and the items of
  `entryGaps`, with `(unparsed) updates` once. `test/repository-baseline.test.mjs`
  imports and re-exports the 3 readers, and still holds core's own file to
  them.
- **The rule does not change.** Row B13 keeps the shape that ADR-0071,
  ADR-0075 and ADR-0089 give it. This ADR changes where a gap is found,
  not what a gap is.
- **This ADR amends ADR-0071 in part.** These statements of ADR-0071 are no
  longer true:
  - "Conformance is found by the weekly sweep": for row B13 in the enabled
    repositories, core's `fleet-conventions` job also finds a gap, on each
    core CI run. The sweep still finds it in the other repositories.
  - The reason given for rejecting "a mechanical organization gate for
    every item" names "ecosystems present" as an item that needs judgment:
    the gate now checks the ecosystems of the manifests that `MANIFESTS`
    maps (`go.mod`, `package.json`, `Cargo.toml`, `Dockerfile`,
    `Containerfile`). The rejection stays: most items still need judgment,
    and an ecosystem with another manifest stays a sweep check.
- **This ADR amends ADR-0075 in part.** "`ungroupedEntries` in core's
  `test/repository-baseline.test.mjs` holds core's own file to it" is no
  longer exact: the function lives in `scripts/lib/dependabot.mjs`, and the
  test file re-exports it and holds core's file to it.
- **This ADR amends ADR-0089 in part.** "`entryGaps` in core's
  `test/repository-baseline.test.mjs` holds core's own file to them" is no
  longer exact in the same way: the function lives in
  `scripts/lib/dependabot.mjs`.
- Everything else in ADR-0071, ADR-0075 and ADR-0089 stands.

## Consequences

- Easier: a change on an enabled repository's default branch that breaks
  row B13 (a weekly entry, a second group, a second entry for 1 ecosystem,
  a new manifest with no entry) shows on the next core CI run, not at the
  next weekly sweep.
- Easier: an owner checks any repository before the sweep does, with
  `node scripts/check-fleet-conventions.mjs OWNER/REPO`.
- Harder: `fleet-conventions` is a required check of core, so a B13 gap on
  an enabled repository blocks core's pull requests until the repository
  is fixed, as a B4, B12, B19 or B20 gap already does.
- Harder: a repository whose own accepted ADR needs a second entry for 1
  ecosystem (a "conflict" finding of the sweep) fails the gate while it is
  enabled; the row or the repository's `fleet_state` changes first.
- Each run makes 2 more GitHub API requests for each repository (the file
  and the tree): 14 for the 7 enabled repositories.
- The gate sees what is merged on a default branch. A pull request that
  breaks the row in its repository is seen after the merge; the
  repository's own review and checks cover it before.
- `ungroupedEntries` stays a line reader. The gate inherits its limits,
  and a flow mapping it cannot read fails closed as `(unparsed) updates`.
- The repositories that are not enabled are checked only by the weekly
  sweep or by an explicit `OWNER/REPO` run, as for the other rows of the
  gate.

## Alternatives considered

- **Keep row B13 a sweep-only check:** a gap stays unseen for up to 1
  week, and its finding costs a sweep issue that the gate would have shown
  on the next core run.
- **A Dependabot check in each repository's own CI:** 1 copy for each
  repository drifts from the row, and a repository without the copy is not
  checked. A local check beside the gate stays allowed, as lodge's
  `internal/workflowcheck` is.
- **Run the gate's B13 part on every code repository in core's CI:** a gap
  in a repository that is not enabled would turn core's required job red
  for a repository that has not taken on the gate.
- **Rewrite `ungroupedEntries` with the `yaml` parser first:** changes the
  results of a reader that core's test and the sweep use, in the same
  change that makes it a required check. It can come in a change of its
  own.

## References

- Shapes: [spec: repository baseline](../specs/repository-baseline.md)
  (row B13 and the gate's scope), [design: quality loop](../design/quality-loop.md),
  [scripts/lib/dependabot.mjs](../../scripts/lib/dependabot.mjs),
  [scripts/lib/fleet-conventions.mjs](../../scripts/lib/fleet-conventions.mjs)
- Builds on: [ADR-0071](0071-hold-every-code-repository-to-one-baseline.md),
  [ADR-0075](0075-batch-routine-pull-requests.md),
  [ADR-0089](0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md),
  [ADR-0083](0083-run-the-ci-gate-locally-as-make-ci.md),
  [ADR-0091](0091-run-no-claude-code-action-in-frostyard-workflows.md)
- Related: [ADR-0043](0043-pin-repository-tools-in-mise-and-name-the-verify-gate.md)
  (the organization gate)
- Amended in part by: [ADR-0093](0093-exempt-exact-tracked-fixture-manifests-from-row-b13.md)
  (row B13: an exact tracked fixture manifest path may be exempt)
