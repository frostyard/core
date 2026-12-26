# 0101 — Support only Debian forky once it is released

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

The images are built from Debian 13 (trixie) and take systemd from Debian 14
(forky), which is in testing. On 2026-12-26 trixie has systemd 257 and forky
has 262. Code that must run on both needs workarounds for the older one.

Forky is already built beside trixie. In November 2026 each of the four
products passed install, update and rollback on forky in the lab, and an
update from trixie to forky
([Plan 0009, Phase 6](../plans/0009-debian-publication-through-apt-publisher.md#phase-6--build-and-validate-forky-done-2026-11-15)).
That plan kept trixie as the default, with nothing promoted.

Debian announced forky's freeze on 2026-12-15: transitions on 2027-03-15, soft
on 2027-04-15 and hard on 2027-05-15. The release has no date.

Debian does not support bootc as a way to install or update a system.

## Decision

**Trixie was the proving ground; forky is the supported system.**

- **Until the move,** trixie stays the default and keeps getting updates. New
  system work targets forky's systemd and adds no workaround for trixie's. A
  feature that needs the newer systemd may be missing on plain trixie.
- **The move.** After Debian releases forky, the `latest` tag of each product
  moves to forky once that product passes install, update, trixie to forky,
  and rollback to trixie. A product that fails stays on trixie until it passes.
- **After the move,** only forky and later are supported. Trixie gets no new
  images, packages, extensions or fixes. Its packages stay readable for at
  least 90 days, as ADR-0055 says.

**Who owns a bug.** A failure to install, boot, update or roll back an image
is ours, or belongs to upstream bootc or composefs. It is not reported to
Debian. Debian gets a report only for a package bug that also happens on an
ordinary Debian installation.

This covers the systems our software runs on. A container or virtual machine
that a user creates, for example with nsl, may still be trixie.

## Consequences

- One systemd to build for, and the workarounds for 257 can go.
- Every trixie user gets a new Debian release, and a new GNOME, in one ordinary
  update. A rollback brings back the old system, but not settings and data
  that newer programs already changed. The move needs tests with a used
  system, not only a clean one, and a notice to users beforehand.
- Our tools stop getting updates on plain Debian 13.
- Every dependency needs a forky answer before the move. On 2026-12-26 Docker
  has no forky packages, and the Sunshine extension is trixie only.
- We carry image, boot and update bugs ourselves or fix them upstream; Debian's
  freeze dates do not limit that work.
- Snosi's ADR-0037 to ADR-0042 describe forky as the second suite. Snosi
  records the change of default in its own ADR when it makes it.

## Alternatives considered

- **Support both releases:** two systemd versions to build and test for, for as
  long as trixie lives.
- **Move `latest` before Debian releases forky:** gives every user a system that
  Debian still changes.
- **Move on release day regardless of tests:** a failed move reaches every host.

## References

- Shapes: [Tenets](../tenets.md#work-with-upstream-not-around-it),
  [Plan 0009](../plans/0009-debian-publication-through-apt-publisher.md#phase-8--move-to-forky)
- Builds on: [ADR-0055](0055-publish-debian-packages-through-the-apt-publisher.md)
- [Debian's freeze dates](https://release.debian.org/forky/freeze_policy.html)
