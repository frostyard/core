# 0096 — Keep runs that fail the publishing test out of the group

- **Status:** Accepted; amends [ADR-0034](0034-cancel-stale-rolling-dev-releases.md) in part
- **Date:** 2026-12-14

## Context

[ADR-0034](0034-cancel-stale-rolling-dev-releases.md) requires one top-level
concurrency block with `cancel-in-progress: true` in every workflow that
publishes the rolling GoReleaser `dev` release.

A snapshot workflow that starts on `workflow_run` starts after every completed
run of the test workflow that its filters match, including a failed one. A
condition on the publishing job then skips the job. A top-level concurrency
group applies to the whole run, so GitHub evaluates it before that condition:
a run that publishes nothing still joins the group and, with
`cancel-in-progress: true`, cancels a publication in progress.

## Decision

The block stays at the top level with `cancel-in-progress: true`. Where the
publishing job has a condition on values that are known when the run starts,
the `group` expression applies that same test: a run that passes it joins
`goreleaser-nightly`, and a run that fails it gets a group of its own. A
workflow that publishes after a push to `main` uses:

```yaml
concurrency:
  group: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' && 'goreleaser-nightly' || format('snapshot-skipped-{0}', github.run_id) }}
  cancel-in-progress: true

jobs:
  snapshot:
    if: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' }}
```

The job's `if` and the test in `group` change together. A workflow whose
publishing job has no condition keeps the literal group
`goreleaser-nightly`.

The rule covers only what the top-level `group` expression can read, which is
the `github`, `inputs` and `vars` contexts. It does not cover a result that
exists only after the run starts, such as the outcome of a job that the
publishing job needs.

This replaces the exact block in the decision of ADR-0034 and narrows 2 of its
consequences: that publication selects the newest tested `main` commit, and
that the newest run repairs a partly changed `dev` release. The rest of that
ADR stands.

## Consequences

- A run that fails the test at its start neither cancels the publication in
  progress nor replaces a pending one.
- A run that joins `goreleaser-nightly` and then skips its publishing job, for
  example because a job that it needs failed, still cancels or replaces a
  publication.
- The 2 narrowed consequences of ADR-0034 hold only when the newest run in
  `goreleaser-nightly` publishes. A run that cancels a publication and then
  skips its publishing job leaves that commit unpublished and can leave the
  `dev` release partly changed until the next run that publishes.
- The block is no longer a literal that every repository copies unchanged: the
  expression follows the trigger of the workflow.
- Each repository that publishes a `dev` release changes its workflow and any
  test that fixes the old value.

## Alternatives considered

- **Make only `cancel-in-progress` conditional:** a skipped run then waits, but
  GitHub keeps at most one pending run in a group. A skipped run that arrives
  while a publishing run is pending replaces it, and no snapshot is published
  until the next run that publishes.
- **Move the group to the publishing job:** GitHub's documentation does not
  state whether a skipped job joins a job-level group.
- **Keep one literal group for every run:** a run that publishes nothing can
  then cancel a publication and leave the `dev` release partly updated.

## References

- Builds on:
  [ADR-0012](0012-svu-versioning-and-rolling-dev-prerelease.md)
- Amends: [ADR-0034](0034-cancel-stale-rolling-dev-releases.md)
- Shapes: the
  [frostyard-go-repo skill](../../.agents/skills/frostyard-go-repo/SKILL.md)
- GitHub documentation:
  [Control the concurrency of workflows and jobs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
