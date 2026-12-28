# 0102 — Retire the `ai-fix-requested` issue handoff (amends ADR-0020, ADR-0041 and ADR-0091 in part)

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

The `ai-fix-requested` label routes an issue to the Copilot coding agent in
repositories with a local handoff workflow. The label is not a bug or docs
classification. The workflow can also be dispatched directly, and some
issue triage rules can add the label without a maintainer applying it.

## Decision

Frostyard repositories no longer send issues to the Copilot coding agent
through this handoff. Remove the workflows (including any manual dispatch),
the triage and label rules that add `ai-fix-requested`, and the live docs
and tests specific to the handoff. Keep ordinary bug and documentation
labels. Once a repository's workflow and label rules are gone, an owner
removes the retired label from GitHub. Remove a handoff-only secret once no
workflow in its scope reads it; a shared secret stays in place until its
last reader is gone.

This changes these earlier statements:

- [ADR-0020](0020-ai-automation-trust-boundaries.md): the label is no longer
  the standard issue trigger. The `COPILOT_ASSIGNMENT_TOKEN` name, ban on
  aliases, user-scoped token requirement and missing-token error no longer
  specify a live workflow. The `ai-fix-requested` comment marker is a
  historical example; the idempotence rule is unchanged. The consequence
  about uniform secret errors and a shared rollout document for this
  handoff no longer applies.
- [ADR-0041](0041-retire-copilot-review-apply-where-snowcat-gates-review.md):
  the issue handoff and its token rules do not stay, even when a human
  applies the label and the issue would otherwise be a bounded ask. A
  review still does not dispatch an automated Copilot fix.
- [ADR-0091](0091-run-no-claude-code-action-in-frostyard-workflows.md):
  the issue handoff is no longer an example of AI automation that stays.
  Its statement that no part of ADR-0020 changes describes its own
  decision; the handoff-specific parts of ADR-0020 now change as listed
  above.

Everything else in those decisions stands. Trust boundaries still apply
to the automation that remains, including Copilot review requests; the
Claude Code action ban and its check are unchanged.

## Consequences

- Maintainers triage and assign issues without this label-driven handoff.
- Core's local CI guards against restoring the retired label or token to
  its GitHub configuration. It does not fail another repository's checks
  while that repository removes its own flow.
- Core's reusable PR triage workflow is separate from the issue handoff.
  Its callers do not need to change pins or permissions for this decision.

## Alternatives considered

- **Keep a maintainer-only or manual dispatch:** this would retain the
  workflow and its token even though issue triage no longer uses the handoff.

## References

- Shapes: [design/quality-loop.md](../design/quality-loop.md)
- Amends in part: [ADR-0020](0020-ai-automation-trust-boundaries.md),
  [ADR-0041](0041-retire-copilot-review-apply-where-snowcat-gates-review.md),
  [ADR-0091](0091-run-no-claude-code-action-in-frostyard-workflows.md)
