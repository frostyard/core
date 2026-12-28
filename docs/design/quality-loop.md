# Quality loop

Living document. Rationale:
[ADR-0018](../adr/0018-org-wide-agent-instruction-and-knowledge-surfaces.md),
[ADR-0019](../adr/0019-governance-as-code-and-risk-tiers.md),
[ADR-0029](../adr/0029-acmm-conformance-via-canonical-aliases.md),
[ADR-0068](../adr/0068-label-pull-requests-that-touch-high-risk-paths.md).
Contracts: [specs/pr-review-rubric.md](../specs/pr-review-rubric.md),
[specs/pr-acceptance-metric.md](../specs/pr-acceptance-metric.md),
[specs/risk-paths.md](../specs/risk-paths.md).
`docs/quality.md` is a conformance alias for this file (ADR-0029).

## Overview

How change quality is proposed, gated, observed, and learned from in this
repo. One loop, five stations:

```
PR template ──► review rubric ──► CI gates ──► corrections ──► promotion
(risk tier)     (spec)            (ci.yml)     (.memory/)      (AGENTS.md,
     ▲                                                          docs, skills)
     └────────────── acceptance metric (spec) observes the stream ─────────┘
```

## Design

- **Declare** — [.github/pull_request_template.md](../../.github/pull_request_template.md)
  makes every PR state its risk tier (highest applicable, never lower —
  ADR-0019) and walk the docs-housekeeping checklist.
- **Flag risk paths** — each repository gives its paths a level from L1
  to L4 in `.github/risk-paths.json`; core's reusable workflow labels each
  PR `level:L1` to `level:L4` (the strictest changed path, with org floors
  for keys, secrets and workflows) and adds `risk:high` at L1 and L2; the
  level tells the accountable owner how much of the diff to read, and
  `risk:high` routes the PR to the owner's review
  ([ADR-0068](../adr/0068-label-pull-requests-that-touch-high-risk-paths.md),
  [ADR-0078](../adr/0078-sort-pull-requests-by-levels-l1-to-l4.md),
  [risk paths spec](../specs/risk-paths.md)). The same workflow removes
  `ready-for-human` when the head moves after the label or CI is not green
  ([ADR-0077](../adr/0077-bind-ready-for-human-to-the-head-commit.md),
  [PR triage spec](../specs/pr-triage.md)).
- **Review** — the [PR review rubric](../specs/pr-review-rubric.md) is the
  contract a review applies; the
  [review runbook](../../.github/prompts/review.prompt.md) is its task-shaped
  form for agents.
- **Gate** — [.github/workflows/ci.yml](../../.github/workflows/ci.yml)
  (ADR-0021-compliant) runs two jobs on every PR:
  - *docs-gate*: `node scripts/check-docs.mjs` checks docs-index coverage,
    relative-link integrity, and symlink resolution against
    [.coverage-thresholds.json](../../.coverage-thresholds.json) — all 1.0,
    `never_relax: true` (the ADR-0019 guardrail: the loop may tighten, never
    loosen). This is the coverage gate for a repo whose product is docs.
  - *scaffold-e2e*: the docs-site scaffold suite
    (`.agents/skills/frostyard-docs-site/tests/`, aliased at
    `tests/e2e/scaffold-tests`) — installs the hash-locked requirements and
    builds the real site with `properdocs build --strict` (ProperDocs +
    MaterialX), then asserts on the final `dist/` output.
- **Gate (fleet repositories)** — every enabled repository pins its
  tools in `mise.toml`/`mise.lock`, requires them
  (no "skipping"), and exposes `make verify` (non-mutating; what a
  read-only reviewer runs), `make check` (developer, may format), and
  `make ci` (ADR-0022's gate, which calls `verify`)
  ([ADR-0043](../adr/0043-pin-repository-tools-in-mise-and-name-the-verify-gate.md)),
  exposed as the same three `make` targets in every repository whatever
  its language
  ([ADR-0044](../adr/0044-expose-the-make-gate-triad-in-every-repository.md));
  the organization gate checks presence, never versions, via
  `scripts/check-fleet-conventions.mjs` (`npm run check:fleet`) and CI's
  `fleet-conventions` job.
- **Local CI gate (every code repository)** — `make ci` is the 1 local
  entry point to the CI gate
  ([ADR-0083](../adr/0083-run-the-ci-gate-locally-as-make-ci.md)): it runs
  every check that `ci.yml` runs on pull requests, lint and format
  included, apart from checks that need network access or a credential;
  no pull-request workflow lints or formats outside it; and `AGENTS.md`
  names it. The organization gate checks the mechanical part (baseline
  rows B12 and B19) with the readers in `scripts/lib/ci-gate.mjs`, and
  row B20 (no `claude-code-action` in a workflow or action,
  [ADR-0091](../adr/0091-run-no-claude-code-action-in-frostyard-workflows.md)),
  and row B13 (the Dependabot shape, with the readers in
  `scripts/lib/dependabot.mjs`,
  [ADR-0092](../adr/0092-check-baseline-row-b13-in-the-organization-gate.md);
  an exact tracked manifest path and its reviewed Git blob ID that
  [ADR-0093](../adr/0093-exempt-exact-tracked-fixture-manifests-from-row-b13.md)
  lists for the repository are not a dependency, a path-only caller counts
  every manifest, unchanged bytes repurposed as an actual dependency must
  lose the exemption, and every other manifest stays in scope);
  with
  `OWNER/REPO` arguments, `node scripts/check-fleet-conventions.mjs`
  checks the named repositories, including repositories outside the
  enabled set. Run `npm ci` first in the core checkout. The B13 check
  reads the Dependabot file and then the repository's git tree: up to 2
  GitHub API requests for a repository that has the file, and a missing
  file ends the check before the tree request. Under ADR-0092 the gate is
  mechanical: with no `OWNER/REPO` argument it reads the default branch
  of every enabled repository and fails on a row B13 gap even when the
  repository's accepted ADR conflicts with the row. When B13 conflicts
  with a repository's own accepted ADR, for example a repository ADR
  that requires a second Dependabot entry for 1 ecosystem where ADR-0089
  allows exactly 1, the weekly conformance sweep files a "conflict"
  finding that quotes the applicable B13 rule, the organization ADR that
  governs it, and the repository's accepted ADR; it does not adjudicate
  the conflict
  ([repository baseline](../specs/repository-baseline.md#rules)).
  - **Rollouts.** A change rolled out to many repositories runs
    `make ci` in each clone before it pushes there. A pass in 1
    repository proves nothing for another, and a push that CI fails costs
    a second push and a cancelled run.
- **Sweep (every code repository)** — the
  [repository baseline](../specs/repository-baseline.md) lists, as rows
  `B1` to `B20`, what every frostyard code repository carries
  ([ADR-0071](../adr/0071-hold-every-code-repository-to-one-baseline.md)),
  including the tool documentation home
  ([ADR-0070](../adr/0070-build-tool-docs-sites-with-materialx-on-github-pages.md),
  [ADR-0084](../adr/0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md),
  [ADR-0094](../adr/0094-recognize-released-product-owned-guides.md)),
  the fleet Go and golangci-lint versions, and the README
  ([ADR-0072](../adr/0072-write-every-readme-to-one-standard.md),
  [README spec](../specs/readme.md)), and the required status checks on
  the default branch
  ([ADR-0076](../adr/0076-require-status-checks-on-every-default-branch.md);
  the settings step for each repository is in the
  [PR triage rollout runbook](pr-triage-rollout.md)).
  The weekly conformance sweep
  reads it at core's `origin/main` and files one `sweep` issue for each
  failed row. Owners fix the gaps in normal work. For a released product-owned
  guide, use the [B9 sweep check](../specs/repository-baseline.md#b9-sweep-check)
  to record the README link, release, source revision and public evidence for
  the canonical URL. B9 runs in the weekly sweep. The organization gate
  continues to run the checks listed above.
- **Learn** — corrections land in
  [.memory/corrections/](../../.memory/README.md), 1 file for each record
  (five-field schema, ADR-0018, [ADR-0081](../adr/0081-store-each-correction-in-a-file-of-its-own.md)),
  and are promoted into `AGENTS.md`, docs, or skills; promotion is the only
  sanctioned duplication. `scripts/check-corrections.mjs`
  (`npm run check:corrections`, part of `make verify`) validates every
  record; with `--base <ref>` it also checks that no record is removed,
  renamed or changed (the only allowed change is an empty `promoted_to`
  that is filled), and that the retired single-file form does not come
  back. `scripts/new-correction.mjs` writes 1 record file in canonical
  form.
  - **Blocker to guard.** When a review (cross-review, owner review, or a
    human) finds a blocking point, the PR that fixes it also adds a guard in
    the same PR: a targeted test that fails without the fix (preferred), or
    an `AGENTS.md` rule when no test can catch it. A fix that only corrects
    wording in a document needs no guard
    ([ADR-0099](../adr/0099-accept-corrected-wording-without-a-guard.md)).
    The test is the record.
    Add a file under `.memory/corrections/` only for a lesson worth keeping
    that a test cannot catch (for example, a judgment or a recurring lesson
    across repositories). When a blocker warrants a record, add it in the
    same PR: `evidence` names the PR and review, and `promoted_to` names
    the rule, or stays empty for a wording fix without one ([ADR-0098](../adr/0098-let-tests-serve-as-correction-records.md)).
  - **Lessons live in the repository.** A lesson about one repository goes
    into that repository by PR — a test, an `AGENTS.md` rule, or a
    corrections record — so other agents, other tools, and humans see it.
    Agent-private memory keeps only an agent's role, its owner's
    preferences, lessons that span repositories, and facts of one machine.
  - **Weekly promotion.** Each week (the Friday hygiene line) each owner runs
    `node scripts/corrections-report.mjs --root ~/projects --ref origin/main`
    against its local checkouts, after a `git fetch` in each. With `--ref` it
    reads the `.memory/corrections/` records at that ref, once per clone,
    so a record on an unmerged branch, an uncommitted edit, or a second
    worktree is not counted; a checkout that has records but not the ref is listed as
    unreadable. Without `--ref` it reads the working trees. It reads only
    and lists, per repository, the records with an empty `promoted_to`
    (each with its `source` path; the lines of the old one-file form in line
    order, then the record files in file-name byte order, not by date),
    and the scopes that repeat (2 or more
    records in 1 repository, or 1 scope in 2 or more repositories). A repeat in 1
    repository becomes an `AGENTS.md` rule or a test; a repeat across
    repositories becomes a core skill or ADR; the owner then fills
    `promoted_to` by PR.
- **Enforce mechanically** — [.claude/settings.json](../../.claude/settings.json)
  denies the ADR-0019 forbidden acts at the tool layer: merging PRs
  (`gh pr merge`), approving own work (`gh pr review --approve`), publishing
  releases (`gh release`), and pushing to `main`; session state lives in
  [.claude/session-summary.md](../../.claude/session-summary.md) (ADR-0025).
- **Observe** — the [PR acceptance metric](../specs/pr-acceptance-metric.md)
  summarizes the stream; it informs, never gates. Its revert rule and its
  escaped-defect count (PRs reverted, or named as fixed, within 7 days of
  merge) are computed by `scripts/pr-outcomes.mjs`, read-only. The weekly
  [flaky-test scan](../specs/flaky-test-scan.md)
  (`scripts/flaky-scan.mjs`) finds Actions jobs that failed and then passed
  on the same SHA, files 1 issue per flaky test in the repository where it
  ran, and records rerun counts for the fleet metrics.

## Issue triage

The `ai-fix-requested` issue handoff is retired
([ADR-0102](../adr/0102-retire-the-ai-fix-requested-issue-handoff.md)).
Keep ordinary bug and documentation labels for classifying issues. Core has
no handoff workflow and does not create or apply the retired label. The
[`make ci` guard](../../test/retired-issue-handoff.test.mjs) checks core's
committed workflow and label configuration, not GitHub settings or other
repositories. Removing a leftover GitHub label is an owner step, separate
from merging the code change.

## Operational notes

Re-run every gate locally before pushing:

```
node scripts/check-docs.mjs
node --test .agents/skills/frostyard-docs-site/tests/*.test.mjs
```

Failure modes: a broken alias or missing index line fails docs-gate (fix the
canonical target or the index, never the alias); scaffold-e2e failures mean
the scaffold payload regressed — fix before merge, since consuming repos
copy it as-is.

## References

- Rationale: [ADR-0018](../adr/0018-org-wide-agent-instruction-and-knowledge-surfaces.md),
  [ADR-0019](../adr/0019-governance-as-code-and-risk-tiers.md),
  [ADR-0021](../adr/0021-sha-pinned-actions-and-least-privilege-ci.md),
  [ADR-0029](../adr/0029-acmm-conformance-via-canonical-aliases.md),
  [ADR-0068](../adr/0068-label-pull-requests-that-touch-high-risk-paths.md),
  [ADR-0043](../adr/0043-pin-repository-tools-in-mise-and-name-the-verify-gate.md),
  [ADR-0044](../adr/0044-expose-the-make-gate-triad-in-every-repository.md),
  [ADR-0070](../adr/0070-build-tool-docs-sites-with-materialx-on-github-pages.md),
  [ADR-0071](../adr/0071-hold-every-code-repository-to-one-baseline.md),
  [ADR-0072](../adr/0072-write-every-readme-to-one-standard.md),
  [ADR-0077](../adr/0077-bind-ready-for-human-to-the-head-commit.md),
  [ADR-0078](../adr/0078-sort-pull-requests-by-levels-l1-to-l4.md),
  [ADR-0081](../adr/0081-store-each-correction-in-a-file-of-its-own.md),
  [ADR-0083](../adr/0083-run-the-ci-gate-locally-as-make-ci.md),
  [ADR-0084](../adr/0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md)
- Contracts: [specs/pr-review-rubric.md](../specs/pr-review-rubric.md),
  [specs/pr-acceptance-metric.md](../specs/pr-acceptance-metric.md),
  [specs/risk-paths.md](../specs/risk-paths.md),
  [specs/pr-triage.md](../specs/pr-triage.md),
  [specs/flaky-test-scan.md](../specs/flaky-test-scan.md),
  [specs/repository-baseline.md](../specs/repository-baseline.md),
  [specs/readme.md](../specs/readme.md)
- Built in: the 2026-08-12 ACMM conformance PR
  (closes [core#22–#41](https://github.com/frostyard/core/issues/22))
