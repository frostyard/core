# 0096 — Cancel a rolling dev release only from a run that publishes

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

The block stays at the top level with the group `goreleaser-nightly`. Where the
publishing job has a condition, `cancel-in-progress` is that same test, so only
a run that publishes cancels the run in progress. A workflow that publishes
after a push to `main` uses:

```yaml
concurrency:
  group: goreleaser-nightly
  cancel-in-progress: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' }}

jobs:
  snapshot:
    if: ${{ github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push' }}
```

The job's `if` and the value of `cancel-in-progress` change together. A
workflow whose publishing job has no condition keeps
`cancel-in-progress: true`.

This replaces the exact block in the decision of ADR-0034. The rest of that
ADR stands.

## Consequences

- A run that will be skipped waits for the publication in progress instead of
  cancelling it.
- GitHub keeps at most one pending run in a group, and a newer run replaces it
  whatever the value of `cancel-in-progress`. A publishing run is pending while
  the run that it cancels stops. A skipped run that arrives in that time
  replaces it, and no snapshot is published until the next run that publishes.
- The block is no longer a literal that every repository copies unchanged: the
  expression follows the trigger of the workflow.
- Each repository that publishes a `dev` release changes its workflow and any
  test that fixes the old value.

## Alternatives considered

- **Move the group to the publishing job:** GitHub's documentation does not
  state whether a skipped job joins a job-level group.
- **Give each skipped run its own group:** this also keeps a skipped run from
  replacing a pending publication, but the group name becomes an expression
  instead of the literal that ADR-0034 chose for recognition and audit.
- **Keep `cancel-in-progress: true` for every run:** a run that publishes
  nothing can then leave the `dev` release partly updated.

## References

- Builds on:
  [ADR-0012](0012-svu-versioning-and-rolling-dev-prerelease.md)
- Amends: [ADR-0034](0034-cancel-stale-rolling-dev-releases.md)
- Shapes: the
  [frostyard-go-repo skill](../../.agents/skills/frostyard-go-repo/SKILL.md)
- GitHub documentation:
  [Control the concurrency of workflows and jobs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
