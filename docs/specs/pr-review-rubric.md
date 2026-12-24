# Spec: PR review rubric

One paragraph: the checklist every frostyard/core pull-request review
applies. Consumers: human reviewers, the
[review runbook](../../.github/prompts/review.prompt.md), and the
[PR template](../../.github/pull_request_template.md), whose sections mirror
these checks. `docs/review-rubric.md` is a conformance alias for this file
([ADR-0029](../adr/0029-acmm-conformance-via-canonical-aliases.md)).

## Interface

Every review verifies each row; a PR merges only when all applicable rows
pass.

| Check | How to verify |
| --- | --- |
| Risk tier declared | PR body has a "Risk tier" section declaring the **highest applicable** tier — never lower ([ADR-0019](../adr/0019-governance-as-code-and-risk-tiers.md)). Docs/skills-only changes in this repo are tier 1 (the precedent set by `scripts/sync-skills.sh` PR bodies). Scale harmonization is open work ([core#13](https://github.com/frostyard/core/issues/13)) — cite the tier, don't invent a scale. |
| Docs housekeeping | New docs start from their category `TEMPLATE.md`, are indexed in [docs/README.md](../README.md), and cross-link in both directions. New significant decision ⇒ ADR first, in the same change. |
| ADR voice | ADRs (new or edited) state context, decision, and consequences as facts only — no narration of who asked, who was consulted, or how the author reached the decision ([ADR-0051](../adr/0051-adrs-state-facts-not-process.md)). That belongs in the PR description, not the ADR text. |
| Workflows least-privilege | Any new or changed workflow uses full 40-char SHA-pinned actions with a `# vX.Y.Z` comment (`# vX.Y` when upstream's release tags have 2 parts, [ADR-0090](../adr/0090-scope-action-pins-and-check-them-repository-wide.md)), top-level `permissions: {}` (except core's reusable `pr-triage.yml`, whose calling jobs grant its token: [ADR-0086](../adr/0086-let-each-pr-triage-caller-grant-the-triage-token.md)), and `persist-credentials: false` ([ADR-0021](../adr/0021-sha-pinned-actions-and-least-privilege-ci.md)). |
| Docs-integrity gate green | `node scripts/check-docs.mjs` passes: every doc indexed, every relative link resolving, every symlink alias intact (thresholds in `.coverage-thresholds.json`). |
| Scaffold suite green | If `.agents/skills/frostyard-docs-site/**` changed: `node --test .agents/skills/frostyard-docs-site/tests/*.test.mjs` passes (CI runs it either way). |
| Hand-written readers tested | A new or changed script or test that reads Markdown, YAML or another text format by hand (no real parser) has 1 test case for each input shape that [AGENTS.md](../../AGENTS.md) lists for that format and for every file (fences, code spans, comments, quoting, folded blocks, CR, BOM, empty file, no final newline), and a fix for a reported gap tests the whole class of input. |
| Pin tests read the pin | A new or changed test or check that guards an action pin (a `uses:` value) reads the pin from the workflow and asserts its properties (40-hex commit SHA, version comment, 1 SHA for each action, permissions); it compares no real action pin with a SHA written in the test, and a mutation test takes the pin it edits from the copy. A PR that removes a literal SHA has or adds a repository-wide check of the version comment and of 1 SHA for each action. A synthetic fixture may hold any SHA; container image digests and hash pins of vendored core files are not action pins and may stay literal ([ADR-0088](../adr/0088-read-the-action-pin-in-workflow-tests-never-hard-code-it.md), [ADR-0090](../adr/0090-scope-action-pins-and-check-them-repository-wide.md)). |
| Blocker has a guard | A PR that fixes a blocking review point (cross-review, owner review, or a human) adds, in the same PR, a test that fails without the fix (preferred) or an `AGENTS.md` rule when no test can catch it. A fix that only corrects wording in a document needs no guard ([ADR-0099](../adr/0099-accept-corrected-wording-without-a-guard.md)). The test is the record. Add a correction record only for a lesson worth keeping that a test cannot catch. When a blocker warrants a record, add it in the same PR with `evidence` naming the PR and review and `promoted_to` naming the rule, or empty for a wording fix without one ([quality loop](../design/quality-loop.md), Learn station; [ADR-0098](../adr/0098-let-tests-serve-as-correction-records.md)). `node scripts/check-corrections.mjs --base origin/main` passes. |
| Agent limits respected | The PR was not merged, approved, or released by the agent that authored it ([ADR-0019](../adr/0019-governance-as-code-and-risk-tiers.md)); mechanically backed by `.claude/settings.json`. |
| Boundary respected | Content belongs to core (org-wide shared material) — nothing repo-specific, no secrets, no personal data (AGENTS.md "Repository boundary"). |

## Rules

- Each check is independently verifiable from the PR diff plus the commands
  named in its row — a review MUST NOT rely on out-of-band context.
- Rubric changes ride with the artifact that enforces them (the gate script,
  the workflow, or the template) in the same PR.
- The org squash-merges: the review covers the squashed result, not
  intermediate commits.

## References

- Rationale: [ADR-0019](../adr/0019-governance-as-code-and-risk-tiers.md),
  [ADR-0029](../adr/0029-acmm-conformance-via-canonical-aliases.md),
  [ADR-0051](../adr/0051-adrs-state-facts-not-process.md),
  [ADR-0018](../adr/0018-org-wide-agent-instruction-and-knowledge-surfaces.md),
  [ADR-0088](../adr/0088-read-the-action-pin-in-workflow-tests-never-hard-code-it.md),
  [ADR-0090](../adr/0090-scope-action-pins-and-check-them-repository-wide.md)
- Context: [design/quality-loop.md](../design/quality-loop.md)
