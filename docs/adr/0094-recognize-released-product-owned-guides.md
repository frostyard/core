# 0094 — Recognize released product-owned guides

- **Status:** Accepted
- **Date:** 2026-12-06
- **Amends in part:** [ADR-0084](0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md)

## Context

ADR-0084 ties the frostyard.org full-guide home to Markdown stored under
`src/content/docs/docs/` in frostyard/frostyard-org. That source location
puts behavior changes and guide changes in separate pull requests.
The [product-owned pages plan](https://github.com/frostyard/frostyard-org/blob/f06b77d907f8098e037cb76b6932a6f3e01f1e19/docs/plans/0001-product-owned-pages.md#phase-1-establish-the-common-standard-three-changes) adds a release-based source for
enrolled tools. The site continues to own presentation and publication.

## Decision

- **Full-guide source.** The frostyard.org option in ADR-0084 includes a
  centrally authored guide and a published full guide sourced from the
  enrolled product's immutable released revision. A product-owned full guide
  covers installation, updates and how readers can tell they succeeded.
  The README links the canonical public guide. Public publication evidence
  ties that guide to the source repository, the qualifying release and
  its exact commit, using the
  [site contract's release and install evidence](https://github.com/frostyard/frostyard-org/blob/main/docs/specs/product-pages.md#evidence-for-release-and-install-claims).
  A draft, prerelease, unreleased source tree, preview or reachable route
  alone cannot establish a released full-guide home.
- **Where guide changes land.** ADR-0084's second-pull-request requirement
  for user-visible changes and the corresponding Consequences entry apply
  to centrally authored guides. For a product-owned guide, affected
  instructions change in the product pull request and reach readers through
  the release-based publication path. The source-path check for central
  guides continues to apply to those guides.
- **Landing pages and manuals.** A landing page that links to the tool's
  qualifying manual uses the existing own-site case. The README links the
  manual as the home. A short landing page by itself fails the full-guide case.
- **Conformance.** The weekly sweep checks the README-linked home using
  [B9's verification procedure](../specs/repository-baseline.md#b9-sweep-check).
  A product-owned guide with missing or mismatched publication evidence
  cannot satisfy the product-owned case. Keep working README links and
  publication fallbacks during rollout. A fallback can still qualify under
  its existing home check.
- **Existing policy.** Each tool has one home and one README documentation
  link to it. Existing own sites keep their layout and central guides keep
  their source path. New standalone sites use
  [ADR-0070's layout](0070-build-tool-docs-sites-with-materialx-on-github-pages.md).
  Existing B9 exemptions apply, including the snosi images and system
  extensions covered by [ADR-0080](0080-document-the-snosi-images-on-frostyard-org.md).

## Consequences

- Product code and its guide can be reviewed together. Readers see the new
  guide once the site publishes it from the qualifying release. Publication
  can lag the release, and the site can retain an earlier verified revision.
- The sweep records the publication evidence for the route readers reach.
  It can use public evidence for the published revision as specified by
  the site plan without assuming a live manifest endpoint exists.

## Alternatives considered

- **Require a central copy for every full guide.** This duplicates the content
  or requires a separate website PR whenever the product changes.
- **Treat a release tag or a successful HTTP response as publication proof.**
  Either can exist before the site publishes the matching guide, and a
  reachable page can still be a landing page or an earlier fallback.

## References

- Shapes: [repository baseline (B9)](../specs/repository-baseline.md#b9-sweep-check),
  [README spec](../specs/readme.md), [quality loop](../design/quality-loop.md),
  [docs-site skill](../../.agents/skills/frostyard-docs-site/SKILL.md),
  [README skill](../../.agents/skills/frostyard-readme/SKILL.md)
- Plan: [Product-owned pages, P1-S1](https://github.com/frostyard/frostyard-org/blob/f06b77d907f8098e037cb76b6932a6f3e01f1e19/docs/plans/0001-product-owned-pages.md#phase-1-establish-the-common-standard-three-changes)
- Site: [Product page contract](https://github.com/frostyard/frostyard-org/blob/main/docs/specs/product-pages.md)
- Amends: [ADR-0084](0084-accept-a-tools-own-site-or-a-frostyard-org-guide-as-its-docs-home.md)
