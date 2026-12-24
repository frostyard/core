# 0098 — Let tests serve as correction records

- **Status:** Accepted
- **Date:** 2026-12-24
- **Amends in part:** [ADR-0081](0081-store-each-correction-in-a-file-of-its-own.md)
- **Amended in part by:** [ADR-0099](0099-accept-corrected-wording-without-a-guard.md)

## Context

The quality loop requires a guard in the same pull request that fixes a
blocking review point. ADR-0081 describes a rule that also requires a
permanent correction record, even when the test already shows what broke.

## Decision

Keep the same-PR guard: prefer a test that fails without the fix, or add
an `AGENTS.md` rule when no test can catch it. The test is the record when
it guards the fix. Write a correction record only for a lesson worth
keeping that a test cannot catch, such as a judgment or a recurring
lesson across repositories. When a blocker warrants a record, add it in
the fixing PR with the review and PR as evidence and the rule as its
promotion target.

This amends ADR-0081 in part:

- Its Context describes a record for every blocker and an audit (Q1) that
  uses new records to find every guard. A record is no longer required for
  every blocker, and a record-only audit cannot verify every guard.
- Its Consequences say a guard and its record always appear together for
  review and audit. Only a blocker that warrants a record needs both.
- Its alternative of writing records after merge assumes review and audit
  need both artifacts for every guard. That reason applies only where a
  record is warranted; the guard still belongs in the fixing PR.

The rest of ADR-0081 stands: the folder, format, validators, baseline row
B2 and scripts stay as they are. Existing records stay untouched; the
existing one-time promotion rule is unchanged.

## Consequences

A reviewer checks the test or `AGENTS.md` rule in the diff. The records
alone no longer enumerate the review fixes. A test that guards code does
not replace a record needed to mark an older record as obsolete.

## Alternatives considered

- **Keep a record for every blocker:** duplicates what a regression test
  already proves.

## References

- Shapes: [quality loop](../design/quality-loop.md),
  [PR review rubric](../specs/pr-review-rubric.md),
  [corrections inbox](../../.memory/README.md), [AGENTS.md](../../AGENTS.md),
  [risk-paths skill](../../.agents/skills/frostyard-risk-paths/SKILL.md),
  [org ADRs](../org-adrs.md)
- Builds on: [ADR-0018](0018-org-wide-agent-instruction-and-knowledge-surfaces.md)
- Related: [ADR-0090](0090-scope-action-pins-and-check-them-repository-wide.md)
