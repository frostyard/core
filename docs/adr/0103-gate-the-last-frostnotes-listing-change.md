# 0103 — Gate the last Frostnotes listing change

- **Status:** Accepted (amends ADR-0100 in part)
- **Date:** 2026-12-28

## Context

[ADR-0100](0100-retire-the-suite-hub-and-keep-standalone-frostmail.md)
ends suite server delivery, with a hold on Frostnotes until a verified
vault cutover. The Frostnotes Flatpak listing is separate from the
`notesd` sysext and the installed sync service. Flatpak index changes
publish automatically after merge.

## Decision

Prepare the distribution removals independently. The owner confirms the
vault cutover before changing working Notes delivery. For the final
Frostnotes unlisting, also require the public Flatpak remote to list
Frostmail 0.14.0 at its tested, attested digest. A tag, a staged catalogue
or promotion without the live listing does not meet that requirement.

After the vault gate, the requirement in
[ADR-0063](0063-uphold-notesds-service-as-well-as-its-socket.md) to ship a
Notes sysext with its service and socket upheld ends with that delivery.
Retirement removes distribution inputs and listings. It does not rewrite
existing unit files, stop a host service, or delete installed data or
published artifacts. The Frostmail Flatpak's local daemon remains in place.

## Consequences

The Snosi and Flatpak index changes do not need one another's commits.
The final index change has a release prerequisite, not a pull-request
merge order. No generic sysext, app attestation, or candidate-as-tested
requirement changes.

## Alternatives considered

- **Use the release tag as proof:** the tag can exist before the public
  remote lists the new version or if its publication fails.

## References

- Amends [ADR-0100](0100-retire-the-suite-hub-and-keep-standalone-frostmail.md)
- Shapes the [historical suite plan](../plans/0010-suite-packaging.md) and
  [release skill](../../.agents/skills/frostyard-suite-app-release/SKILL.md)
