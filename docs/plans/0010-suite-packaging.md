# Plan: Suite packaging — Flatpaks and sysexts

**Status: Historical rollout.** [ADR-0100](../adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md)
ends the two-track suite plan. The phases, open items, and inventory below
record the original rollout; they do not authorize new work. For ongoing
Frostmail delivery, use the
[standalone Flatpak release skill](../../.agents/skills/frostyard-suite-app-release/SKILL.md).
The existing Frostnotes delivery and its sync hub stay unchanged until
verified vault cutover. [ADR-0103](../adr/0103-gate-the-last-frostnotes-listing-change.md)
also gates the final Flatpak unlisting on Frostmail 0.14.0 being published
in the remote. The old host move is not a prerequisite.

This plan ships frostyard's suite as
[ADR-0058](../adr/0058-ship-suite-desktop-apps-as-flatpaks-and-services-as-sysexts.md)
decides, as
[ADR-0062](../adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md)
amends it: each desktop suite app (frostnotes, frostmail, frostread) is a
standalone Flatpak from `frostyard/flatpak-index` that carries its UI, its
daemon and its helpers, with lodge as an opt-in mode per app. Porter stays
lodge's app `porter`, with no Flatpak. lodge and its app daemons are
sysexts that Snosi builds, Repogen publishes and updex installs. It builds
on lodge's platform ([ADR-0057](../adr/0057-run-first-party-apps-behind-lodge.md)) and
on the sysext contract ([ADR-0007](../adr/0007-frostyard-sysext-filename-pattern.md),
[ADR-0008](../adr/0008-sysext-distribution-and-update-contract.md)). It
answers lodge's open packaging question and replaces frostnotes' and
frostmail's M6 packaging lines. The Flatpak track (Phases 5a to 5c and 6)
does not depend on the sysext track (Phases 1 to 4); they can run side by
side.

**frostread is retired (2026-11-14).** It gives nothing that another feed
reader does not, so its repository is archived after the removals below.
Its rows and Phase 5c stay here as the record of their time; no phase
waits for frostread now. The `frostyard` remote drops
`org.frostyard.Frostread`
([flatpak-index#20](https://github.com/frostyard/flatpak-index/pull/20)),
and lodge and Porter drop the app `read`
([lodge#80](https://github.com/frostyard/lodge/pull/80),
[porter#51](https://github.com/frostyard/porter/pull/51)). The articles
that frostread saved stay as notes in frostnotes. Snosi no longer builds
or publishes the `readd` sysext, and its base image no longer ships the
`readd` transfer
([snosi#1314](https://github.com/frostyard/snosi/pull/1314), 2026-11-15).
The files already published under
`https://repository.frostyard.org/ext/readd/` stay on R2. On 2026-11-15
the directory listing there shows `SHA256SUMS`, `SHA256SUMS.gpg` and
`readd.transfer`, and `SHA256SUMS` names the `readd` images `0.1.0` to
`0.5.0`. A host with the feature enabled keeps its last image until an
administrator removes it; Snosi's
[sysext design](https://github.com/frostyard/snosi/blob/main/docs/design/sysexts.md#readd-retired)
gives the steps.

## Inventory

Every artifact of the five suite repositories, and its side.

| Repository | Artifact | Side | Notes |
| --- | --- | --- | --- |
| lodge | `lodge`, `lodgectl`, the shell's bundle, `lodge.service`, `sysusers.d`, `tmpfiles.d`, the example configuration | sysext `lodge` | the example moves from `/etc/lodge/` to `/usr/share/lodge/` |
| lodge | `kit/`, `client/`, `ui/` | not shipped | libraries, pinned by git tag |
| lodge | `dev/fakeapp`, the `e2e` build | not shipped | development only |
| frostnotes | `notesd -lodge`, `notesctl`, the `notes` web build, `frostnotes.service`, `frostnotes-lodge.socket`, `sysusers.d` | sysext `notesd` | already stages `/usr/bin` |
| frostnotes | the Tauri app | Flatpak `org.frostyard.Frostnotes` | notesd ships inside the Flatpak, in the app's own sandbox ([frostnotes ADR-0031](https://github.com/frostyard/frostnotes/blob/main/docs/adr/0031-the-desktop-app-ships-as-a-flatpak-with-its-own-notesd.md)) |
| frostnotes | `notesctl` on a desktop (`notesctl mcp` for an agent, `notesctl sync`) | inside the Flatpak | **does not fit cleanly:** run with `flatpak run --command=notesctl` |
| frostnotes | the M2 hub (`notesd -hub`, user `notes`) | not shipped | retired by frostnotes M4 Phase 7 |
| frostmail | `maild --lodge`, `mailctl`, the `mail` web build, `frostmail.service`, `frostmail.socket`, `sysusers.d` | sysext `maild` | stages `/usr/local/bin` today |
| frostmail | the Tauri app | Flatpak `org.frostyard.Frostmail` | carries the UI, maild and `mailctl` ([frostmail ADR-0046](https://github.com/frostyard/frostmail/blob/main/docs/adr/0046-the-desktop-flatpak-carries-its-own-maild.md)); lodge connection mode ([frostmail ADR-0041](https://github.com/frostyard/frostmail/blob/main/docs/adr/0041-maild-runs-as-a-lodge-app.md)); [ADR-0062](../adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md). Released as `v0.4.0` on 2026-10-29: `ghcr.io/frostyard/frostmail@sha256:89980a48d4492400636022d8db44ef64dcc16e3c405f501617d4357f7b90cf2a`, the attested candidate `v0.4.0-rc.2` (commit `32d764c`) that passed the standalone check; listed in the `frostyard` remote ([flatpak-index#6](https://github.com/frostyard/flatpak-index/pull/6)) and installed from it on a clean Snow VM ([frostmail#150](https://github.com/frostyard/frostmail/pull/150)) |
| frostmail | maild and `mailctl` on a desktop | inside the Flatpak | ADR-0062 and frostmail [ADR-0046](https://github.com/frostyard/frostmail/blob/main/docs/adr/0046-the-desktop-flatpak-carries-its-own-maild.md): maild runs in its own sandbox of the app, and no user unit ships |
| frostmail | the Windows install | not in this plan | frostmail M7 |
| frostmail | `tools/lodgeprobe` | not shipped | development only |
| frostread | `readd`, `readctl`, the `read` web build, `frostread.service`, `frostread.socket`, `sysusers.d` | sysext `readd` | retired 2026-11-14 (see above). The repository is public since 2026-10-23 (Phase 0 recorded it on 2026-10-27), so Snosi's `verified_download` needs no credentials; the `readd` sysext is in Snosi's `main` ([snosi#1173](https://github.com/frostyard/snosi/pull/1173), 2026-10-28). On 2026-11-13 Snosi pins frostread `v0.5.0`'s attested `.deb`, and `https://repository.frostyard.org/ext/readd/` lists `readd` `0.1.0` to `0.5.0` |
| frostread | `readdev` | not shipped | development only; retired 2026-11-14 |
| frostread | the desktop UI, readd, `readctl` | Flatpak `org.frostyard.Frostread` | retired 2026-11-14 (see above). Carries the UI, readd and `readctl`; readd runs in its own sandbox of the app ([frostread ADR-0008](https://github.com/frostyard/frostread/blob/main/docs/adr/0008-the-desktop-flatpak-carries-its-own-readd-and-lodge-is-a-connection.md), which sets the ID per [ADR-0016](../adr/0016-reverse-dns-org-frostyard-identifiers.md); amended in part by frostread [ADR-0009](https://github.com/frostyard/frostread/blob/main/docs/adr/0009-readd-stops-when-the-gnome-session-ends.md)); lodge connection mode; [ADR-0062](../adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md). Released as `v0.6.0` on 2026-11-13: `ghcr.io/frostyard/frostread@sha256:20c4f3e7595e107663ecf821e8b61c9df891ef8a9fa06335756b894d96dbb886`, the attested candidate `v0.6.0-rc.6` (commit `fb0ba06`) that passed the standalone check; listed in the `frostyard` remote ([flatpak-index#16](https://github.com/frostyard/flatpak-index/pull/16)) and installed from it on a clean Snow VM ([frostread#86](https://github.com/frostyard/frostread/pull/86)); see [Phase 5c](#phase-5c--read-as-a-standalone-flatpak-large) |
| porter | `porterd`, the `porter` web build, `frostporter.service`, `frostporter.socket`, `sysusers.d` | sysext `porterd` | stages `/usr/local/bin` today; the host runs `/opt/lodge/bin/porterd`; no Flatpak (ADR-0062) |

Two more facts do not fit cleanly:

- **lodge's host** is a Debian 13 virtual machine, not a Snosi image. Its
  services run from `/opt/lodge/bin` and `/usr/local/bin`, with units and
  `sysusers.d` entries in `/etc`. The sysexts are for Snosi images
  (ADR-0058), so the host uses them only after a fresh install of Floe
  (Phase 4).
- **A web app inside lodge** has no package of its own. It ships in its
  daemon's sysext, under `/usr/share/lodge/apps/<id>/`.

## Phase 0 — Agree the contract (small)

- *Done 2026-10-23:* Lucilla (flatpak-index, updex, apt-publisher) and
  Murbella (Snosi) answered the first round of questions on
  [core#159](https://github.com/frostyard/core/pull/159). Their answers are
  in ADR-0058 and in [Answered](#answered) below.
- *Done 2026-10-26:* ADR-0058 is Accepted.
- *Decided 2026-10-23:* lodge's host does not move to Floe for now. It
  stays the hand-installed virtual machine, because a sysext deploy is too
  slow during rapid development. Phase 4 is deferred; Phases 1 to 3 still
  ship.
- Brian makes frostread's repository public before Phase 3 builds `readd`.
  ✅ 2026-10-27: it is public.
- **Done when:** ADR-0058 is Accepted, and the host decision is recorded
  here. ✅ 2026-10-26: both hold.

## Phase 1 — The `/usr` layout in each service repository (small)

In lodge, frostnotes, frostmail, frostread and porter:

- Stage binaries in `/usr/bin`, and set each unit's `ExecStart=` to match:
  frostmail (`maild`, `mailctl`), frostread (`readd`, `readctl`) and porter
  (`porterd`) move from `/usr/local/bin`.
- lodge: install `config.example.json` as
  `/usr/share/lodge/config.example.json`. `install.sh` keeps working for a
  host without sysexts.
- frostnotes: add a staging script like the other apps' `stage.sh`; today
  `make lodge-app` lays out only the manifest and the web build.
- Each app's own `sysusers.d` file (`/usr/lib/sysusers.d/<user>.conf`)
  carries `g lodge -` beside its user and its `lodge-apps` and
  `lodge-agents` memberships, so its socket's `SocketGroup=lodge` resolves
  without lodge's sysext.
- Socket units keep their default dependencies.
- frostnotes: while notesd syncs as a device of the M2 hub (until M4
  Phase 7), check whether its service must run without a client; if so,
  its row in ADR-0058's `Upholds=` table gains `frostnotes.service`.
- Each repository's packaging test (lodge's `internal/packagecheck`,
  frostmail's `internal/lodge/package_test.go`, and a new one where none
  exists) checks the staged tree:
  - every path is under `/usr`;
  - no unit has `RequiredBy=` ([ADR-0030](../adr/0030-no-requiredby-enablement-in-shipped-units.md));
  - no unit that ADR-0058 upholds has a `Condition*=`
    ([snosi#1100](https://github.com/frostyard/snosi/issues/1100));
  - `systemd-analyze verify` passes on the units.
- Update lodge's app contract (Install layout), its `packaging/README.md`,
  the new-lodge-app scaffold's `stage.sh` and `sysusers.d` template,
  frostread's `specs/api.md` and porter's roadmap, which name the old paths.
- **Done when:** in each of the 5 repositories, the staging target writes
  only `/usr` paths, and `make check` passes with the new tests.

## Phase 2 — A release with a `.deb` in each service repository (medium)

- Add `.svu.yml` and `make bump`
  ([ADR-0012](../adr/0012-svu-versioning-and-rolling-dev-prerelease.md),
  [ADR-0053](../adr/0053-name-the-svu-config-svu-yml.md)), and a release
  workflow on `v*` tags that:
  - builds the binaries (`CGO_ENABLED=0`, `linux/amd64`) and the web build;
  - stamps the tag's version into `app.json`;
  - builds `frostyard-<name>_<version>_amd64.deb` from the staged tree with
    nFPM ([ADR-0011](../adr/0011-frostyard-prefixed-package-names.md)),
    whose `Version:` is the tag without the `v`, and whose `Depends:`
    Snosi's base image satisfies;
  - attests the `.deb` with `actions/attest-build-provenance`;
  - attaches it to the GitHub release.
- The `.deb` is not registered with apt-publisher, and the release sends no
  `publish-deb` or `build` dispatch.
- Actions are SHA-pinned with `permissions: {}`
  ([ADR-0021](../adr/0021-sha-pinned-actions-and-least-privilege-ci.md)).
- Package names: `frostyard-lodge`, `frostyard-notesd`, `frostyard-maild`,
  `frostyard-readd`, `frostyard-porterd`.
- Brian pushes the first tag in each repository; the machine account does
  not tag or release.
- If a CI job is renamed, the repository's required-checks ruleset changes
  with it.
- **Done when:** each of the 5 repositories has a `v0.1.0` release with an
  attested `.deb`, and `dpkg-deb -c` lists only `/usr` paths.

## Phase 3 — Five sysexts in Snosi (medium)

On the pattern of Snosi's `pilothouse` sysext
([design/sysexts.md](https://github.com/frostyard/snosi/blob/main/docs/design/sysexts.md),
[snosi ADR-0004](https://github.com/frostyard/snosi/blob/main/docs/adr/0004-sysext-authoring-rules.md)),
for `lodge`, `notesd`, `maild`, `readd` and `porterd`:

- `mkosi.images/<name>/`: `mkosi.conf` with the full `FinalizeScripts=`
  guard line and `KEYPACKAGE=frostyard-<name>`; `mkosi.postinst.chroot`
  (`verified_download`, `assert_deb_dependencies_satisfied`, `dpkg -i`);
  `required-paths.txt` listing the binaries, the units, the `sysusers.d`
  entry, the manifest, the drop-in and the preset.
- In each image: the `Upholds=` drop-in
  `multi-user.target.d/10-<name>.conf` and the preset `40-<name>.preset`,
  with the units in ADR-0058's table, as ADR-0063 amends it.
- `EXTENSION_RELOAD_MANAGER=1` in each sysext's `extension-release`.
- `shared/download/sysext-checksums.json`: the URL, SHA-256 and version of
  each `.deb`; and a release-check block for each in the
  `check-sysext-updates` job of `check-dependencies.yml`.
- In the base image: `usr/lib/sysupdate.<name>.d/<name>.feature`
  (`Enabled=false`) and `<name>.transfer`, matching
  `<name>_@v_%w_%a.raw.zst` (ADR-0007).
- The build-matrix rows and the rows in `docs/design/sysexts.md`.
- A build-time check of upheld units in each sysext's delta, the units a
  `.deb` ships included (a `sysext-upholds-guard` finalize script). It
  landed on 2026-10-23 ([snosi#1113](https://github.com/frostyard/snosi/issues/1113)).
- Repogen publishes each sysext under `ext/<name>/` with a signed
  `SHA256SUMS.gpg` ([ADR-0014](../adr/0014-single-gpg-trust-root.md)).
- The update path: a suite release, then `check-sysext-updates` (weekly, or
  run by hand), a reviewed checksum pull request, and its merge, which
  builds and publishes the sysext.
- **Done when:** `https://repository.frostyard.org/ext/index` lists the 5
  sysexts with signed checksums, and on a Floe test VM `updex features
  enable lodge` and `updex features enable porterd`, then a reboot, give a
  lodge whose `lodgectl apps` shows `porter` up at its release version.

*Progress 2026-10-28:* 2 of the 5 sysexts are in Snosi's `main`
([snosi#1169](https://github.com/frostyard/snosi/pull/1169), merged
2026-10-28):

- `notesd` from frostnotes `v0.2.0`
  (`frostyard-notesd_0.2.0_amd64.deb`, SHA-256
  `b2f768d0d9ac48aad86d490e98d3c08f2efa9c9cf068f25f1a6ea1bd90481fd6`), not
  the `v0.1.0` of the brief's table. It upholds and presets both units
  (ADR-0063).
- `maild` from frostmail `v0.2.0` (`frostyard-maild_0.2.0_amd64.deb`,
  SHA-256 `2c7b698f1495108207fde3020c961a724edde449726b573cb2a781933833ab4a`),
  which ships `frostmail-secrets-key.service`. `frostmail.service` pulls it;
  nothing upholds or enables it.
- Snosi verifies each `.deb`'s build-provenance attestation when it pins the
  `.deb` (`check-dependencies.yml`) and before every CI build (`build.yml`)
  ([snosi ADR-0024](https://github.com/frostyard/snosi/blob/main/docs/adr/0024-verify-attestations-of-first-party-sysext-debs.md)).
  A local `just sysexts` build does not check it; run
  `shared/download/verify-attestations.sh` for that.
- Each ships `EXTENSION_RELOAD_MANAGER=1`. Each feature ships disabled.
  Each transfer has `Verify=true` and no `RequisiteFeatures=`, as ADR-0058
  says.

Left for Phase 3: the `lodge`, `readd` and `porterd` sysexts, and the first
publication. On 2026-10-28 `https://repository.frostyard.org/ext/index`
does not list `notesd` or `maild` yet.

### Phase 3 brief (2026-10-27)

The facts below were checked on 2026-10-27 against the `v0.1.0` releases
and Snosi's `main`. Brian decided both points on 2026-10-27. `lodge`,
`notesd`, `readd` and `porterd` can be built now from `v0.1.0`. `maild`
waits for frostmail's next release, `v0.2.0` (point (b)). This brief first
named it `v0.1.1`; the release that carries the key unit is `v0.2.0`
([frostmail#129](https://github.com/frostyard/frostmail/pull/129)).
The brief below names `v0.2.0`.

Facts that shape both points:

- **lodge polls every app's socket.** lodge asks each installed app's
  `/health` on `/run/lodge/apps/<id>.sock` every 15 s (`internal/apps/apps.go`,
  `PollEvery`). So while lodge runs, an upheld socket starts its service
  within 15 s, and no app daemon exits when idle. A socket-only uphold does
  not keep a service down.
- **The default start limit does not stop this failure loop.** In a test
  on systemd 257 (a Debian 13 container; Snosi runs 262, which was not
  tested), an upheld service that fails at start restarts every
  `RestartSec=`. frostmail's unit (`RestartSec=2`) made 80 attempts in 3
  minutes, about 53 journal lines a minute, and never reached
  `start-limit-hit`: the default limit is 5 starts in 10 s, and starts
  about 2.25 s apart never put more than 5 in one 10 s window. A failed condition is a different case: a skipped
  start does not count toward the limit, so an upheld unit whose condition
  fails is retried in bursts about every 10 s, forever (snosi#1100). An
  upheld `RemainAfterExit=yes` oneshot that `Wants=` the unit runs once,
  with no loop.

**(a) notesd: uphold `frostnotes.service` too?** notesd works without a
client: it watches each vault (fsnotify and a 5-minute rescan) and prunes
versions at start and every 24 h (`internal/vault/watch.go`,
`internal/vault/manager.go`). It syncs only a vault that has a remote; a
fresh host has none. Its unit has no `Condition*=` and needs nothing in
`/etc`.

**Decided 2026-10-27: uphold both**
([ADR-0063](../adr/0063-uphold-notesds-service-as-well-as-its-socket.md)).
The `notesd` sysext upholds `frostnotes-lodge.socket` and
`frostnotes.service`, and its preset enables both. The vault work then
runs from boot, and it does not depend on lodge.

**(b) maild: the secrets key before the service.** `frostmail.service` has
`LoadCredentialEncrypted=frostmail-secrets-key:/etc/credstore.encrypted/frostmail-secrets-key`.
Until root makes that file, systemd fails the unit before maild runs, and
maild refuses a key that does not open `secrets.sealed`
([frostmail ADR-0044](https://github.com/frostyard/frostmail/blob/main/docs/adr/0044-seal-the-servers-secrets-with-a-systemd-credential.md)).
maild works without a client (IMAP IDLE, rules, send-later, reminders), so
ADR-0058 upholds the service. With no key, maild then fails every 2 s
until the key exists. With only the socket upheld, lodge's first poll
starts the same loop through `Restart=on-failure`.

**Decided 2026-10-27: frostmail's `.deb` makes the key at first start.**
The `.deb` ships a oneshot `frostmail-secrets-key.service` with
`ConditionPathExists=!/etc/credstore.encrypted/frostmail-secrets-key`
that seals 32 random bytes with `systemd-creds encrypt --with-key=auto
--name=frostmail-secrets-key`, as `scripts/seal-mail-secrets.sh --apply`
does. `frostmail.service` gets `Requires=` and `After=` on it. The
oneshot is pulled, not upheld, so its condition is a clean skip.
ADR-0058's `maild` row stays (`frostmail.socket`, `frostmail.service`).
A restored `secrets.sealed` under another host's key still fails, as
frostmail ADR-0044 records; the operations doc covers that case.

**Follow-up for Irulan (frostmail):**

- A frostmail ADR that amends frostmail ADR-0044: the key is made on the
  host at first start, not by hand.
- The oneshot unit in the `.deb`, and the `Requires=` and `After=` in
  `frostmail.service`.
- frostmail's packaging test covers the new unit: no `RequiredBy=`, and
  `systemd-analyze verify` passes.
- A `v0.2.0` release with an attested `.deb`. Brian pushes the tag.
  ✅ 2026-10-28: frostmail ADR-0047 and
  [frostmail#129](https://github.com/frostyard/frostmail/pull/129) are
  merged, and `v0.2.0` is released.

Snosi builds `maild` from `v0.2.0`, and it lists
`/usr/lib/systemd/system/frostmail-secrets-key.service` in its
`required-paths.txt`.

**Build spec for Snosi.** Common to all 5, on the `pilothouse` pattern:

- `mkosi.images/<name>/mkosi.conf` with `KEYPACKAGE=frostyard-<name>`,
  `CompressOutput=zstd`, `CompressLevel=19`, and pilothouse's full
  `FinalizeScripts=` line (`sysext-usr-only`, `sysext-required-paths`,
  `sysext-strip-icon-cache`, `sysext-no-private-keys`,
  `sysext-no-base-owned`, `sysext-upholds-guard`). Base-built, not
  `gui-base`.
- `mkosi.postinst.chroot`: `verified_download "<name>"`,
  `assert_deb_dependencies_satisfied`, `dpkg -i`. Each `.deb` declares only
  `Depends: systemd`. No `mkosi.finalize`: no `.deb` ships `/etc`.
- `shared/download/sysext-checksums.json`, key `<name>`: the URL, SHA-256
  and version below. The `check-sysext-updates` block for each runs, before
  it writes a pin, `gh attestation verify "$TMP" --repo frostyard/<repo>
  --signer-workflow frostyard/<repo>/.github/workflows/release.yml
  --source-ref refs/tags/v${VER} --deny-self-hosted-runners`, and fails
  closed. Today that job pins any download by its SHA-256 alone. All 5
  `v0.1.0` assets passed this check on 2026-10-27. Whether the job's token
  needs `attestations: read` for it is not yet checked.
- `mkosi.extra/usr/lib/extension-release.d/extension-release.<name>` with
  `EXTENSION_RELOAD_MANAGER=1`. mkosi at Snosi's pin (`5ca453a`) keeps the
  keys of a shipped `extension-release` file and adds only the missing ones
  (`configure_extension_release` runs after the extra trees).
- The drop-in `multi-user.target.d/10-<name>.conf` and the preset
  `40-<name>.preset` with the same units (table below).
- `required-paths.txt`: the binaries, the units, the `sysusers.d` file, the
  `app.json` (apps) or the shell's `index.html` (lodge), the drop-in, the
  preset and the `extension-release` file.
- In the base image: `usr/lib/sysupdate.<name>.d/<name>.feature`
  (`Enabled=false`) and `<name>.transfer` (`Features=<name>`, `Verify=true`,
  source `https://repository.frostyard.org/ext/<name>/`, `MatchPattern=`
  `<name>_@v_%w_%a.raw.zst` and the 3 other suffixes, `CurrentSymlink=<name>.raw`).
  The first builds publish `<name>_0.1.0_13_x86-64.raw.zst`, and
  `maild_0.2.0_13_x86-64.raw.zst` for `maild`.
- The root `mkosi.conf` `Dependencies=`, the build-matrix rows, and the rows
  in `docs/design/sysexts.md`.

| Sysext | Repository | `.deb` | SHA-256 | Upheld and preset | `sysusers.d` | `tmpfiles.d` |
| --- | --- | --- | --- | --- | --- | --- |
| `lodge` | `frostyard/lodge` | [`frostyard-lodge_0.1.0_amd64.deb`](https://github.com/frostyard/lodge/releases/download/v0.1.0/frostyard-lodge_0.1.0_amd64.deb) | `0841d7376b0fbdc1e0f0f36987c516995bd92d70722118ef38ab850450243a3e` | `lodge.service` | `lodge.conf`: user `lodge`, groups `lodge-apps`, `lodge-agents` | `lodge.conf`: `/run/lodge`, `/run/lodge/apps` (root), `/var/lib/lodge` |
| `notesd` | `frostyard/frostnotes` | [`frostyard-notesd_0.1.0_amd64.deb`](https://github.com/frostyard/frostnotes/releases/download/v0.1.0/frostyard-notesd_0.1.0_amd64.deb) | `5d064b6295ffae653ad034a01d8c8caf7d21e47217a5f68396a95a09af0f3685` | `frostnotes-lodge.socket`, `frostnotes.service` (ADR-0063) | `frostnotes.conf`: user `frostnotes`, `g lodge`, in `lodge-apps` | none (`StateDirectory=`, `RuntimeDirectory=`) |
| `maild` | `frostyard/frostmail` | [`frostyard-maild_0.2.0_amd64.deb`](https://github.com/frostyard/frostmail/releases/download/v0.2.0/frostyard-maild_0.2.0_amd64.deb) (`v0.1.0` lacks the key unit) | `2c7b698f1495108207fde3020c961a724edde449726b573cb2a781933833ab4a` (the `v0.2.0` release, 2026-10-28) | `frostmail.socket`, `frostmail.service` | `frostmail.conf`: user `frostmail`, `g lodge`, in `lodge-apps` | none |
| `readd` | `frostyard/frostread` | [`frostyard-readd_0.1.0_amd64.deb`](https://github.com/frostyard/frostread/releases/download/v0.1.0/frostyard-readd_0.1.0_amd64.deb) | `d879d6fd345ff374d63562cb9080f5075c669574e75e1bf4d8411ead88e1beff` | `frostread.socket`, `frostread.service` | `frostread.conf`: user `frostread`, `g lodge`, in `lodge-apps`, `lodge-agents` | none |
| `porterd` | `frostyard/porter` | [`frostyard-porterd_0.1.0_amd64.deb`](https://github.com/frostyard/porter/releases/download/v0.1.0/frostyard-porterd_0.1.0_amd64.deb) | `f541a649275b767e644eaf58bc476b01adc7261cd6bbbf8afc2f317ae274acd7` | `frostporter.socket`, `frostporter.service` | `frostporter.conf`: user `frostporter`, `g lodge`, in `lodge-apps`, `lodge-agents` | none |

Each of the 4 pinned SHA-256 values matches the release asset's `digest`
and a download on 2026-10-27, and goes in `sysext-checksums.json`.
`maild`'s `.deb` gets its attestation check and its SHA-256 at `v0.2.0`.
No upheld unit in the 5 `.deb` files has a `Condition*=`, so
`sysext-upholds-guard` passes them.
The configuration in
`/etc` (`/etc/lodge/config.json`, `/etc/porter/porter.json`,
`/etc/frostread/frostread.json`) is optional: each daemon starts with
defaults when it is missing.

## Phase 4 — lodge's host on Floe (medium; deferred)

*Deferred 2026-10-23:* lodge's host stays the hand-installed virtual
machine while the suite is in rapid development, and the suite keeps
deploying to it as today. Revisit the move later.

- Take the rollback archive first: lodge's and the apps' state in
  `/var/lib/`, their configuration in `/etc/` (`/etc/lodge/`,
  `/etc/porter/`, `/etc/frostread/`, `/etc/lodge/lodge.env`), and the
  hand-installed binaries, units and app bundles.
- Install Floe fresh with Firn in a new UEFI virtual machine; there is no
  conversion in place. Secure Boot is optional.
- Restore the state and the configuration, enable the features for lodge
  and the 4 apps, and reboot. lodge keeps its tsnet state, so its 2 nodes
  keep their names.
- Keep the old virtual machine stopped, not deleted, until the new one
  passes its checks.
- Record the install as Floe fresh-install evidence in lab.
- Coordinate with frostnotes M4 Phase 7, which retires the M2 hub from
  2026-10-26: the move happens before Phase 7 or after it, not during it.
- **Done when:** lodge and the 4 apps run from sysexts on Floe;
  `lodgectl apps` shows each app at its release version; and after a newer
  release, `updex features update` and a reboot run the new version.

## Phase 5 — Common rules (small)

The rules below hold for each app in Phases 5a to 5c:

- A `flatpak-builder` manifest, on `org.gnome.Platform//51`, built in CI
  inside the SDK with offline sources: vendored crates
  (`flatpak-cargo-generator`), an offline pnpm store, and offline Go
  sources for an app with a Go module. The build needs no host tools.
- AppStream metadata (`/app/share/metainfo/<id>.metainfo.xml`), icons and
  the portals.
- A CI job builds and tests the Flatpak on every pull request, as
  Igloo's workflow does. This is apart from the standalone check below. A `v*` tag pushes the
  OCI image to `ghcr.io/frostyard/<repo>`, tagged `latest`, `vX.Y.Z` and
  `sha-<commit>`, and attests the digest (`attest-build-provenance` with
  `subject-digest`).
- Brian makes each GHCR package public, and stores
  `FLATPAK_INDEX_DISPATCH_TOKEN` if the remote should refresh at once.
- A Flatpak ships no system unit and no user unit ([ADR-0062](../adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md)).
  A CLI runs as `flatpak run --command=<cli> <app-id>`.

**The standalone check** (ADR-0062). The app's repository records a test on
a fresh desktop with real portals and no other frostyard installation. The
test installs the release's attested OCI image by its digest, from a
staged catalogue that lists that digest. It covers the app's core local
work, a restart and a new login, an update that keeps the data, and each
lodge mode the app offers, with a mode change that moves no data. Then
`flatpak-index` lists the same digest. A test in the build sandbox does
not count: that sandbox has no portals.

## Phase 5a — Notes as a standalone Flatpak (medium)

`org.frostyard.Frostnotes` already carries the UI, notesd and `notesctl`,
and notesd runs in its own sandbox (frostnotes ADR-0031). What is left:

- Publication: the OCI image to `ghcr.io/frostyard/frostnotes`, and the
  `flatpak-index` listing.
- App settings for background activity, and for lodge sync.
- Permissions: file-system access to the vaults' folders, and the
  Background portal for sync at login.
- The clean-install record.
- **Done when:** Notes passes the standalone check, with its core local
  work: open a vault, edit, and background sync at login.

## Phase 5b — Mail as a standalone Flatpak (large)

`org.frostyard.Frostmail` comes to carry the UI, maild and `mailctl`
(ADR-0062):

- maild in the Flatpak: build with a Go module and offline Go sources; its
  lifecycle in its own sandbox; its data; its secrets; its permissions,
  including write access where it writes.
- First launch, with local account setup.
- One engine per account in lodge connection mode (frostmail ADR-0041).
- Save As inside the sandbox.
- Permissions: `--share=network`, the portals for notifications, OpenURI
  and files (the file chooser portal, not read-only access to the home
  directory), and write access where maild writes. frostmail ADR-0046 keeps
  `--filesystem=home:ro` for the move note from a host maild (Brian,
  2026-10-28); Save As and attaching use the portals.
- An optional, explicit move from a host maild, which the user confirms.
- frostmail's own ADR, which records the reversal of parts of its
  ADR-0013, ADR-0041 and ADR-0045. ✅ 2026-10-28: frostmail
  [ADR-0046](https://github.com/frostyard/frostmail/blob/main/docs/adr/0046-the-desktop-flatpak-carries-its-own-maild.md)
  is Accepted.
- **Done when:** Mail passes the standalone check, with its core local
  work: add an account and read, send, rules and send-later.

*Progress 2026-10-29:* frostmail
[plan 0013](https://github.com/frostyard/frostmail/blob/main/docs/plans/0013-m6-the-standalone-desktop-flatpak.md)
carries this phase and its standalone check. Its Phases 2 to 7 are built
(frostmail #126, #130, #131, #132, #135, #136, #137, #138). Phases 2 and 3
pass in CI, and the checks of Phases 4 to 7 on a Snow desktop VM passed on
2026-10-28 and 2026-10-29, the OAuth sign-in included. Left: a release candidate on a test remote (plan 0013
Phase 8), the clean-install gate (Phase 9), and the release and the
listing (Phase 10).

*Done 2026-10-29:* Mail passed the standalone check, and `v0.4.0` is
released and listed. The sources are frostmail plan 0013's Phase 8, 9 and
10 checks, and the tags and runs they name.

- The check (plan 0013 Phase 9, the clean-install gate): a clean Snow VM
  installed the candidate from flatpak-index's staged catalogue by its
  attested digest. Items 1 to 4, 6 and 7 passed, and item 5 passed with an
  update of the same schema. Items 1 to 4 ran on
  `v0.4.0-rc.1` and items 6 and 7 on `v0.4.0-rc.2`; item 5 updated rc.1
  to rc.2. rc.2 differs from rc.1 only by a test file, so no single digest
  ran all 7. Brian decided that rc.2 counts as tested as it is, that an
  update with the same schema satisfies item 5 for this release, and that
  maild's end with the last window when the Background portal is refused
  is the accepted behaviour (T491a to T491c;
  [ADR-0065](../adr/0065-let-a-suite-daemon-end-with-the-last-window-when-the-portal-is-refused.md)
  makes it the suite's rule). One finding stays open:
  [frostmail#149](https://github.com/frostyard/frostmail/issues/149), a
  click on the old build's notification after an update.
- The release (plan 0013 Phase 10): the tag `v0.4.0` is commit `32d764c`,
  the commit of `v0.4.0-rc.2`. Promote (run 40951117442) copied rc.2's
  attested digest
  `sha256:89980a48d4492400636022d8db44ef64dcc16e3c405f501617d4357f7b90cf2a`
  to `v0.4.0` and `latest`, with no new build. Release (run 40950765175)
  made `frostyard-maild_0.4.0_amd64.deb` from the same commit
  (frostmail [ADR-0048](https://github.com/frostyard/frostmail/blob/main/docs/adr/0048-tag-each-release-on-its-tested-candidates-commit.md)).
  `ghcr.io/frostyard/frostmail` answers anonymous pulls.
- The listing (Phase 6):
  [flatpak-index#6](https://github.com/frostyard/flatpak-index/pull/6),
  merged 2026-10-29 (`ec8b85e`), adds `frostyard/frostmail` to
  `apps.json`. The public catalogue lists `org.frostyard.Frostmail` at
  that digest.
- The install: on 2026-10-29 a clean Snow VM ran flatpak-index's README
  commands and installed `org.frostyard.Frostmail` from the `frostyard`
  remote, with no credentials. `flatpak info` shows that digest as its
  Alt-id, and the app started with its own maild
  ([frostmail#150](https://github.com/frostyard/frostmail/pull/150),
  plan 0013's Phase 10 check). A finding for flatpak-index's README: Snow's
  clean image already has a user remote `frostyard`, so the README's system
  remote makes a second one, and `flatpak install` asks which to use.

## Phase 5c — Read as a standalone Flatpak (large)

frostread is retired (2026-11-14): this phase is the record of its
release, and its listing is removed
([flatpak-index#20](https://github.com/frostyard/flatpak-index/pull/20)).

This phase depends on frostread's ADR for the desktop design and its app
ID. Nothing else waits for it.

- frostread's ADR: the desktop design and the app's ID
  ([ADR-0016](../adr/0016-reverse-dns-org-frostyard-identifiers.md)).
  ✅ 2026-10-28: frostread
  [ADR-0008](https://github.com/frostyard/frostread/blob/main/docs/adr/0008-the-desktop-flatpak-carries-its-own-readd-and-lodge-is-a-connection.md)
  is Accepted ([frostread#24](https://github.com/frostyard/frostread/pull/24)).
  The ID is `org.frostyard.Frostread`.
- The desktop shell. ✅ A Tauri v2 shell over the web bundle, with a
  bridge to readd ([frostread#35](https://github.com/frostyard/frostread/pull/35),
  2026-11-01).
- Isolation of untrusted article content without `lodge-content`.
  ✅ readd renders the sanitized page with its images as `data:` URLs
  ([frostread#25](https://github.com/frostyard/frostread/pull/25),
  2026-10-28), and the window shows it in a `srcdoc` frame without
  `allow-scripts`
  ([frostread#32](https://github.com/frostyard/frostread/pull/32),
  2026-10-31), under an app CSP with no network source
  ([frostread#35](https://github.com/frostyard/frostread/pull/35),
  2026-11-01); a hostile corpus tests it
  ([frostread#37](https://github.com/frostyard/frostread/pull/37)).
- The lodge mode: sync or connection. ✅ A connection: the window uses
  lodge's readd and holds no copy (ADR-0008;
  [frostread#54](https://github.com/frostyard/frostread/pull/54) and
  [frostread#61](https://github.com/frostyard/frostread/pull/61),
  2026-11-05 and 2026-11-06).
- Save as note, as an optional link to Notes. ✅ In local mode, "Export
  as Markdown…" to a file the user picks; save as note only in lodge
  mode (ADR-0008;
  [frostread#61](https://github.com/frostyard/frostread/pull/61) and
  [frostread#63](https://github.com/frostyard/frostread/pull/63),
  2026-11-06 and 2026-11-07).
- **Done when:** Read passes the standalone check, with its core local
  work: add a source, read and poll.

*Done 2026-11-13:* Read passed the standalone check, and `v0.6.0` is
released and listed. frostread
[plan 0002](https://github.com/frostyard/frostread/blob/main/docs/plans/0002-the-standalone-desktop-flatpak.md)
carries this phase. The sources are its Phase 10 and 11 records, and the
tags and runs they name.

- The check (plan 0002 Phase 10, the clean-install gate): on 2026-11-12
  all 7 items passed on the release candidate `v0.6.0-rc.6` (commit
  `fb0ba06`), which a clean Snow VM installed from flatpak-index's
  staged catalogue by its attested digest; item 5 updated the baseline
  `v0.6.0-rc.5` to it
  ([the gate on v0.6.0-rc.6](https://github.com/frostyard/frostread/blob/main/docs/plans/0002-the-standalone-desktop-flatpak.md#the-gate-on-v060-rc6)).
  The core local work held: 2 feeds and 1 page whose feed was
  discovered were added, an article showed with its images, and readd
  polled with the window closed and at the next login. The gate on
  `v0.6.0-rc.5` had failed item 7: a mode change with an item open
  marked an item of the other reader read.
  [frostread#78](https://github.com/frostyard/frostread/pull/78) fixed
  it in `v0.6.0-rc.6`. A finding of the gate, that readd lives as long
  as the user's systemd instance and not the graphical session, led to
  frostread
  [ADR-0009](https://github.com/frostyard/frostread/blob/main/docs/adr/0009-readd-stops-when-the-gnome-session-ends.md)
  and [frostread#83](https://github.com/frostyard/frostread/pull/83)
  (2026-11-13), on `main` after `v0.6.0`.
- The release (plan 0002 Phase 11): the tag `v0.6.0` is commit
  `fb0ba06`, the commit of `v0.6.0-rc.6`. Promote (run 43450798973)
  copied the candidate's attested digest
  `sha256:20c4f3e7595e107663ecf821e8b61c9df891ef8a9fa06335756b894d96dbb886`
  to `v0.6.0` and `latest`, with no new build. Release (run 43448954167)
  made `frostyard-readd_0.6.0_amd64.deb` from the same commit.
  `ghcr.io/frostyard/frostread` answers anonymous pulls.
- The listing (Phase 6):
  [flatpak-index#16](https://github.com/frostyard/flatpak-index/pull/16),
  merged 2026-11-13 (`0886d3c`), adds `frostyard/frostread` to
  `apps.json`. The public catalogue lists `org.frostyard.Frostread` at
  that digest.
- The install: on 2026-11-13 a clean Snow VM ran flatpak-index's README
  commands and installed `org.frostyard.Frostread` from the `frostyard`
  remote, with no credentials. `flatpak info` shows version 0.6.0, that
  digest as its Alt-id, and the Flatpak commit `b15ea974…` that the gate
  installed. The app started from the overview's search with no dialog,
  added The Go Blog's feed (10 items), and `readctl -desktop status`
  gives `readd 0.6.0`
  ([frostread#86](https://github.com/frostyard/frostread/pull/86),
  plan 0002's
  [Phase 11 record](https://github.com/frostyard/frostread/blob/main/docs/plans/0002-the-standalone-desktop-flatpak.md#phase-11s-record)).
  As for Mail, Snow's clean image already has the user remote
  `frostyard`, so the README's `remote-add` changed nothing.

Porter has no Phase 5 item: it stays lodge's app `porter` (ADR-0062,
porter ADR-0003).

## Phase 6 — The remote lists the apps (small)

- First, `frostyard/flatpak-index` lists only attested digests and fails
  closed, and its `publish.yml` actions are SHA-pinned
  ([flatpak-index#2](https://github.com/frostyard/flatpak-index/issues/2)).
- Then add `frostyard/frostnotes`, `frostyard/frostmail` and
  `frostyard/frostread` to `apps.json`, and the 3 apps to its README. Each
  app goes in only after its Phase 5 check passes, with the same digest.
- A staged catalogue, apart from the public one, lists a candidate digest
  for a Phase 5 test (ADR-0062). flatpak-index's
  [Stage a candidate](https://github.com/frostyard/flatpak-index#stage-a-candidate)
  steps build it and serve it on the test machine only; frostnotes used
  them on 2026-10-27, and frostmail's release candidates use them
  (frostmail plan 0013 Phase 8).
- **Done when:** `flatpak remote-ls frostyard` lists the 3 apps, each one
  after its check, with their names and icons from AppStream, and a test
  image without an attestation still stops the catalogue's deployment.
- On 2026-11-14 frostread, which is retired, leaves `apps.json` and the
  README ([flatpak-index#20](https://github.com/frostyard/flatpak-index/pull/20)):
  the remote lists frostnotes and frostmail (and Igloo, which is not a
  suite app).

## Phase 7 — The records follow (small)

- lodge's roadmap: the packaging question answered, with a link to
  ADR-0058.
- frostmail: an ADR that supersedes ADR-0013's release path (its ADR for
  ADR-0062, with maild in the Flatpak); the M6 line in its roadmap.
  ✅ 2026-10-28: frostmail
  [ADR-0046](https://github.com/frostyard/frostmail/blob/main/docs/adr/0046-the-desktop-flatpak-carries-its-own-maild.md)
  is Accepted, and frostmail's roadmap M6 row points to its
  [plan 0013](https://github.com/frostyard/frostmail/blob/main/docs/plans/0013-m6-the-standalone-desktop-flatpak.md).
- frostnotes: M6 in its roadmap (no hub container image, no apt packages).
- Each app's operations doc: enable `lodge` first; updates take effect at
  the next boot; without a reboot, run `systemd-sysusers`,
  `systemd-tmpfiles --create --graceful`, `systemctl daemon-reload` and a
  restart of the app's units.
- Each repository's `AGENTS.md` and packaging README: install from the
  sysext or the Flatpak.
- frostyard.org: a page for each sysext and each Flatpak.
- **Done when:** no doc in the 5 repositories names `/usr/local/bin`,
  `/opt/lodge/bin` or "debs through apt-publisher" as an install path.

## Later / ideas

- An `arm64` build of each `.deb` and sysext, when Snosi builds `arm64`
  sysexts.
- A `beta` tag for the Flatpaks, served as a second branch of the remote.
- `EXTENSION_RESTART_UNITS=` in each sysext, so a refresh restarts the
  daemons without a reboot. It needs systemd 262; Snosi has shipped Forky's
  systemd 262-1 since 2026-10-26 (Snosi's `AGENTS.md`).
- `RequisiteFeatures=lodge` on each app's transfer. updex v2.1.1 and later
  enforce it ([updex#469](https://github.com/frostyard/updex/pull/469)),
  which fixed [updex#455](https://github.com/frostyard/updex/issues/455).
  With it, `updex features disable lodge --now` also removes the app's
  sysext, and `enable <app> --now` installs nothing while `lodge` is
  disabled
  ([updex ADR-0017](https://github.com/frostyard/updex/blob/main/docs/adr/0017-apply-the-feature-activation-rule-in-every-feature-path.md)).
  `notesd` and `maild` run without lodge (ADR-0063, and ADR-0058's
  `Upholds=` rule), so they are not candidates; `porterd`, which works only
  behind lodge (porter ADR-0003), is.
- One combined feature (for example `lodge-suite`) that the 5 transfers
  list, if one switch for the whole suite is wanted.
- The suite's Flatpaks in Snow's core set: needs a per-entry remote in the
  core-set format, the `frostyard` remote in the images and Firn support.
  A separate decision, after Phase 6.
- `apt install frostyard-lodge` on a plain Debian host: register the 5
  repositories with apt-publisher and add the `publish-deb` dispatch
  (ADR-0055, ADR-0056).

## Open questions

- **A faster trigger for suite releases** (Murbella, by Phase 3): keep the
  weekly `check-sysext-updates` run and run it by hand when needed, or add
  a `repository_dispatch` type (for example `sysext-release`) that a suite
  release sends (`ORG_PAT`, `continue-on-error: true`) and that starts the
  check. Either way the pin changes through a reviewed pull request.
- **Decisions for Brian:** make each app's GHCR package public (Phase 5a
  to 5c).

## Answered

On [core#159](https://github.com/frostyard/core/pull/159), 2026-10-23:

- **Releases to Snosi** (Lucilla, Murbella): a `build` dispatch rebuilds
  images only. A sysext's `.deb` changes only through its pin in
  `sysext-checksums.json`, which the `check-sysext-updates` job of
  `check-dependencies.yml` bumps in a pull request.
- **apt-publisher** (Lucilla): no registration. The `.deb` files stay on
  GitHub releases. `Packages=` from `debian/` is not used: it would make the
  daemons installable with apt, fail for a private repository, and still
  not rebuild the sysexts.
- **Updates to a running service** (Lucilla, Murbella): updex runs only
  `systemd-sysext refresh`, and has no hook. The supported path is a reboot:
  Snosi's `reload-sysext.service` runs `systemd-sysusers`,
  `systemd-tmpfiles` and a daemon reload after the boot merge.
  `EXTENSION_RESTART_UNITS=` needs systemd 262. Since updex v2.1.2, a
  scheduled `updex features update` run (`updex-update.service`) whose
  sources are all unreachable is a skip: it logs 1 line and exits 0, so
  an offline host does not stay `degraded`. An interactive run and every
  other failure still fail
  ([updex#472](https://github.com/frostyard/updex/pull/472),
  [updex ADR-0018](https://github.com/frostyard/updex/blob/main/docs/adr/0018-skip-an-update-run-when-every-source-is-unreachable.md)).
- **Feature dependencies** (Lucilla): none in the transfers; each app's
  documentation says to enable `lodge` first (ADR-0058). On 2026-10-23
  `RequisiteFeatures=` was parsed but not enforced
  ([updex#455](https://github.com/frostyard/updex/issues/455)). updex
  v2.1.1 and later enforce it as an AND gate in every feature path
  ([updex#469](https://github.com/frostyard/updex/pull/469),
  [updex ADR-0017](https://github.com/frostyard/updex/blob/main/docs/adr/0017-apply-the-feature-activation-rule-in-every-feature-path.md)),
  so `RequisiteFeatures=lodge` is now possible: see Later / ideas.
- **updex on plain Debian 13** (Lucilla): updex is supported there, with
  Frostyard's key as `/etc/systemd/import-pubring.gpg` and a boot-time unit
  like `reload-sysext.service`. **Snosi sysexts on plain Debian 13**
  (Murbella): they merge, but Snosi does not support or test it, and `apt`
  upgrades fail while `/usr` is a merged overlay. So the sysexts are for
  Snosi images, and lodge's host would run Floe.
- **Flatpak trust** (Lucilla): list only attested digests, fail closed
  ([flatpak-index#2](https://github.com/frostyard/flatpak-index/issues/2)).
  An OCI remote without GPG is acceptable for desktop apps in user scope
  only.
- **The pilothouse pattern and the names** (Murbella): they fit; the 5
  names are free.
- **`Upholds=`** (Murbella): uphold the socket of a socket-activated app,
  and the service too for a daemon that works without a client; ship the
  preset beside the drop-in.
- **Package-shipped units** (Murbella): the suite repositories' check is
  not enough alone; Snosi adds a build-time delta check.
- **Boot order** (Murbella): at boot, `sysusers.d` entries apply before
  `sockets.target`. At runtime nothing reruns them, and an app's socket
  needs group `lodge` from its own `sysusers.d` file when lodge's sysext is
  not enabled.
- **A private release** (Murbella): `verified_download` has no
  credentials. frostread's repository becomes public first.
- **Core Flatpaks** (Murbella): not now; Firn installs the core set from
  Flathub only.

On the Phase 3 brief ([core#169](https://github.com/frostyard/core/pull/169)),
after its merge, 2026-10-27:

- **notesd's service** (Brian): upheld with its socket
  ([ADR-0063](../adr/0063-uphold-notesds-service-as-well-as-its-socket.md)).
- **maild's secrets key** (Brian): frostmail's `.deb` makes it at first
  start; frostmail records it in an ADR and releases it (`v0.2.0`).

On [snosi#1169](https://github.com/frostyard/snosi/pull/1169), 2026-10-28:

- **`EXTENSION_RELOAD_MANAGER=1`** (Murbella, Lucilla): `notesd` and `maild`
  ship it in their `extension-release` file. Since updex `v2.1.3`
  ([updex#474](https://github.com/frostyard/updex/pull/474), updex
  [ADR-0019](https://github.com/frostyard/updex/blob/main/docs/adr/0019-apply-merged-sysusers-and-tmpfiles-on-a-live-refresh.md)),
  a live refresh runs the boot order (updex `sysext/runner.go`):
  `systemd-sysext refresh --no-reload`, `systemd-sysusers`,
  `systemd-tmpfiles --create --graceful`, then a last refresh
  (`--always-refresh=yes` on systemd 260 and newer) that reloads PID 1. A
  unit that the reload starts through `Upholds=` thus finds the accounts and
  paths of the merged `sysusers.d` and `tmpfiles.d`. updex refreshes on
  `enable --now`, `disable --now`, `rollback --now` and an interactive
  `features update`. Its scheduled update still never refreshes, so that
  update takes effect at the next boot (updex `updex/daemon.go`).
- **User `lodge` in each suite `.deb`** (Brian, snosi T401a): each app's
  `sysusers.d` entry also declares user `lodge`, with the line of lodge's
  own entry ([lodge#41](https://github.com/frostyard/lodge/pull/41), lodge's
  [app contract](https://github.com/frostyard/lodge/blob/main/docs/specs/app-contract.md)),
  so an app's daemon finds `lodge` when lodge's sysext is not enabled.
  Released in frostnotes `v0.3.0`, frostmail `v0.3.0`, frostread `v0.2.0`
  and porter `v0.1.1` on 2026-10-28.
- **maild's secrets key** (Irulan): frostmail
  [ADR-0047](https://github.com/frostyard/frostmail/blob/main/docs/adr/0047-make-the-secrets-key-at-first-start.md)
  and [frostmail#129](https://github.com/frostyard/frostmail/pull/129),
  released in `v0.2.0` on 2026-10-28.

## References

- Implements: [ADR-0058](../adr/0058-ship-suite-desktop-apps-as-flatpaks-and-services-as-sysexts.md),
  [ADR-0062](../adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md),
  [ADR-0063](../adr/0063-uphold-notesds-service-as-well-as-its-socket.md),
  [ADR-0065](../adr/0065-let-a-suite-daemon-end-with-the-last-window-when-the-portal-is-refused.md);
  lodge's [app contract](https://github.com/frostyard/lodge/blob/main/docs/specs/app-contract.md)
  (Install layout); snosi's
  [design/sysexts.md](https://github.com/frostyard/snosi/blob/main/docs/design/sysexts.md)
- Related: [ADR-0057](../adr/0057-run-first-party-apps-behind-lodge.md),
  [Plan 0009](0009-debian-publication-through-apt-publisher.md);
  lodge's [roadmap](https://github.com/frostyard/lodge/blob/main/docs/plans/0001-roadmap.md);
  frostnotes' [roadmap](https://github.com/frostyard/frostnotes/blob/main/docs/plans/0002-roadmap.md);
  frostmail's [roadmap](https://github.com/frostyard/frostmail/blob/main/docs/plans/0002-roadmap.md);
  [`frostyard/flatpak-index`](https://github.com/frostyard/flatpak-index);
  frostmail
  [ADR-0046](https://github.com/frostyard/frostmail/blob/main/docs/adr/0046-the-desktop-flatpak-carries-its-own-maild.md)
  and
  [plan 0013](https://github.com/frostyard/frostmail/blob/main/docs/plans/0013-m6-the-standalone-desktop-flatpak.md)
