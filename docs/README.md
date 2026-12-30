# Documentation

Docs are split by the question they answer:

| Directory | Question | Contents |
| --- | --- | --- |
| [adr/](adr/) | **Why** did we choose this? | Architecture Decision Records — semantically immutable once accepted; link-only maintenance follows [ADR-0033](adr/0033-link-maintenance-in-immutable-adrs.md) |
| [design/](design/) | **How** does it fit together? | Living documents describing the current architecture |
| [specs/](specs/) | **What exactly** is the contract? | Precise, testable interface definitions |
| [plans/](plans/) | **When/in what order** do we build? | Roadmaps and phase plans; updated as work lands |

[Tenets](tenets.md) sit above the four categories: they guide decisions that
no ADR, spec, or plan covers yet.

[Org ADRs in core](org-adrs.md) says which of these ADRs bind core itself, and
which baseline rows do not apply here.

## Index

### Decisions (ADRs)

- [0001 — Record architecture decisions](adr/0001-record-architecture-decisions.md)
- [0002 — Agent-portable instruction surface](adr/0002-agent-portable-instruction-surface.md)
- [0003 — Record image provenance in /usr/share/frostyard](adr/0003-image-provenance-in-usr-share-frostyard.md)
- [0004 — Product-namespaced filesystem paths, split by lifetime tier](adr/0004-product-namespaced-filesystem-tiers.md)
- [0005 — Transport discrimination by marker file and /run update-state contract](adr/0005-native-ab-marker-and-update-state-files.md)
- [0006 — OS artifact versions are 14-digit UTC timestamps](adr/0006-os-artifact-versions-are-utc-timestamps.md)
- [0007 — The Frostyard sysext filename pattern and derived versions](adr/0007-frostyard-sysext-filename-pattern.md)
- [0008 — Sysext distribution layout and update contract](adr/0008-sysext-distribution-and-update-contract.md) *(index truncation resolved by [0032](adr/0032-incremental-sysext-indexes-are-exhaustive.md))*
- [0009 — repository.frostyard.org is the single artifact origin](adr/0009-single-artifact-origin-repository-frostyard-org.md)
- [0010 — Publish packages through the shared repogen action](adr/0010-publish-packages-via-repogen-to-r2.md)
- [0011 — Distro packages are named frostyard-&lt;tool&gt;](adr/0011-frostyard-prefixed-package-names.md)
- [0012 — svu-derived versions, make bump, and the rolling dev prerelease](adr/0012-svu-versioning-and-rolling-dev-prerelease.md)
- [0013 — Component releases trigger image rebuilds via repository_dispatch](adr/0013-release-fanout-via-repository-dispatch.md) *(superseded by 0056)*
- [0014 — One GPG repository key, baked into images](adr/0014-single-gpg-trust-root.md)
- [0015 — os-release is the image identity surface](adr/0015-os-release-image-identity.md)
- [0016 — Reverse-DNS org.frostyard.* identifiers](adr/0016-reverse-dns-org-frostyard-identifiers.md)
- [0017 — io.snosi.* OCI capability labels and the mechanics QA tier](adr/0017-io-snosi-capability-labels-and-mechanics-tier.md)
- [0018 — Org-wide agent instruction and knowledge surfaces](adr/0018-org-wide-agent-instruction-and-knowledge-surfaces.md)
- [0019 — Repository governance as machine-readable policy with risk tiers](adr/0019-governance-as-code-and-risk-tiers.md)
- [0020 — Trust boundaries for AI automation in CI](adr/0020-ai-automation-trust-boundaries.md)
- [0021 — SHA-pinned actions and least-privilege CI workflows](adr/0021-sha-pinned-actions-and-least-privilege-ci.md)
- [0022 — make ci is the canonical gate; TestI* is reserved](adr/0022-make-ci-gate-and-test-naming-filter.md)
- [0023 — External downloads are version-pinned and checksum-verified](adr/0023-verified-pinned-downloads.md)
- [0024 — Rename the AI-facing docs directory from yeti/ to cairn/](adr/0024-rename-ai-docs-directory-to-cairn.md) *(superseded by 0025)*
- [0025 — One docs/ tree per repository, in core's four-category shape](adr/0025-consolidate-repository-docs-into-docs.md)
- [0026 — Distribute core agent skills to repos via sync PRs from core](adr/0026-distribute-core-skills-via-sync-prs.md)
- [0027 — Retire fisherman; firn is the frostyard bootc installer](adr/0027-retire-fisherman-superseded-by-firn.md)
- [0028 — Retire snosi-install; firn is the frostyard A/B installer](adr/0028-retire-snosi-install-superseded-by-firn.md)
- [0029 — ACMM conformance via canonical aliases](adr/0029-acmm-conformance-via-canonical-aliases.md) *(amended in part by [0097](adr/0097-give-contributors-their-own-guide.md))*
- [0030 — Shipped systemd units never use RequiredBy= enablement](adr/0030-no-requiredby-enablement-in-shipped-units.md)
- [0031 — Retire Dakota's secure bootc installer; firn owns the path](adr/0031-retire-dakota-secure-bootc-installer.md)
- [0032 — Treat incremental sysext indexes as exhaustive](adr/0032-incremental-sysext-indexes-are-exhaustive.md)
- [0033 — Permit link-only maintenance in immutable ADRs](adr/0033-link-maintenance-in-immutable-adrs.md)
- [0034 — Cancel stale rolling dev releases](adr/0034-cancel-stale-rolling-dev-releases.md)
- [0035 — Author organization authority as strict JSON](adr/0035-author-organization-authority-as-strict-json.md)
- [0036 — Publish versioned verification profiles](adr/0036-publish-versioned-verification-profiles.md)
- [0037 — Publish executable organization goals](adr/0037-publish-executable-organization-goals.md)
- [0038 — make ci stays canonical; the TestI/Integration name filter is chairlift-only](adr/0038-scope-the-test-name-filter-to-chairlift.md)
- [0039 — Widen `maintenance_programs` within repository schema v1](adr/0039-widen-maintenance-programs-within-schema-v1.md)
- [0040 — Publish the repository settings contract](adr/0040-publish-the-repository-settings-contract.md)
- [0041 — Retire copilot-review-apply where Snowcat gates review](adr/0041-retire-copilot-review-apply-where-snowcat-gates-review.md)
- [0042 — Adopt a merge queue on the default branch](adr/0042-adopt-a-merge-queue-on-the-default-branch.md)
- [0043 — Pin repository tools in mise and name the verify gate](adr/0043-pin-repository-tools-in-mise-and-name-the-verify-gate.md)
- [0044 — Expose the make gate triad in every repository](adr/0044-expose-the-make-gate-triad-in-every-repository.md)
- [0045 — Guard Actions-secret expiry with a committed record](adr/0045-guard-actions-secret-expiry-in-the-repository.md)
- [0046 — Rename the cayo server image to floe](adr/0046-rename-cayo-server-image-to-floe.md)
- [0047 — Retire NBC on a proportional four-user fast path](adr/0047-retire-nbc-on-a-proportional-fast-path.md)
- [0048 — Publish Debian packages to explicit codenames](adr/0048-publish-debian-packages-to-explicit-codenames.md) *(superseded by 0055)*
- [0049 — Retire omarchy-apps without breaking Snosi](adr/0049-retire-omarchy-apps-without-breaking-snosi.md) *(superseded by 0060)*
- [0050 — Replace the NBC/native-A/B retention date with a completion condition](adr/0050-replace-nbc-retention-date-with-a-completion-condition.md)
- [0051 — ADRs state facts only, not the process that produced them](adr/0051-adrs-state-facts-not-process.md)
- [0052 — Remove NBC/native-A/B artifact retention gates](adr/0052-remove-nbc-artifact-retention-gates.md)
- [0053 — Name the svu config file `.svu.yml`](adr/0053-name-the-svu-config-svu-yml.md)
- [0054 — Remove four-known-users gates from suite migration](adr/0054-remove-four-known-users-gates-from-suite-migration.md) *(superseded by 0055)*
- [0055 — Publish Debian packages through the apt-publisher single writer](adr/0055-publish-debian-packages-through-the-apt-publisher.md)
- [0056 — The APT publisher triggers image rebuilds after packages are live](adr/0056-rebuild-images-after-apt-publication.md)
- [0057 — Run frostyard's first-party apps behind lodge](adr/0057-run-first-party-apps-behind-lodge.md) *(superseded by [0100](adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md))*
- [0058 — Ship the suite's desktop apps as Flatpaks and its services as sysexts](adr/0058-ship-suite-desktop-apps-as-flatpaks-and-services-as-sysexts.md) *(amended in part by [0100](adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md))*
- [0059 — Publish image-only packages in a separate APT component](adr/0059-publish-image-only-packages-in-a-separate-apt-component.md)
- [0060 — Publish omarchy-apps through the apt-publisher](adr/0060-publish-omarchy-apps-through-the-apt-publisher.md)
- [0061 — Add the image APT component on the first publication run](adr/0061-add-the-image-apt-component-on-the-first-publication-run.md)
- [0062 — Make each desktop suite app a standalone Flatpak, with lodge as an opt-in mode](adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md) *(amended in part by [0100](adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md))*
- [0063 — Uphold notesd's service as well as its socket](adr/0063-uphold-notesds-service-as-well-as-its-socket.md) *(in force until the vault cutover in [0100](adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md))*
- [0064 — Retire Snowcat](adr/0064-retire-snowcat.md)
- [0065 — Let a suite daemon end with the last window when the Background portal is refused](adr/0065-let-a-suite-daemon-end-with-the-last-window-when-the-portal-is-refused.md)
- [0066 — Build only the omarchy-apps packages that Snosi uses](adr/0066-build-only-the-omarchy-apps-packages-that-snosi-uses.md)
- [0067 — Publish omarchy-apps packages on change, and keep the newest two](adr/0067-publish-omarchy-apps-on-change-and-keep-the-newest-two.md)
- [0068 — Label pull requests that touch high-risk paths](adr/0068-label-pull-requests-that-touch-high-risk-paths.md)
- [0069 — Report problems local first, opt-in, with one sender per host](adr/0069-report-problems-local-first-opt-in-with-one-sender-per-host.md)
- [0070 — Build tool docs sites with ProperDocs and MaterialX on GitHub Pages](adr/0070-build-tool-docs-sites-with-materialx-on-github-pages.md)
- [0071 — Hold every code repository to one baseline](adr/0071-hold-every-code-repository-to-one-baseline.md)
- [0072 — Write every README to one standard](adr/0072-write-every-readme-to-one-standard.md)
- [0073 — Let CI run the `make ci` targets as separate jobs](adr/0073-let-ci-run-the-make-ci-targets-as-separate-jobs.md)
- [0074 — Publish verified fault records as public issues in the owner repository](adr/0074-publish-verified-fault-records-as-public-issues.md) *(superseded by [0105](adr/0105-retire-automated-public-issues-from-problem-reports.md))*
- [0075 — Group Dependabot updates and sync skills once a day](adr/0075-batch-routine-pull-requests.md)
- [0076 — Require status checks on every default branch](adr/0076-require-status-checks-on-every-default-branch.md)
- [0077 — Bind `ready-for-human` to the head commit](adr/0077-bind-ready-for-human-to-the-head-commit.md)
- [0078 — Sort pull requests by levels L1 to L4](adr/0078-sort-pull-requests-by-levels-l1-to-l4.md)
- [0079 — Exempt the homelab inventory wiki from the README spec](adr/0079-exempt-the-homelab-inventory-wiki-from-the-readme-spec.md)
- [0080 — Document the snosi images on frostyard.org](adr/0080-document-the-snosi-images-on-frostyard-org.md)
- [0081 — Store each correction in a file of its own](adr/0081-store-each-correction-in-a-file-of-its-own.md) *(amended in part by [0098](adr/0098-let-tests-serve-as-correction-records.md))*
- [0082 — Verify the build provenance of omarchy-apps](adr/0082-verify-the-build-provenance-of-omarchy-apps.md)
- [0083 — Run the CI gate locally as `make ci`](adr/0083-run-the-ci-gate-locally-as-make-ci.md)
- [0084 — Accept a tool's own site or a frostyard.org guide as its docs home](adr/0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md)
- [0085 — Build new first-party apps on hearth, with lodge as their hub](adr/0085-build-new-first-party-apps-on-hearth-with-lodge-as-their-hub.md) *(superseded by [0100](adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md))*
- [0086 — Let each PR triage caller grant the triage token](adr/0086-let-each-pr-triage-caller-grant-the-triage-token.md)
- [0087 — Start PR triage by dispatch for bot pull requests](adr/0087-start-pr-triage-by-dispatch-for-bot-pull-requests.md)
- [0088 — Read the action pin in workflow tests, never hard-code it](adr/0088-read-the-action-pin-in-workflow-tests-never-hard-code-it.md)
- [0089 — Run Dependabot version updates monthly, in 1 entry for each ecosystem](adr/0089-run-dependabot-version-updates-monthly-in-one-entry-per-ecosystem.md)
- [0090 — Scope action pins and check them repository-wide](adr/0090-scope-action-pins-and-check-them-repository-wide.md)
- [0091 — Run no Claude Code action in frostyard workflows](adr/0091-run-no-claude-code-action-in-frostyard-workflows.md)
- [0092 — Check baseline row B13 in the organization gate](adr/0092-check-baseline-row-b13-in-the-organization-gate.md)
- [0093 — Exempt exact tracked fixture manifests from row B13](adr/0093-exempt-exact-tracked-fixture-manifests-from-row-b13.md)
- [0094 — Recognize released product-owned guides](adr/0094-recognize-released-product-owned-guides.md)
- [0095 — Recognize static matrix splits in CI](adr/0095-recognize-static-matrix-splits-in-ci.md)
- [0096 — Keep runs that fail the publishing test out of the group](adr/0096-keep-runs-that-fail-the-publishing-test-out-of-the-group.md)
- [0097 — Give contributors their own guide](adr/0097-give-contributors-their-own-guide.md)
- [0098 — Let tests serve as correction records](adr/0098-let-tests-serve-as-correction-records.md) *(amended in part by [0099](adr/0099-accept-corrected-wording-without-a-guard.md))*
- [0099 — Accept corrected wording without a guard](adr/0099-accept-corrected-wording-without-a-guard.md)
- [0100 — Retire the suite hub and keep standalone Frostmail](adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md) *(amended in part by [0103](adr/0103-gate-the-last-frostnotes-listing-change.md))
- [0101 — Support only Debian forky once it is released](adr/0101-support-only-debian-forky-once-it-is-released.md)
- [0102 — Retire the `ai-fix-requested` issue handoff](adr/0102-retire-the-ai-fix-requested-issue-handoff.md)
- [0103 — Gate the last Frostnotes listing change](adr/0103-gate-the-last-frostnotes-listing-change.md)
- [0104 — Write release notes for numbered releases](adr/0104-write-release-notes-for-numbered-releases.md)
- [0105 — Retire automated public issues from problem reports](adr/0105-retire-automated-public-issues-from-problem-reports.md)

### Design

- [Quality loop](design/quality-loop.md)
- [Shared skills](design/shared-skills.md)
- [Skills sync operations](design/skills-sync-operations.md)
- [Organization authority](design/organization-authority.md)
- [Stable repository drift alarm](design/stable-repository-drift-alarm.md)
- [Debian publication](design/debian-publication.md)
- [Problem reports](design/problem-reports.md)
- [Dependabot shadow](design/dependabot-shadow.md)
- [PR triage rollout: settings runbook](design/pr-triage-rollout.md)
- [pull_request_target event policy: settings runbook](design/pull-request-target-policy.md)

### Specs

- [PR review rubric](specs/pr-review-rubric.md)
- [PR acceptance metric](specs/pr-acceptance-metric.md)
- [Organization repository enrollment](specs/organization-repository-enrollment.md)
- [Organization verification profiles](specs/organization-verification-profiles.md)
- [Organization goals](specs/organization-goals.md)
- [Stable repository drift alarm](specs/stable-repository-drift-alarm.md)
- [Risk paths](specs/risk-paths.md)
- [PR triage](specs/pr-triage.md)
- [Flaky-test scan](specs/flaky-test-scan.md)
- [Problem report `frostyard.problem/1`](specs/problem-report.md)
- [Repository baseline](specs/repository-baseline.md)
- [README](specs/readme.md)

### Plans

- [Org docs-shape and skills rollout](plans/0001-docs-shape-rollout.md)
- [Organization portfolio stewardship](plans/0002-org-portfolio-roadmap.md)
- [Firn skills sync onboarding](plans/0003-onboard-firn-to-skills-sync.md)
- [Dev release concurrency rollout](plans/0004-dev-release-concurrency-rollout.md)
- [Organization authority rollout](plans/0005-organization-authority-rollout.md)
- [Debian suite migration fast path](plans/0006-nbc-retirement-and-debian-suite-migration-fast-path.md) *(superseded by Plan 0009)*
- [Support suites in Repogen](plans/0007-support-suites-in-repogen.md) *(superseded by Plan 0009)*
- [Post-NBC bootc-only transition (Snosi/Firn)](plans/0008-post-nbc-bootc-only-transition.md)
- [Debian publication through apt-publisher](plans/0009-debian-publication-through-apt-publisher.md)
- [Suite packaging: Flatpaks and sysexts](plans/0010-suite-packaging.md) *(historical rollout)*

## Conventions

- **New docs start from their category's `TEMPLATE.md`** (in each directory).
- New decision → new ADR with the next number; if it reverses an old one, mark
  the old one `Superseded by NNNN` rather than editing it.
- Link-only repairs to Accepted or Superseded ADRs follow
  [ADR-0033](adr/0033-link-maintenance-in-immutable-adrs.md); semantic changes
  always require a new ADR.
- Design docs are updated in place to always reflect reality.
- Specs change only alongside the code that implements them.
- Cross-links between categories are mandatory in both directions — see the
  documentation rules in [AGENTS.md](../AGENTS.md) (CLAUDE.md/GEMINI.md are
  symlinks to it, ADR-0002).
- Adding a doc means adding it to the index above.
- Conformance alias symlinks (`docs/quality.md`, `docs/metrics.md`,
  `docs/review-rubric.md` — [ADR-0029](adr/0029-acmm-conformance-via-canonical-aliases.md))
  are not docs and are not indexed — edit their canonical targets.
