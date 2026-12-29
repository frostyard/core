# How we work at Frostyard

Frostyard uses AI agents to help with engineering.

## Who decides

- **Frostyard maintainers decide what merges and what ships.** They may delegate a specific decision in writing, with explicit limits. A label, a green check, an AI review or silence is never permission.
- **AI agents research, write, test and review.** They identify themselves when interacting with contributors. They cannot grant themselves authority.
- **Maintainers are explicitly appointed.** Organization membership or past access alone doesn’t confer that role.

## What a change needs

Every change is a pull request with its required checks passing and a maintainer's decision to merge. Beyond that:

| Change | What we also need |
| --- | --- |
| **Wording only** | A look at the diff to confirm that nothing else changed. Commands, settings, and instructions that people or agents follow are not "wording only". |
| **Code or behavior** | A test that shows the behavior, and a review by a person or agent that didn't write the change. |
| **Signing, boot, installing or updating, permissions, workflows, publishing** | A review by someone qualified who didn't write it, evidence from the exact thing we would ship, a way back, and explicit approval for its effect. Without a credible review, it waits. |

If you're unsure which row applies, use the stricter one. A review covers one exact version, so a new commit needs a fresh look.

State what was verified and what remains unknown. An unanswered question stays open across handoffs until there is evidence or an explicit change of scope.

Merged doesn't mean released, and passing checks don't prove that something works on a real machine. We'll say which we mean. Where merging publishes, deciding to merge is deciding to release.

## If you're contributing

- Send small fixes straight from your fork. Open an issue before a large change.
- Tell us what changed and why, how you tested it, and anything you're unsure about. We'll handle labels, risk levels and internal records.
- We don’t promise a response time. If you haven’t heard back, please nudge us. We won't close your pull request because we were slow.
- We may use AI to help review your work. If you disagree with a finding, tell us why. Frostyard maintainers make the final decision.
- If the answer is no, we'll say why. If we build on your work, we'll credit you.
- **Report security problems privately** using the project’s security policy, never in a public issue.

## Release notes

If your change affects someone using a project with numbered releases,
add a short note in its `changelog.d/` directory. Say what that person will
notice, in plain words. Include changes to how the program is packaged or
installed; skip changes that only touch docs, tests, or CI. The check is
advisory, not required. Read the project's `changelog.d/README.md` for the
file format and [ADR-0104](docs/adr/0104-write-release-notes-for-numbered-releases.md) for the release rule.

## When no maintainer is available

Drafting and review can continue. Merges and releases wait. Nobody inherits authority by default.

## How this fits with each repository

Each repository explains how to build, test and release it, and may ask for more than this page does. If the two disagree, follow the stricter one and tell us. This page changes by pull request, with the reason written down.
