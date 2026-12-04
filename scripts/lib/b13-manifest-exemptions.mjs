// B13 exact manifest exemptions (ADR-0093).
//
// Core owns this registry. A key is an exact "OWNER/REPO"; each value pairs a
// reviewed repository-relative manifest path with the blob SHA of its reviewed
// contents. A file is exempt only when both the path and the blob SHA match;
// there is no directory, basename, prefix, glob or wildcard match, and no
// repository-local exemption file. scripts/lib/dependabot.mjs validates every
// entry and exempts nothing for a malformed, loose, duplicate or path-only
// entry (fail closed). Every other build, runtime, test or shipping
// dependency stays in scope.

export const B13_MANIFEST_EXEMPTIONS = Object.freeze({
  "frostyard/problem-intake": Object.freeze([
    Object.freeze({
      path: "test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/go.mod",
      sha: "eb0c7f4135d834ca87c85aa1addd1e892a227910",
    }),
    Object.freeze({
      path: "test/fixtures/triage/repos/frostyard__chairlift/v0.15.0/go.mod",
      sha: "eb0c7f4135d834ca87c85aa1addd1e892a227910",
    }),
    Object.freeze({
      path: "test/fixtures/triage/repos/frostyard__chairlift/v2.0.0/go.mod",
      sha: "d9a267609665c0f9418d0881204cd8d1d4b00a2f",
    }),
    Object.freeze({
      path: "test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/Cargo.toml",
      sha: "ec924b2de5056546dad424fb42ff3afdeea7d86b",
    }),
    Object.freeze({
      path: "test/fixtures/triage/repos/frostyard__nsl/v0.9.3/app/src-tauri/Cargo.toml",
      sha: "ec924b2de5056546dad424fb42ff3afdeea7d86b",
    }),
  ]),
});
