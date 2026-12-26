# Spec: Repository baseline

The exact checklist of what every frostyard code repository carries
([ADR-0071](../adr/0071-hold-every-code-repository-to-one-baseline.md)).
The weekly conformance sweep reads this spec at core's `origin/main` and
checks each repository it sweeps against every row that applies; a row
that fails is a `sweep` finding with the row's ID in its key. Owners and
reviewers use the same rows. The organization gate
(`npm run check:fleet`) stays narrower: it checks the presence part of B4
(ADR-0043 and ADR-0044), row B12 and the mechanical part of row B19
([ADR-0083](../adr/0083-run-the-ci-gate-locally-as-make-ci.md)), and row
B20 ([ADR-0091](../adr/0091-run-no-claude-code-action-in-frostyard-workflows.md)),
and row B13 ([ADR-0092](../adr/0092-check-baseline-row-b13-in-the-organization-gate.md)),
for the enabled repositories or for the `OWNER/REPO` arguments it gets.

## Interface

Each row has an ID (`B1` to `B20`), the rule, its source, and a read-only
check. Run each check in a clone of the repository at the commit you read
(`git ls-tree`, `git show <commit>:<path>`, or `gh api`); nothing writes.

| ID | Item | Rule | Source | Check |
| --- | --- | --- | --- | --- |
| B1 | Instruction surface | `AGENTS.md` is a regular file. `CLAUDE.md`, `GEMINI.md`, `.cursorrules` and `.github/copilot-instructions.md` are committed relative symlinks to it. | [ADR-0018](../adr/0018-org-wide-agent-instruction-and-knowledge-surfaces.md), [ADR-0029](../adr/0029-acmm-conformance-via-canonical-aliases.md) | `git ls-tree <commit> AGENTS.md CLAUDE.md GEMINI.md .cursorrules .github/copilot-instructions.md`: mode `100644` for `AGENTS.md`, mode `120000` for the others, and each link target resolves to `AGENTS.md`. |
| B2 | Corrections inbox | `.memory/corrections/` exists (a `.gitkeep` is enough) and each file passes core's `scripts/check-corrections.mjs`: 1 record per file, with exactly `date`, `scope`, `correction`, `evidence`, `promoted_to`, in canonical form. The folder is the only corrections store: the single-file form of ADR-0018 is retired (ADR-0081). | [ADR-0018](../adr/0018-org-wide-agent-instruction-and-knowledge-surfaces.md), [ADR-0081](../adr/0081-store-each-correction-in-a-file-of-its-own.md) | `git ls-tree -r --name-only <commit> .memory/corrections/` lists the records (or only `.gitkeep`); core's `scripts/check-corrections.mjs` passes on a checkout of the commit and prints `ok   corrections: N records` (`0 records` with only `.gitkeep`), not the legacy-form line. |
| B3 | Docs shape | `docs/README.md`, `docs/adr/`, `docs/design/`, `docs/specs/`, `docs/plans/`, each category with its `TEMPLATE.md`, and `docs/org-adrs.md` that lists the core ADRs that bind the repository. | [ADR-0025](../adr/0025-consolidate-repository-docs-into-docs.md) | The paths are in the tree; `docs/README.md` links `org-adrs.md`. |
| B4 | Make gate and tool pins | The root `Makefile` has the targets `verify`, `check` and `ci`; `ci` runs `verify`. `mise.toml` and `mise.lock` are at the root. | [ADR-0043](../adr/0043-pin-repository-tools-in-mise-and-name-the-verify-gate.md), [ADR-0044](../adr/0044-expose-the-make-gate-triad-in-every-repository.md), [ADR-0038](../adr/0038-scope-the-test-name-filter-to-chairlift.md) | `git show <commit>:Makefile` has a rule for each of the 3 targets, and `git ls-tree --name-only <commit> mise.toml mise.lock` prints both names. |
| B5 | Pinned, least-privilege actions | Every `uses:` in `.github/workflows/` is a 40-character commit SHA with a version comment; each workflow has top-level `permissions: {}` or read-only permissions; checkouts set `persist-credentials: false`. Core's reusable `pr-triage.yml` is the 1 exception to the top-level permission rule: it sets no permissions, and each job that calls it grants its token ([ADR-0086](../adr/0086-let-each-pr-triage-caller-grant-the-triage-token.md)). | [ADR-0021](../adr/0021-sha-pinned-actions-and-least-privilege-ci.md) | `git grep -nE 'uses: [^ ]+@' <commit> -- .github/workflows` shows no tag or branch ref (local `./` actions excepted). |
| B6 | Risk paths | `.github/risk-paths.json` (the risk-paths spec format) and a workflow that calls core's `pr-triage.yml` (or, until the repository moves, the older `risk-paths.yml`) exist. In a repository that releases or deploys, the list covers its release and deploy workflows, signing, install scripts and privileged helpers. | [ADR-0068](../adr/0068-label-pull-requests-that-touch-high-risk-paths.md), [risk-paths spec](risk-paths.md) | The file and a workflow that calls core's `pr-triage.yml` (or, until the repository moves, the older `risk-paths.yml`) are in the tree. When the repository has a release workflow, a deploy workflow or tags, each release or deploy workflow path matches a listed glob. |
| B7 | PR template | `.github/pull_request_template.md` exists and has a risk tier section. | [ADR-0019](../adr/0019-governance-as-code-and-risk-tiers.md) | The file is in the tree and has a heading that contains `Risk tier`. |
| B8 | svu versions | A released Go repository has `.svu.yml` (never `.svu.yaml`) and a `bump` target that tags with `svu next`. | [ADR-0012](../adr/0012-svu-versioning-and-rolling-dev-prerelease.md), [ADR-0053](../adr/0053-name-the-svu-config-svu-yml.md) | The repository has `go.mod` and a release workflow: then `.svu.yml` is in the tree, `.svu.yaml` is not, and the `Makefile` calls `svu`. |
| B9 | Tool documentation home | A user-facing tool has 1 user documentation home: its own documentation site built from its tree, a centrally authored full guide on frostyard.org (a dedicated page under `src/content/docs/docs/` in frostyard/frostyard-org covering at least installation and updates), or a published full guide on frostyard.org verified against the enrolled product's immutable released revision. A product-owned full guide covers installation, updates and success indicators. `README.md` links the qualifying home. A landing page can point to a qualifying own-site manual, which remains the home. A new standalone site uses ADR-0070's layout. | [ADR-0070](../adr/0070-build-tool-docs-sites-with-materialx-on-github-pages.md), [ADR-0084](../adr/0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md), [ADR-0094](../adr/0094-recognize-released-product-owned-guides.md) | Follow the [B9 sweep check](#b9-sweep-check) for the documentation home linked from `git show <commit>:README.md`. |
| B10 | License | A public repository has `LICENSE`: MIT, or GPL-3.0 where the repository inherits it or already uses it. | ADR-0071 | `gh api repos/frostyard/<repo> --jq .license.spdx_id` is `MIT` or `GPL-3.0`, and `LICENSE` is in the tree. Not a finding: an existing GPL-3.0 license, a file-level SPDX header that differs from the root `LICENSE`, or an upstream notice on a vendored file. |
| B11 | Go toolchain | `go.mod` has `go 1.<minor>.<patch>` with the minor named in the `frostyard-go-repo` skill's "Fleet toolchain" section; `mise.toml` pins the golangci-lint version named there; no other file pins a different golangci-lint version. | ADR-0071, [ADR-0043](../adr/0043-pin-repository-tools-in-mise-and-name-the-verify-gate.md), [frostyard-go-repo](../../.agents/skills/frostyard-go-repo/SKILL.md#fleet-toolchain) | Compare `git show <commit>:go.mod`, `git show <commit>:mise.toml` and `git grep -n 'golangci-lint' <commit> -- Makefile .github/workflows` with the skill at core's `origin/main`. |
| B12 | CI entry | `.github/workflows/ci.yml` runs `make ci` on pull requests: in 1 job, or as separate jobs that together run each prerequisite of `ci` and each command of its recipe. A job can run a prerequisite as `make <target>` or, if the prerequisite has no recipe, split it across a matrix that runs each of its component targets exactly once. | ADR-0071, [ADR-0073](../adr/0073-let-ci-run-the-make-ci-targets-as-separate-jobs.md), [ADR-0083](../adr/0083-run-the-ci-gate-locally-as-make-ci.md), [ADR-0095](../adr/0095-recognize-static-matrix-splits-in-ci.md) | The file is in the tree and runs on `pull_request`. Only the commands of `run:` steps that count toward [gate coverage](#b12-gate-coverage) are compared, not comments or step names. A `run:` command is `make ci`; or compare the steps with `git show <commit>:Makefile`: each `ci` prerequisite has a literal `make <target>` call (extra variables allowed; `make a b` runs both targets) or a split matrix step as described below, and each `ci` recipe command (blank lines and comments do not end the recipe) is exactly a `run:` command. A part of `make ci` that no job runs is the finding. A `test.yml` that runs `make ci` is a low-severity finding: rename it only with another change, and keep its job names. |
| B13 | Dependabot | `.github/dependabot.yml` has an entry for `github-actions` and an entry for each other Dependabot ecosystem with a manifest in the repository (`gomod` for `go.mod`, `npm` for `package.json`, `cargo` for `Cargo.toml`, `docker` for a `Dockerfile` or `Containerfile`). An exact tracked manifest path and its reviewed Git blob ID that [ADR-0093](../adr/0093-exempt-exact-tracked-fixture-manifests-from-row-b13.md) lists for that repository as reviewed synthetic input data is not a manifest for this row. Every build, runtime, test or shipping dependency stays in scope, even under a test directory; only an exact, repository-qualified path with the reviewed blob ID is exempt, with no directory, basename, glob or wildcard match, and unchanged bytes repurposed as an actual dependency must have the exemption removed before use. Each `package-ecosystem` value appears in exactly 1 entry: manifests of 1 ecosystem in several directories go in that entry's `directories` list. Each entry's `schedule` holds only `interval: monthly` (no `day`, `time`, `timezone` or `cronjob`), so GitHub runs it on the 1st of the month at a time it picks for the file. Each entry has a `groups` entry with exactly 1 group, whose `patterns` is `["*"]` and which has no `group-by`, so it makes at most 1 version-update pull request for each run; that group has no `applies-to: security-updates`, so security updates stay ungrouped and immediate. | ADR-0071, [ADR-0075](../adr/0075-batch-routine-pull-requests.md), [ADR-0089](../adr/0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md), [ADR-0093](../adr/0093-exempt-exact-tracked-fixture-manifests-from-row-b13.md) | Compare the `package-ecosystem` values with the manifests in `git ls-tree -r <commit>` (path and blob ID), except where both the exact path and the blob ID match an entry that ADR-0093's core registry lists for that repository; a caller with only paths and no blob IDs counts every manifest. `site/requirements.txt` needs no entry. In `git show <commit>:.github/dependabot.yml`, each `package-ecosystem` entry has `groups` with exactly 1 group, whose `patterns` is `["*"]` (a flow list, or a block list with the 1 item `- "*"`) and which has no `applies-to: security-updates`. An entry without that 1 group, or with a second group beside it, is the finding. An entry whose `schedule` is not exactly `interval: monthly`, a group with `group-by`, and a `package-ecosystem` value in 2 or more entries, are findings too. A file whose entries cannot be read is a finding (core's `ungroupedEntries` reads the groups this way and `entryGaps` the schedule, `group-by` and entry count, both in `scripts/lib/dependabot.mjs`, and both fail closed). From a core checkout at `origin/main`, run `npm ci` first. Then `node scripts/check-fleet-conventions.mjs frostyard/<repo>` prints no `B13:` part; it reads the default branch, not `<commit>`, and fails a missing file, a tree it cannot read and a truncated tree listing. |
| B14 | Security policy | `SECURITY.md` (at the root or in `.github/`) names GitHub private vulnerability reporting for the repository and says which versions get fixes. | ADR-0071, [ADR-0040](../adr/0040-publish-the-repository-settings-contract.md) | The file is in the tree and links `https://github.com/frostyard/<repo>/security`. |
| B15 | No CODEOWNERS | No `CODEOWNERS` file at the root, in `.github/` or in `docs/`. | ADR-0071 | `git ls-tree <commit> CODEOWNERS .github/CODEOWNERS docs/CODEOWNERS` prints nothing. |
| B16 | No leftover agent-framework trees | None of `docs/superpowers/`, `.planning/`, `.cursor/rules/`, `.gaai/`, `yeti/` or `cairn/` at the root. `.claude/` holds only `settings.json`, `skills` and `session-summary.md`. | ADR-0071, [ADR-0025](../adr/0025-consolidate-repository-docs-into-docs.md), [ADR-0029](../adr/0029-acmm-conformance-via-canonical-aliases.md) | `git ls-tree --name-only <commit> docs/superpowers .planning .cursor/rules .gaai yeti cairn` prints nothing, and `git ls-tree --name-only <commit> .claude/` prints no other name. Skill payloads under `.agents/skills/` are not the root. |
| B17 | README | The root `README.md` follows the [README spec](readme.md) for the kind that its marker declares: rules R1 to R12 (kind marker, title and lead, status line, documentation line, badges, the kind's sections, `Develop` and `Where to go next`, at most 1000 words, nothing that belongs in `docs/`). | [ADR-0072](../adr/0072-write-every-readme-to-one-standard.md) | From a core checkout at `origin/main`: `node .agents/skills/frostyard-readme/scripts/check-readme.mjs --ref <commit> <clone>` prints `ok`. Each `FAIL R<n>` line is 1 part of the finding. |
| B18 | Required status checks | The default branch has at least 1 required status check. The names cover the repository's acceptance gate and meet rules N1 to N5 of ADR-0076; the row checks presence only. | [ADR-0076](../adr/0076-require-status-checks-on-every-default-branch.md) | `gh api repos/frostyard/<repo>/rules/branches/<default branch> --jq '[.[]\|select(.type=="required_status_checks")\|.parameters.required_status_checks[]]\|length'` prints a number greater than 0. It counts check entries from every ruleset that applies, not rules. `node scripts/required-checks-survey.mjs frostyard/<repo>` in a core checkout shows the names. |
| B19 | Local CI gate | `make ci` runs every check that `ci.yml` runs on pull requests, lint and format included; only a check that needs network access or a credential when it runs (a vulnerability database, a GitHub API read, a package install inside the test) stays outside it, in a job of its own. No workflow that runs on pull requests runs a lint or format check that `make ci` does not run. `AGENTS.md` names `make ci` as the command to run before a push. | [ADR-0083](../adr/0083-run-the-ci-gate-locally-as-make-ci.md) | From a core checkout at `origin/main`, run `npm ci` first. Then `node scripts/check-fleet-conventions.mjs frostyard/<repo>` prints no `B19:` part (each `B19:` part is 1 part of the finding; its `B12:` parts belong to row B12). It reads the default branch, not `<commit>`. Then compare each other `run:` command of `ci.yml` with what `make ci` runs: a check outside `make ci` that needs neither network access nor a credential is the judgment part of the finding. |
| B20 | No Claude Code action | No file under `.github/workflows/` or `.github/actions/` uses `anthropics/claude-code-action` or `anthropics/claude-code-base-action`: not as a step, a job's reusable workflow or a composite action's step, at any ref. A fork or mirror under the same repository name counts. The AI review of a pull request is pocketd's cross-review. | [ADR-0091](../adr/0091-run-no-claude-code-action-in-frostyard-workflows.md) | From a core checkout at `origin/main`, run `npm ci` first. Then `node scripts/check-fleet-conventions.mjs frostyard/<repo>` prints no `claude-code-action:` part; each part names the file and its `uses:` value. It reads the default branch, not `<commit>`. At a commit: `git grep -niE 'claude-code(-base)?-action' <commit> -- .github/workflows .github/actions` and read each hit. A `uses:` value that names either repository (any case, quoted or not, under any owner) is the finding; a comment, a step name, a `run:` text or a Markdown file is not. A YAML file that does not parse and names the action is a finding (core's `claudeActionGaps` in `scripts/lib/fleet-conventions.mjs` reads it this way and fails closed). |

## B12 gate coverage

A job or step that is statically skipped on `pull_request`, or whose
failure is statically allowed by `continue-on-error`, does not cover any
part of `make ci`. The checker recognizes boolean literals and direct
`==` or `!=` comparisons between `github.event_name` and an event name,
with or without `${{ }}`. It does not evaluate other Actions expressions
or model runtime state such as the results of earlier jobs or steps.

## B12 split matrix steps

A split target is a `ci` prerequisite with no recipe and a static list of
component targets. In the same job, declare one axis under
`strategy.matrix` as a literal list of simple shard names (no `include`,
`exclude`, or generated values). Bind a job-level environment variable with
`env: V: ${{ matrix.k }}`, where `k` is that axis. An unconditional `run:`
step uses a simple `make` command with one target containing `$V` or `${V}`,
for example `make "race-$SHARD"`. Do not override the variable in that step.

Each value must name or reach exactly one declared component through the
Makefile, and every component must be covered once. A missing, extra or
duplicate shard, or a variable the checker cannot resolve from that job's
matrix, does not cover the split target. The same job and step coverage
checks apply as for literal `make` commands. The checker does not
recognize components supplied by a Make variable, or a step such as
`make "race-${{ matrix.shard }}"` that interpolates the matrix value directly
instead of using the job-level `env` binding.

## B9 sweep check

Read the documentation line with `git show <commit>:README.md`. Record the
repository, the swept commit and the link it names. Fetch the README target
and follow HTTP redirects. Record the final canonical URL and response.
The public home must return a final HTTP 200. Read the page at that URL
and verify the applicable home.

- **Own site.** Inspect the swept tree for its documentation source and
  generator configuration (for example `site/properdocs.yml`, `mkdocs.yml`
  or an Astro configuration). The public manual must be reachable. If a
  frostyard.org landing page links that manual, follow its manual link to
  confirm it reaches the same home. The README points to the manual.
  For an existing site in another layout, the generator, workflow, host and
  URL pattern can vary. A new site added after ADR-0084 uses ADR-0070's
  layout with `site/properdocs.yml`, `site/content/`, `site/requirements.in`,
  hashed `site/requirements.txt`, `make site`, `make site-serve` and
  `.github/workflows/site.yml` with strict PR builds and deployment to GitHub
  Pages from `main`. For a site in that layout, check the `--hash=` entries,
  the `properdocs build --strict` recipe and the workflow.
- **Centrally authored guide.** Find its page in
  `src/content/docs/docs/` in frostyard/frostyard-org. For example,
  `gh api 'repos/frostyard/frostyard-org/contents/src/content/docs/docs/<section>/<page>.md?ref=<site-commit>'`
  retrieves the source at an exact commit. Record that source and verify
  installation and update sections in the source and on the public guide
  reached from the README (for example, `https://frostyard.org/docs/<section>/<page>/`).
- **Released product-owned guide.**
  1. Verify active registration in the website allowlist at the website
     revision serving the guide, or cite an authoritative versioned public
     record showing the same registration for that served revision. Match the
     repository, registered content path, public URL prefix, full-guide
     page role and applicable supported release line. See the site's
     [Source and review](https://github.com/frostyard/frostyard-org/blob/main/docs/design/product-owned-pages.md#source-and-review)
     design. The rollout matrix records intent. Missing or mismatched
     registration evidence fails the product-owned case.
  2. Verify that the shipped revision qualifies under the applicable
     release selector and the
     [publication and install evidence contract](https://github.com/frostyard/frostyard-org/blob/main/docs/specs/product-pages.md#evidence-for-release-and-install-claims).
     Record the source repository, release, full source commit SHA, and links
     to the release and the registered page source at that commit. A draft,
     prerelease, preview or unreleased source does not qualify.
  3. Cite public, versioned evidence tying the canonical route actually
     served to that repository, release and SHA. A release observation can
     identify the published route and revision. A reachable URL or release
     tag alone is insufficient. Missing or mismatched publication evidence
     fails the product-owned case. Verify installation, updates and visible
     success indicators in both the released source and the served guide.

File a B9 finding when the README fails to link a qualifying home. Record the
missing or mismatched evidence, or the missing guide content, alongside the
observed URL and swept commit. During rollout, check a still-working legacy
home by its own rule. A landing page alone fails the full-guide case.

### B9 worked verification cases

These are offline examples. URLs and release labels stand in for the public
records the sweep would cite.

| Evidence in the example | Sweep result |
| --- | --- |
| README links `https://frostyard.org/example/`, which returns 200. The active allowlist at the served website revision records the repository, `website/`, `/example/`, full-guide role and supported stable v2 line. The selected stable v2 release resolves to the registered guide's exact commit. A versioned publication record ties that repository, release and commit to the URL. The source and page give install and update steps and an expected version check. | Pass as a released product-owned full guide. |
| README links to a page that returns 200. The product has a stable release and appears in the proposed rollout matrix, but the served revision has no active registration for it. Neither legacy home qualifies. | Fail B9. |
| README links the public manual. Its source and `mkdocs.yml` are in the tool tree. The frostyard.org landing page links to that same reachable manual. | Pass as an own site. |
| README links a 200 landing page with an HTML link to a qualifying own-site manual. Following that link reaches the manual, but the README documentation link itself ends at the landing page. The landing page has no full guide. | Fail B9. Point the README to the manual. |
| README links the frostyard.org landing page. It answers 200 and describes the tool but has no qualifying manual or install and update instructions. | Fail B9. |
| README links a reachable product route, and the full guide exists on the default branch and in a preview. The candidate is a draft, and no public record ties the served route to a qualifying released commit. There is no qualifying fallback. | Fail B9. |
| README links a reachable standalone manual with `site/properdocs.yml` and the source, lock, targets and workflow of ADR-0070. | Pass as an own site. |
| README still links the reachable central guide during rollout. Its website repository source and rendered page include installation and update sections. | Pass as a centrally authored full guide. |

## Rules

- A code repository is a non-archived repository in the frostyard
  organization that is not a fork. Every row applies to it unless the
  table below exempts it.
- Exemptions:

  | Repository | Rows that do not apply | Why |
  | --- | --- | --- |
  | hotedge, Logomenu, incus | all | forks that follow their upstream |
  | frostyard-org | B3, B8, B9, B11 | a website, not a tool; it links to tool sites |
  | homebrew-tap | B3, B8, B9, B11 | Homebrew formulae only |
  | clix, std, snowkit | B9 | libraries: pkg.go.dev documents them |
  | lab | B9 | its Astro site is a QA dashboard, not tool documentation |
  | snosi | B9 | OS images, not a tool: frostyard.org documents the images and their sysexts ([ADR-0080](../adr/0080-document-the-snosi-images-on-frostyard-org.md)) |
  | caddyscope | B18 | no owner; inactive |

- An archived repository is not a code repository: no row applies to it,
  and it needs no exemption. frostyard/first-setup (archived) and
  frostyard/frostyard-ai (archived on 2026-11-09) are out of scope.

- Row B19 outside the baseline: ADR-0083 also holds the bketelsen
  repositories fleet, trimlights, truenas-mcp, pi-pocket-team,
  pi-pocket-dune and agentic-template to row B19. The sweep does not read
  them; their owners run `npm ci` first in a core checkout, then
  `node scripts/check-fleet-conventions.mjs bketelsen/<repo>`.

- Row B18 outside the baseline: ADR-0076 also holds the bketelsen
  repositories fleet, trimlights, truenas-mcp, pi-pocket-team,
  pi-pocket-dune and agentic-template, and incus, to required status
  checks. The sweep does not read them; a survey with
  `node scripts/required-checks-survey.mjs` every 30 days does. ADR-0076
  exempts these repositories from required status checks:

  | Repository | Why |
  | --- | --- |
  | frostyard/hotedge, frostyard/Logomenu | GNOME Shell extension forks; no CI job on pull requests, 2 and 3 merged pull requests |
  | bketelsen/pi-pocket | a fork that tracks its upstream; no CI job on pull requests, 3 merged pull requests |
  | frostyard/caddyscope | no owner; inactive |
  | bketelsen/homewiki | commits go straight to `main`; no pull requests to gate |

  ADR-0076 also exempts frostyard/frostyard-ai. It is archived since
  2026-11-09, so it takes no pull requests, and it is outside the sweep
  and the 30-day survey.

- The release and deploy part of B6 applies only to a repository that
  releases or deploys; B8 and B11 only
  to a repository with `go.mod`; B9 only to a user-facing tool (a
  repository that ships a command, an application or a service that people
  install); B10 only to a public repository.
- A finding names the row ID, quotes the row's rule, and shows the check's
  output at a named commit. The sweep's key for it is
  `<repo>/baseline-<ID>` (for example `updex/baseline-B13`).
- A row that conflicts with a repository's own accepted ADR is a
  "conflict" finding that quotes the applicable row's rule, the core
  organization ADR that governs that rule, and the repository's accepted
  ADR; the sweep does not choose between them. The governing ADR varies
  with the rule, and the finding names it rather than a fixed ADR.
- A new row, or a change to a row's rule, comes with a new or amending ADR
  in core.

## References

- Rationale: [ADR-0071](../adr/0071-hold-every-code-repository-to-one-baseline.md),
  [ADR-0070](../adr/0070-build-tool-docs-sites-with-materialx-on-github-pages.md),
  [ADR-0072](../adr/0072-write-every-readme-to-one-standard.md),
  [ADR-0073](../adr/0073-let-ci-run-the-make-ci-targets-as-separate-jobs.md) (row B12),
  [ADR-0075](../adr/0075-batch-routine-pull-requests.md) (row B13),
  [ADR-0089](../adr/0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md) (row B13, monthly and 1 entry for each ecosystem),
  [ADR-0076](../adr/0076-require-status-checks-on-every-default-branch.md) (row B18),
  [ADR-0080](../adr/0080-document-the-snosi-images-on-frostyard-org.md) (snosi, row B9),
  [ADR-0084](../adr/0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md) (row B9, the docs home),
  [ADR-0081](../adr/0081-store-each-correction-in-a-file-of-its-own.md) (row B2),
  [ADR-0083](../adr/0083-run-the-ci-gate-locally-as-make-ci.md) (row B19, and row B12 in the organization gate)
  [ADR-0091](../adr/0091-run-no-claude-code-action-in-frostyard-workflows.md) (row B20),
  [ADR-0092](../adr/0092-check-baseline-row-b13-in-the-organization-gate.md) (row B13 in the organization gate)
  [ADR-0093](../adr/0093-exempt-exact-tracked-fixture-manifests-from-row-b13.md) (row B13, exact fixture path and blob ID)
- Rationale for the released guide case: [ADR-0094](../adr/0094-recognize-released-product-owned-guides.md)
- Row B17's contract: [spec: README](readme.md)
- Context: [design: quality loop](../design/quality-loop.md)
