# 0100 — Retire the suite hub and keep standalone Frostmail

- **Status:** Accepted (amends ADR-0058 and ADR-0062 in part; [ADR-0103](0103-gate-the-last-frostnotes-listing-change.md) adds the final listing gate)
- **Date:** 2026-12-24

## Context

Frostmail's Linux Flatpak carries its own daemon and uses local RPC. It
works without a server installation. The Frostnotes sync hub remains in
use: device sync reaches `notesd` through the existing Lodge gateway.
Frostmarks and Porter have no external users, and their stored data is
not needed. Hearth is a library and toolchain, not a separate service.

## Decision

Retire Lodge, Porter, Hearth and Frostmarks as maintained projects. End
work on the hub and SDK as organization requirements. Do not replace
these projects with another hub, SDK, bookmark manager or agent service.
Keep released artifacts, tags and repository history readable. Porter
and Frostmarks need no notice period, export or migration code.
The [tenets](../tenets.md#experiment-with-impunity) require a retirement
to say whether it has a successor and to name one only if it exists.

**Retire Frostnotes last.** Keep its current delivery, `notesd` and the
working sync hub unchanged, including the installed Lodge gateway and
anything needed to keep it working. The hold includes packages, builds,
publication, clients, service configuration and routes. It lifts only
when the vault owner confirms a verified move to an Obsidian vault with
working replacement sync and a separate verified copy. Nothing here
changes or authorizes a change to the live hub. Separate owner actions
handle the archive and any later packaging or runtime changes; this
record neither stops services nor deletes data.

**Supersede ADR-0057 and ADR-0085.** No first-party app has to run behind
Lodge, use its web shell, sessions, MCP, inference or broker, or start from
its libraries and scaffold. Hearth's Protobuf, generation, manifest,
permissions, event and gateway contracts no longer bind new apps. The
Frostmarks/Hearth incubation ends without promotion. Existing contracts
and pinned dependencies remain readable for legacy installs and builds;
the Frostnotes hold preserves its existing arrangement, not a mandate
for new apps.

### Amend ADR-0058 in part: suite server delivery

There is no longer a standing server release track alongside the desktop
one. Its server rows and the rule to put each server in a Snosi sysext
cease to be product requirements, including the Lodge-first enablement
and deferred host move to Floe. A Flatpak release no longer requires a new
server `.deb`, checksum PR, build, feature, transfer or Repogen publication
for the same version. In particular, Frostmail's local `maild` lives
inside the Flatpak; ending the server track does not end that daemon.

The old `.deb` inputs, names and versions, checksums and attestations,
`/usr` layouts, account declarations, socket dependencies, upheld units,
presets and update procedures describe the installed or retained server
artifacts. None require new suite artifacts or a host conversion. Do not
move the old `.deb` inputs to APT. The existing Frostnotes delivery and
its supporting artifacts stay under their existing rules until cutover.
This does not change general sysext requirements for other services.

The desktop build, publication and trust rules stand: offline CI builds
in the Flatpak SDK, attested OCI digests, updates through the Flatpak
remote, AppStream metadata and icons, portals, and no system service in
the Flatpak. Snosi does not preinstall these Flatpaks.

### Amend ADR-0062 in part: app scope and opt-in modes

The surviving desktop release is the standalone Linux Frostmail Flatpak.
The Porter exception and the Frostread desktop and save-to-Notes plans
are not release work. Frostnotes is a hold, not a new desktop project.
The server-track paragraph no longer requires concurrent server delivery
or a future host move.

The app-by-app opt-in requirement, the sync and remote-connection mode
choices, and their Tailscale and hosted-backend prerequisites no longer
bind the surviving desktop release. The per-app plan to add or maintain
those modes, the per-mode real-desktop tests and mode-switch tests, and
the rationale about one shared engine for remote Mail clients no longer
set release requirements. The existing Frostnotes mode and its checks
remain unchanged until its retirement. No client may silently move,
merge or delete data or switch stores; the local store remains local.
The rule to use an explicit, permitted daemon connection for any app
integration that remains is unchanged.

The standalone contract stands: the Flatpak bundles the daemon and
helpers, needs no other Frostyard install, uses portals and sandboxed
user data, and ships neither a system nor a user unit. Keep the
Background portal behaviour in [ADR-0065], data-preserving updates and
the clean real-desktop gate. Test the attested candidate from a staged
catalogue and promote exactly that digest; only list the tested digest.

### Supersede ADR-0063 at the Frostnotes retirement gate

Until the vault owner confirms cutover, ADR-0063 stays in force: its
`notesd` sysext upholds both the service and the socket, and the preset
enables both. When Frostnotes retires, that product-specific requirement
ends with its server delivery. There is no change to generic `Upholds=`
or unit guards.

### Core authority

Retain the Hearth and Frostmarks repository declarations as `disabled`.
Remove their keys from skills sync, which applies defaults only to named
consumers. Do not enroll replacement repositories. Documentation and PR
gates still apply. Historical rollouts, reports, schemas and example
contracts are not work queues and remain intact.

## Consequences

Frostmail still has local mail and calendar on Linux. The project no
longer plans a maintained hosted front end or shared agent gateway.
Legacy installs and pinned builds may still need old files, so retirement
is not a reason to withdraw them. Frostnotes still has a working sync
path until the separate vault cutover. GitHub archives, downstream build
inputs and deployed services do not change through this Core edit.

## Alternatives considered

- **Keep a smaller hub or re-home Notes sync:** this adds a service to
  operate for a use that ends with the verified vault move.
- **Keep the SDK and bookmarks pilot active:** this retains a toolchain
  mandate and a product without a continuing use.

## References

- Supersedes: [ADR-0057](0057-run-first-party-apps-behind-lodge.md),
  [ADR-0085](0085-build-new-first-party-apps-on-hearth-with-lodge-as-their-hub.md)
- Amends in part:
  [ADR-0058](0058-ship-suite-desktop-apps-as-flatpaks-and-services-as-sysexts.md),
  [ADR-0062](0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md)
- Supersedes at Frostnotes retirement:
  [ADR-0063](0063-uphold-notesds-service-as-well-as-its-socket.md)
- Builds on: [ADR-0065],
  [ADR-0035](0035-author-organization-authority-as-strict-json.md),
  [ADR-0026](0026-distribute-core-skills-via-sync-prs.md)
- Shapes: [Tenets](../tenets.md),
  [portfolio plan](../plans/0002-org-portfolio-roadmap.md#incubating-repositories),
  [suite packaging plan](../plans/0010-suite-packaging.md),
  [suite release skill](../../.agents/skills/frostyard-suite-app-release/SKILL.md),
  [shared skills](../design/shared-skills.md),
  [skills sync operations](../design/skills-sync-operations.md),
  [fleet check scope](../design/pull-request-target-policy.md#code-guard)

[ADR-0065]: 0065-let-a-suite-daemon-end-with-the-last-window-when-the-portal-is-refused.md
