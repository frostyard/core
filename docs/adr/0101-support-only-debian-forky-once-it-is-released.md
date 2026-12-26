# 0101 — Support only Debian forky once it is released

- **Status:** Accepted (amends ADR-0055, ADR-0060, ADR-0066 and ADR-0067 in part)
- **Date:** 2026-12-26

## Context

The images are built from Debian 13 (trixie) and take systemd from Debian 14
(forky), which is in testing. On 2026-12-26 trixie has systemd 257 and forky
has 262. Code that must run on both needs workarounds for the older one.

Forky is already built beside trixie. In November 2026 each of the four
products passed install, update and rollback on forky in the lab, and an
update from trixie to forky
([Plan 0009, Phase 6](../plans/0009-debian-publication-through-apt-publisher.md#phase-6--build-and-validate-forky-done-2026-11-15)).
A `:forky` tag of each product was published for hosts that choose it.
`:latest` stayed on trixie, which that plan kept as the default.

Debian announced forky's freeze on 2026-12-15: transitions on 2027-03-15, soft
on 2027-04-15 and hard on 2027-05-15. The release has no date.

Debian does not support bootc as a way to install or update a system.

## Decision

**Trixie was the proving ground; forky is the supported system.**

- **Until the move,** trixie stays the default and keeps getting updates. New
  system work targets forky's systemd and adds no workaround for trixie's. A
  feature that needs the newer systemd may be missing on plain trixie.
- **On the day Debian releases forky,** support for trixie ends. Only forky and
  later get fixes, features and answers to bug reports. No new package or
  extension version is published for trixie.
- **The tag moves when it is safe.** From that day, the `:latest` tag of each
  product moves to forky as soon as that product passes install, update,
  trixie to forky, and rollback to trixie. Until it passes, its trixie image
  is still rebuilt from the packages already published, so its users keep
  getting Debian's security updates. Nothing else is done for trixie.
- **When the last product has moved,** trixie image builds stop, and the
  workarounds for its systemd are removed.

**What this changes in earlier ADRs,** from the day Debian releases forky:

- ADR-0055: `trixie` is no longer a target for new packages, and every
  producer's registration drops it. "Built once per codename" no longer
  includes it. The suite stays readable until at least 90 days after the last
  product has moved.
- ADR-0060: the registration of omarchy-apps for `trixie` only is replaced by
  one for `forky` only, and its packages are built in Debian forky.
- ADR-0066: its clause that keeps the `trixie`-only registration is replaced
  the same way.
- ADR-0067: the build compares with the published `forky` index, not `trixie`'s,
  and the newest two versions are kept in `forky`.

**Who owns a bug.** A failure to install, boot, update or roll back an image
is ours, or belongs to upstream bootc or composefs. It is not reported to
Debian. Debian gets a report only for a package bug that also happens on an
ordinary Debian installation.

This covers the systems our software runs on. A container or virtual machine
that a user creates, for example with nsl, may still be trixie.

## Consequences

- One systemd to build for, and the workarounds for 257 can go.
- Every host that follows `:latest` gets a new Debian release in one ordinary
  update, and Snow and Snowfield a new GNOME with it. A rollback brings
  back the old system, but not settings and data that newer programs already
  changed. The move needs tests with a used system, not only a clean one, and a
  notice to users beforehand.
- Our tools stop getting updates on plain Debian 13.
- Every dependency needs a forky answer before the move. On 2026-12-26 Docker
  has no forky packages, and the Sunshine extension is trixie only.
- We carry image, boot and update bugs ourselves or fix them upstream; Debian's
  freeze dates do not limit that work.
- Snosi's ADR-0037 to ADR-0042 describe forky as the second suite. Snosi
  records the change of default in its own ADR when it makes it. That includes
  `snosi-stream trixie`, which follows `:latest` and would select forky after
  the move.

## Alternatives considered

- **Support both releases:** two systemd versions to build and test for, for as
  long as trixie lives.
- **Move `latest` before Debian releases forky:** gives every user a system that
  Debian still changes.
- **Move the tag on release day regardless of tests:** a failed move reaches
  every host that follows it.
- **Stop trixie images on release day:** a product that is not ready would leave
  its users without security updates.

## References

- Shapes: [Tenets](../tenets.md#work-with-upstream-not-around-it),
  [Debian publication](../design/debian-publication.md),
  [Plan 0009](../plans/0009-debian-publication-through-apt-publisher.md#phase-8--move-to-forky)
- Amends in part:
  [ADR-0055](0055-publish-debian-packages-through-the-apt-publisher.md),
  [ADR-0060](0060-publish-omarchy-apps-through-the-apt-publisher.md),
  [ADR-0066](0066-build-only-the-omarchy-apps-packages-that-snosi-uses.md),
  [ADR-0067](0067-publish-omarchy-apps-on-change-and-keep-the-newest-two.md)
- [Debian's freeze dates](https://release.debian.org/forky/freeze_policy.html)
