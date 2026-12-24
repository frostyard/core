# 0099 — Accept corrected wording without a guard

- **Status:** Accepted
- **Date:** 2026-12-24
- **Amends in part:** [ADR-0098](0098-let-tests-serve-as-correction-records.md)

## Context

ADR-0098 requires a guard in the pull request that fixes a blocking review
point: a test, or an `AGENTS.md` rule when no test can catch it. For a wrong
or missing sentence in a document, a test rarely fits. The guard then becomes
an `AGENTS.md` rule that protects 1 sentence, and agent instructions grow with
each review.

## Decision

A fix that only corrects wording in a document needs no guard. The corrected
wording is enough.

A false or wrong statement in a document still blocks. A fix in code, a
script, a workflow or a setting still adds its guard in the same pull request,
also when the pull request changes documents too.

This amends the Decision of ADR-0098 in part. Its rule for correction records
stands.

## Consequences

Agent instructions do not gain a rule for each corrected sentence. A later
edit can bring the same wrong wording back, and only review can catch it.

## Alternatives considered

- **Keep a guard for every blocker:** makes agent instructions longer to
  protect single sentences.
- **Treat wrong wording as a note:** lets false instructions merge.

## References

- Shapes: [quality loop](../design/quality-loop.md),
  [PR review rubric](../specs/pr-review-rubric.md),
  [corrections inbox](../../.memory/README.md), [AGENTS.md](../../AGENTS.md),
  [org ADRs](../org-adrs.md)
