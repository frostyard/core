# 0097 — Give contributors their own guide

- **Status:** Accepted (2026-12-23) — amends ADR-0029 in part
- **Date:** 2026-12-23
- **Amends in part:** [ADR-0029](0029-acmm-conformance-via-canonical-aliases.md)

## Context

ADR-0029 satisfies the ACMM contributing-guide criterion (#26) by pointing
`CONTRIBUTING.md` at `AGENTS.md`. That directs prospective contributors
to a tool-facing manual, and GitHub's web view shows the symlink target
rather than the guide. Contributors need to know how to propose a change
and what review it needs, not how the repository configures its agents.

## Decision

Core keeps the public working agreement in a regular root
[CONTRIBUTING.md](../../CONTRIBUTING.md), discoverable from
[README.md](../../README.md) and [AGENTS.md](../../AGENTS.md).
The guide describes roles, not current staffing. Contributors describe
what changed and why, how they tested it, and what remains uncertain.
Maintainers handle levels, labels and internal records. Independent
assessment applies to the exact change and is not authority to merge or
publish. Repository-specific requirements still apply.

This amends ADR-0029 at four points:

- The opening alias rule and the `CONTRIBUTING.md` → `AGENTS.md` row
  no longer apply to #26: the agent manual is not canonical content for
  the contributor audience. The guide is core's canonical public
  contribution text, not a copy of the agent instructions.
- The alias table remains the registry **as amended**, without the
  `CONTRIBUTING.md` row for adopting repositories. The original record
  of the table is not rewritten.
- For #26 the web-rendering cost of a Markdown alias no longer applies.
  The statement that the gate fails on broken aliases still holds for
  actual symlinks; it does not verify the regular-file guide.
- The contingency that substitutes a real stub when an evaluator rejects
  an alias does not apply to #26. The regular guide does real work; it is
  neither a stub nor a second copy of canonical content.

The other ADR-0029 alias rows, real-directory criteria, treatment of
aliases in the docs index, coverage thresholds and guardrails stand.
[ADR-0002](0002-agent-portable-instruction-surface.md)'s canonical agent
surface and tool aliases are unchanged. The guide lives at the root,
outside the four indexed docs categories.

## Consequences

Core replaces the link itself, not its target, in the same change as the
alias inventory, discovery links and conformance guidance. Review of the
candidate verifies that the guide renders, is a regular file, does not
displace the agent manual, and that retained aliases have the same modes
and targets. The regular guide gets its own updates; the agent manual
links it rather than restating the agreement.

New conformance work uses a real guide. An existing repository adopts the
split in its own pull request, preserving working local guidance and
amending any local alias decision. A skill sync distributes guidance,
not changes to the consumer's root files, validator pins or policies.
This decision does not change branch protection, account roles, review
gates, delivery, required checks or merge and release authority.

## Alternatives considered

- **Retain the alias:** one text remains, but contributors still land in
  an agent manual rather than a contribution guide.
- **Replace it with a stub pointing at the manual:** GitHub can render it,
  but contributors still have to find the relevant rules in the manual.
- **Copy the manual into a regular file:** duplicates instructions and
  makes the two copies liable to drift.

## References

- Shapes: [shared skills](../design/shared-skills.md),
  [conformance skill](../../.agents/skills/frostyard-acmm-conformance/SKILL.md),
  [PR template](../../.github/pull_request_template.md)
- Builds on: [ADR-0002](0002-agent-portable-instruction-surface.md),
  [ADR-0029](0029-acmm-conformance-via-canonical-aliases.md),
  [ADR-0033](0033-link-maintenance-in-immutable-adrs.md)
