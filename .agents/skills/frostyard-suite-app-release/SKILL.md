---
name: frostyard-suite-app-release
description: Release Frostmail as a standalone Linux Flatpak through an attested candidate, a clean-desktop gate, promotion and the Flatpak listing. Keep the final Frostnotes listing until both retirement gates are met.
---

# Release a suite app: Flatpak candidate, gate and promotion

[Core ADR-0100](https://github.com/frostyard/core/blob/main/docs/adr/0100-retire-the-suite-hub-and-keep-standalone-frostmail.md)
keeps the standalone desktop contract in
[ADR-0062](https://github.com/frostyard/core/blob/main/docs/adr/0062-make-desktop-suite-apps-standalone-flatpaks-with-opt-in-lodge.md).
Frostmail ships on Linux as a Flatpak with its UI, daemon and CLI inside the
sandbox. The suite server track is not a release requirement. Frostnotes'
existing delivery and sync hub are unchanged until verified vault cutover;
see [Existing server artifacts](#existing-server-artifacts).

The app's OCI image is on `ghcr.io/frostyard/<repo>`. The
[frostyard/flatpak-index](https://github.com/frostyard/flatpak-index) catalogue
lists only digests attested by the app's configured release workflow on a
`v*` tag. Done looks like: the app's repository records the gate with the
tested digest and date, and `flatpak remote-ls frostyard` lists that same
digest at the new version.

A clean-desktop test installs the candidate's digest from a staged
catalogue. Promote copies exactly that digest to `vX.Y.Z` and `latest`.
A workflow that moves `latest` to a digest no gate tested does not meet
that requirement; raise it with the app's owner.

The core ADRs win over this skill and over an app's documents. For the
app-specific mechanics (make targets, workflow names, the per-app check
list), the app's `AGENTS.md` section "Releases and dependencies" and its
release plan are the reference. frostmail runs the candidate flow (its
plan 0013, Phases 8 to 10). Use the existing Frostnotes release procedure
for Frostnotes; do not introduce a new workflow or change its delivery.

**Division of labour (fixed).** Brian pushes every tag (candidate and
release), runs `make bump`, and runs `promote.yml`. Agents prepare the
release PRs, run the gate on a leased VM, record the evidence, and propose
the version (`svu next` is read-only). Agents never tag, push a tag, run
Promote, or change package visibility or secrets.

## Standalone Frostmail release

1. **Ready the release on `main`.** The app's checks are green, and the
   offline Flatpak sources match the lockfiles and `go.mod`
   (`make flatpak-sources`; CI's `sources` job fails on drift). Propose the
   version from `svu next` and Conventional Commits (on v0, a breaking
   change gives a minor), as an ask to Brian.
2. **Candidate.** Brian pushes `vX.Y.Z-rc.N` on a `main` commit. The app's
   `flatpak.yml` builds inside the Flatpak SDK, offline, pushes the image
   with its version and `sha-<commit>` tags, and attests the digest
   (`actions/attest-build-provenance` with `subject-digest`, on a
   GitHub-hosted runner: flatpak-index rejects self-hosted attestations). A
   candidate never moves `latest`. Record the run URL and the digest:
   `skopeo inspect --no-creds --format '{{.Digest}}' docker://ghcr.io/frostyard/APP:vX.Y.Z-rc.N`.
3. **Gate on a clean desktop.** Gate every candidate that is to be listed:
   the listed digest must be a tested digest (ADR-0062). The first listing
   of an app always needs it (flatpak-index "Stage a candidate"). Take the
   VM's lease first
   (`~/.pi/agent/bin/lease take RESOURCE THREAD "gate APP vX.Y.Z-rc.N"`,
   renew at least every 30 minutes, release at the end) and restore it to
   its clean snapshot. Build a staged catalogue that lists only the
   candidate's digest and serve it on the VM
   ([flatpak-index "Stage a candidate"](https://github.com/frostyard/flatpak-index#stage-a-candidate)).
   Run the checks ADR-0062's standalone contract requires and the app's plan
   lists:
   - nothing else Frostyard is installed: no shared hub, Tailscale, host
     daemon, sysext or other suite app;
   - install from the staged remote;
   - the core local workflow;
   - close and reopen the window (the daemon keeps working), log out and
     in (the daemon starts at login through the Background portal);
     refuse the portal on a second VM: the start at login stops, the
     daemon starts with the app's first window, and it may end with the
     last window or run until logout
     ([ADR-0065](https://github.com/frostyard/core/blob/main/docs/adr/0065-let-a-suite-daemon-end-with-the-last-window-when-the-portal-is-refused.md),
     amending ADR-0062). Record which behaviour the app shows, and check
     that the app tells the user the same;
   - `flatpak update` from a baseline candidate (`rc.1`) to the release
     candidate keeps the data, and the new build replaces the old daemon,
     never the reverse; a release that changes the database schema tests
     its migration in this gate.

   All checks pass on **one** candidate digest. A test in the build sandbox
   does not count: it has no portals. Record each check with the digest, the
   date, the VM's image version and the evidence path in the app's plan. A
   failed check blocks the release; a waiver is Brian's decision, as an ask.
4. **Release tag.** Brian runs `make bump CANDIDATE=vX.Y.Z-rc.N`: it verifies
   the candidate's commit and tags that same commit `vX.Y.Z`. The tag runs
   `release.yml`, which refuses a `vX.Y.Z` that is not a candidate's commit.
   Any legacy daemon `.deb` still built by that workflow is attested and
   comes from the same commit; a new server package or sysext is not a
   Flatpak gate. `flatpak.yml` publishes no image for `vX.Y.Z`.
5. **Promote.** Brian runs `promote.yml` with the candidate and the version.
   It builds and attests nothing: it copies the gated digest to `vX.Y.Z` and
   `latest` (`skopeo copy --preserve-digests`). It refuses a version tag that
   already points elsewhere, a missing `vX.Y.Z` git tag or one on another
   commit, and a candidate without an attestation from `flatpak.yml`. If
   `FLATPAK_INDEX_DISPATCH_TOKEN` is set, it dispatches flatpak-index's
   `publish` workflow.
6. **Prove the listing.** flatpak-index's `publish` run is green, and
   `flatpak remote-ls --user --app --columns=application,version,commit frostyard`
   (or the deployed `index/static`) shows the version at the gated digest.
   Without the dispatch, only the schedule picks it up, often hours later.

### First listing of an app

- The image package on GHCR must be public: Brian changes its visibility.
- One flatpak-index PR adds the repository to `apps.json` with
  `"workflow": ".github/workflows/flatpak.yml"` (the workflow that attests).
  A digest without a valid attestation from that workflow stops the whole
  deploy, so merge the entry only after the first gated release is attested.
- Brian creates `FLATPAK_INDEX_DISPATCH_TOKEN` (Actions read/write on
  flatpak-index only) in the app repository.
- The Flatpak ships `/app/share/metainfo/APP_ID.metainfo.xml` and its icons;
  the application ID follows
  [ADR-0016](https://github.com/frostyard/core/blob/main/docs/adr/0016-reverse-dns-org-frostyard-identifiers.md).

## Existing server artifacts

Existing daemon `.deb` files are attested Snosi build inputs, not APT
packages. Preserve the old artifacts and checksum/attestation records.
They can still be needed for pinned installs or rebuilds. The
[historical suite packaging plan](https://github.com/frostyard/core/blob/main/docs/plans/0010-suite-packaging.md)
records the package and activation layout. It is not a release checklist.

Frostnotes and its existing `notesd` delivery, including the service and
socket in [ADR-0063](https://github.com/frostyard/core/blob/main/docs/adr/0063-uphold-notesds-service-as-well-as-its-socket.md),
stay under the existing repository runbooks until verified vault cutover.
Unlisting Frostnotes also waits until the published remote lists Frostmail
0.14.0 at its approved digest ([ADR-0103](https://github.com/frostyard/core/blob/main/docs/adr/0103-gate-the-last-frostnotes-listing-change.md)).
A tag, promotion run alone, or test catalogue is not proof of publication.
This skill does not authorize changes to the hub, service, packaging or
listing.

## Pitfalls

- **Tagging `vX.Y.Z` on a commit other than the candidate's.** `release.yml`
  and Promote refuse it; never "fix" it by moving or re-pushing a tag.
- **A candidate tag that is not `vX.Y.Z-rc.N`.** `flatpak.yml` fails in its
  publish job and publishes nothing.
- **Gating one digest and promoting another.** The listing must be the
  digest the gate tested; a rebuild, even of the same commit, is a new
  digest and needs its own gate.
- **Self-hosted runners.** An attestation from one is rejected by
  flatpak-index and by snosi.
- **Offline sources drift.** A `go.mod`, `go.sum`, Cargo or pnpm change
  without `make flatpak-sources` fails the Flatpak build.
- **Sharing a VM without a lease.** Gate runs restore snapshots; another
  agent's run on the same VM invalidates both.
- **Expecting an existing suite daemon `.deb` in APT.** It is an attested
  image input, not an APT producer.
