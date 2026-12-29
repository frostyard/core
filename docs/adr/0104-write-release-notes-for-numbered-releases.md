# 0104 — Write release notes for numbered releases

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

A generated commit list describes the work that went into a release, but
doesn't reliably tell people what will change when they install it.
[ChairLift #435](https://github.com/frostyard/chairlift/pull/435) adds
short written notes without making the absence of a note a release failure.

## Decision

Projects that publish numbered releases follow the
[ChairLift changelog layout and tool](https://github.com/frostyard/chairlift/tree/ba70f6718a515dd68db6bc8f3710bede97947b99/changelog.d).
Each pull request with a user-visible change adds a short Markdown note
to `changelog.d/`. Name the effect for the person who uses the program,
in plain words, without account or agent names.

The scope covers what the project ships, including packaging. Docs, tests
and CI alone are out of scope. For an in-scope change with no visible
effect, a maintainer may use `no-changelog` and record why. The check
reports advice; it is never a required status.

The numbered release uses valid, non-empty written notes from the range
since the previous numbered release. If nothing renders or rendering fails,
it uses the existing generated list. Rolling prereleases and snapshots
keep their existing behavior.

## Consequences

People can read what changed before upgrading. Contributors add the note
with the change rather than trying to reconstruct its effect at release
time. An empty or invalid draft cannot stop publication.

## Alternatives considered

- **Generated list only:** Commit subjects do not consistently explain
  what a user will notice.
- **Require the fragment check:** A missing note should be visible to a
  reviewer without blocking the merge or release.

## References

- Contributor instructions: [CONTRIBUTING.md](../../CONTRIBUTING.md#release-notes)
- Builds on: [ADR-0012](0012-svu-versioning-and-rolling-dev-prerelease.md)
